import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from "react-native";
import type { PlaceAutocompletePrediction, PlaceGeocodeResultDto } from "@bhavano/types";
import { useAppTheme } from "../../theme/ThemeContext";
import { placeAutocomplete, resolveMapsLink, resolvePlaceId } from "../../lib/bffClient";
import { readPastedLocation, type LatLng } from "../../lib/locationStep";
import { withTimeLimit } from "../../lib/timeLimit";
import { LOOKUP_TIMEOUT_MS } from "../../lib/usePinLookup";

const SEARCH_DEBOUNCE_MS = 300;

export interface PlaceSearchBoxHandle {
  /** Puts the cursor in the box with its text selected, ready to be typed over. */
  searchAgain: () => void;
  clear: () => void;
}

/** Address search for the two location maps. Suggestions near `near` come first; the keyboard's Search button takes the first one; a pasted
 * Google Maps link, or coordinates, is used at once.
 *
 * It asks our server, not Google: a distributed app binary can't safely embed a key the way a referrer-restricted browser key can, same
 * reasoning as the static-map proxy. */
export function PlaceSearchBox({
  ref,
  near,
  placeholder,
  track,
  onStart,
  onPlace,
  onNotFound,
  onFocus,
}: {
  ref?: Ref<PlaceSearchBoxHandle>;
  near?: LatLng | null;
  placeholder: string;
  /** Called when a place starts being looked up; the function it returns says whether the result is still wanted. */
  track: () => () => boolean;
  onStart: () => void;
  /** A chosen search result comes with its city and area; a link only has a point. */
  onPlace: (place: LatLng, method: "search" | "link", known: PlaceGeocodeResultDto | null) => void;
  /** The message is for the seller. */
  onNotFound: (message: string) => void;
  onFocus?: () => void;
}) {
  const { colors } = useAppTheme();
  const inputRef = useRef<TextInputInstance>(null);
  const [query, setQuery] = useState("");
  const [predictions, setPredictions] = useState<PlaceAutocompletePrediction[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Every change of the text ends whatever was being found for the text before it.
  const textRef = useRef(0);
  useEffect(
    () => () => {
      textRef.current++;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    },
    [],
  );

  function changeText(value: string): () => boolean {
    const text = ++textRef.current;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setQuery(value);
    setPredictions([]);
    setBusy(null);
    return () => text === textRef.current;
  }

  useImperativeHandle(ref, () => ({
    searchAgain: () => {
      inputRef.current?.focus();
      inputRef.current?.setSelection(0, query.length);
    },
    clear: () => void changeText(""),
  }));

  function onChangeText(value: string) {
    const shown = predictions;
    const isCurrent = changeText(value);
    const pasted = readPastedLocation(value);
    if (pasted) {
      onStart();
      if ("point" in pasted) {
        changeText("");
        Keyboard.dismiss();
        onPlace(pasted.point, "link", null);
      } else {
        void openLink(pasted.link, isCurrent);
      }
      return;
    }
    if (value.trim().length < 2) return;
    // The last suggestions stay up until the new ones come, or the list would blink at every letter.
    setPredictions(shown);
    debounceRef.current = setTimeout(async () => {
      const found = await placeAutocomplete(value, near).catch(() => []);
      if (isCurrent()) setPredictions(found);
    }, SEARCH_DEBOUNCE_MS);
  }

  async function openLink(link: string, isCurrent: () => boolean) {
    const notMoved = track();
    setBusy("Opening the link…");
    try {
      const point = await withTimeLimit(resolveMapsLink(link), LOOKUP_TIMEOUT_MS);
      if (!isCurrent()) return;
      setBusy(null);
      if (!notMoved()) return;
      if (!point) {
        onNotFound("Couldn't find one place in that link. Share the place itself from Google Maps, or search for the address.");
        return;
      }
      changeText("");
      Keyboard.dismiss();
      onPlace(point, "link", null);
    } catch {
      if (!isCurrent()) return;
      setBusy(null);
      if (notMoved()) onNotFound("Couldn't open that link. Paste it again, or search for the address.");
    }
  }

  async function pick(prediction: PlaceAutocompletePrediction) {
    const isCurrent = changeText(prediction.description);
    const notMoved = track();
    Keyboard.dismiss();
    onStart();
    setBusy("Finding that place…");
    try {
      const place = await withTimeLimit(resolvePlaceId(prediction.placeId), LOOKUP_TIMEOUT_MS);
      if (!isCurrent()) return;
      setBusy(null);
      if (notMoved()) onPlace({ lat: place.lat, lng: place.lng }, "search", place);
    } catch {
      if (!isCurrent()) return;
      setBusy(null);
      if (notMoved()) onNotFound("Couldn't look up that place. Search again, or use the map.");
    }
  }

  /** The keyboard's Search button. Asks again, because the suggestions on screen may still be for a shorter text. */
  async function pickFirst() {
    if (busy || query.trim().length < 2) return;
    const isCurrent = changeText(query);
    onStart();
    setBusy("Finding that place…");
    try {
      const [first] = await withTimeLimit(placeAutocomplete(query, near), LOOKUP_TIMEOUT_MS);
      if (!isCurrent()) return;
      if (first) {
        void pick(first);
        return;
      }
      setBusy(null);
      onNotFound("Couldn't find that place. Try other words, or use the map.");
    } catch {
      if (!isCurrent()) return;
      setBusy(null);
      onNotFound("Couldn't search. Check your connection and try again.");
    }
  }

  return (
    <View>
      <TextInput
        ref={inputRef}
        value={query}
        onChangeText={onChangeText}
        onSubmitEditing={() => void pickFirst()}
        onFocus={onFocus}
        returnKeyType="search"
        submitBehavior="submit"
        autoCorrect={false}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.muted}
        style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
      />
      {predictions.length > 0 && (
        <View style={[styles.suggestions, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {predictions.map((prediction) => (
            <Pressable
              key={prediction.placeId}
              onPress={() => void pick(prediction)}
              accessibilityRole="button"
              style={[styles.suggestion, { borderBottomColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontSize: 14 }} numberOfLines={2}>
                {prediction.description}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {busy && (
        <View style={styles.busy} accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={colors.green} />
          <Text style={{ color: colors.muted, fontSize: 13 }}>{busy}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: 9, paddingVertical: 12, paddingHorizontal: 14, fontSize: 14 },
  suggestions: { borderWidth: 1, borderRadius: 9, marginTop: 4, overflow: "hidden" },
  suggestion: { minHeight: 44, justifyContent: "center", paddingVertical: 8, paddingHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  busy: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
});
