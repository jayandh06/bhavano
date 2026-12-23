import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Keyboard, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import MapView, { Marker } from "react-native-maps";
import Svg, { Circle, Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ReverseGeocodeResultDto } from "@bhavano/types";
import type { PinSetMethod } from "@bhavano/types/postFieldEvents";
import { useAppTheme } from "../../theme/ThemeContext";
import { currentPosition, positionIfAllowed } from "../../lib/devicePosition";
import { closeEnoughToSet, MIN_SET_ZOOM, regionAt, zoomOf, type LatLng } from "../../lib/locationStep";
import { useAfterFrame } from "../../lib/useAfterFrame";
import { usePinLookup } from "../../lib/usePinLookup";
import { Icon } from "../Icon";
import { PlaceSearchBox, type PlaceSearchBoxHandle } from "./PlaceSearchBox";

const DANGER = "#c0554b";

/** The location step of posting an ad, as on the website (docs/plans/faster-location-pin-step.md, phase 4). Search, a pasted Google Maps
 * link or the current location places the pin and shows it on a small map with "Is this the right spot?"; most sellers go on from there.
 * "Adjust on the map" opens a full-screen map that slides under a pin fixed in its middle, so nothing has to be dragged under a finger.
 *
 * The address is looked up when a spot is chosen, not each time the map stops: every lookup can save a new area on the server. */
export function LocationSpotPicker({
  chosenCity,
  defaultCenter,
  initialPin,
  lookupPending,
  closeIsEnough,
  onPinChange,
  onPinMethod,
  onLookupFailed,
  onSearchFocus,
}: {
  /** The city the seller is browsing, if really known: search prefers it, and a spot in another city is questioned. */
  chosenCity?: { id: string; name: string; lat: number; lng: number };
  /** The market's middle, shown zoomed out when neither a pin nor a city is known. */
  defaultCenter: LatLng;
  /** A pin already placed (a restored draft, or back from the preview). */
  initialPin: LatLng | null;
  /** `initialPin` has no city and area yet: look it up on opening. */
  lookupPending: boolean;
  /** False where the exact spot matters (the US, where it decides the school district). */
  closeIsEnough: boolean;
  onPinChange: (pin: LatLng, suggestion: ReverseGeocodeResultDto | null) => void;
  onPinMethod: (method: PinSetMethod) => void;
  onLookupFailed: () => void;
  onSearchFocus: () => void;
}) {
  const { colors } = useAppTheme();
  const searchRef = useRef<PlaceSearchBoxHandle>(null);
  const [pin, setPin] = useState<LatLng | null>(initialPin);
  const [address, setAddress] = useState<string | null>(null);
  /** The pin's city when it is not the one being browsed, until the seller says that is right. */
  const [otherCity, setOtherCity] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [askAtProperty, setAskAtProperty] = useState(false);
  const [locating, setLocating] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  /** Kept from the large map to the small one, and for the next time it is opened. */
  const [satellite, setSatellite] = useState(false);

  const { lookUp, trackPin, resolving, failedPin } = usePinLookup({
    onLookupFailed,
    onPinChange: (next, suggestion) => {
      setAddress(suggestion?.formattedAddress || null);
      setOtherCity(
        suggestion && chosenCity && suggestion.cityId !== chosenCity.id ? (suggestion.cityName ?? suggestion.resolvedLocality) || null : null,
      );
      onPinChange(next, suggestion);
    },
  });

  useEffect(() => {
    if (initialPin && lookupPending) void lookUp(initialPin);
    // Once: a pin placed here is looked up as it is placed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function choose(next: LatLng, method: PinSetMethod, known: ReverseGeocodeResultDto | null = null) {
    setPin(next);
    setMessage(null);
    setAskAtProperty(false);
    // What was typed no longer describes the pin.
    if (method !== "search") searchRef.current?.clear();
    onPinMethod(method);
    void lookUp(next, known);
  }

  function searchAgain() {
    setAskAtProperty(false);
    searchRef.current?.searchAgain();
  }

  async function goToCurrentLocation() {
    setAskAtProperty(false);
    setMessage(null);
    setLocating(true);
    const stillWanted = trackPin();
    try {
      const position = await currentPosition();
      if (stillWanted()) choose(position, "gps");
    } catch (error) {
      if (stillWanted()) setMessage((error as Error).message);
    } finally {
      setLocating(false);
    }
  }

  function openLargeMap() {
    Keyboard.dismiss();
    setAdjusting(true);
  }

  return (
    <View style={{ gap: 12 }}>
      <PlaceSearchBox
        ref={searchRef}
        near={pin ?? chosenCity}
        placeholder="Search the address or a landmark…"
        track={trackPin}
        onStart={() => setMessage(null)}
        onPlace={choose}
        onNotFound={setMessage}
        onFocus={onSearchFocus}
      />
      {!pin && <Text style={{ color: colors.textSoft, fontSize: 13 }}>Have a Google Maps link? Paste it in the search box.</Text>}

      {askAtProperty ? (
        <View style={[styles.note, { backgroundColor: colors.surfaceAlt }]}>
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>Are you at the property now?</Text>
          <View style={styles.buttonRow}>
            <SolidButton label="Yes, use my location" onPress={() => void goToCurrentLocation()} />
            <OutlineButton label="No, I'll search" onPress={searchAgain} />
          </View>
        </View>
      ) : (
        <OutlineButton
          label={locating ? "Finding you…" : "Use my current location"}
          icon={locating ? <ActivityIndicator size="small" color={colors.green} /> : <Icon name="compass" size={16} color={colors.green} />}
          disabled={locating}
          onPress={() => {
            Keyboard.dismiss();
            setAskAtProperty(true);
          }}
        />
      )}

      {failedPin && <LookupFailed onRetry={() => void lookUp(failedPin)} />}
      {message && (
        <Text accessibilityRole="alert" style={{ color: DANGER, fontSize: 13 }}>
          {message}
        </Text>
      )}

      {pin ? (
        <View style={[styles.spot, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <SpotMap pin={pin} satellite={satellite} onPress={openLargeMap} />
          <View style={{ padding: 12, gap: 10 }}>
            <View accessibilityLiveRegion="polite">
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>
                {resolving ? "Looking up this spot…" : "Is this the right spot?"}
              </Text>
              {address && !resolving && <Text style={{ color: colors.textSoft, fontSize: 13, marginTop: 2 }}>{address}</Text>}
            </View>
            {otherCity && chosenCity && !resolving && (
              <View style={[styles.note, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={{ color: colors.text, fontSize: 13 }}>
                  This is in <Text style={{ fontWeight: "700" }}>{otherCity}</Text>, not {chosenCity.name}. Is the property there?
                </Text>
                <View style={styles.buttonRow}>
                  <OutlineButton label="Yes, it's there" onPress={() => setOtherCity(null)} />
                  <OutlineButton label="No, search again" onPress={searchAgain} />
                </View>
              </View>
            )}
            <OutlineButton label="Adjust on the map" onPress={openLargeMap} />
          </View>
        </View>
      ) : (
        <OutlineButton label="Choose the spot on the map" onPress={openLargeMap} />
      )}

      {closeIsEnough && (
        <Text style={{ color: colors.muted, fontSize: 12 }}>Close is good enough: buyers see the area, not your exact address.</Text>
      )}

      {adjusting && (
        <MoveMapModal
          start={pin ?? chosenCity ?? defaultCenter}
          startZoom={pin ? 17 : chosenCity ? MIN_SET_ZOOM : 4}
          startAtSeller={!pin}
          satellite={satellite}
          onSatellite={setSatellite}
          onClose={() => setAdjusting(false)}
          onSet={(spot) => {
            setAdjusting(false);
            choose(spot, "map");
          }}
        />
      )}
    </View>
  );
}

/** The city and area of a pin could not be found. Shared with the edit screen's map. */
export function LookupFailed({ onRetry }: { onRetry: () => void }) {
  const { colors } = useAppTheme();
  return (
    <View accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 10 }}>
      <Text style={{ color: DANGER, fontSize: 13 }}>Couldn&apos;t look up that spot.</Text>
      <Pressable onPress={onRetry} accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center" }}>
        <Text style={{ color: colors.green, fontSize: 13, fontWeight: "700", textDecorationLine: "underline" }}>Try again</Text>
      </Pressable>
    </View>
  );
}

function OutlineButton({ label, icon, disabled, onPress }: { label: string; icon?: React.ReactNode; disabled?: boolean; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[styles.button, { borderColor: colors.green, backgroundColor: colors.surface }]}
    >
      {icon}
      <Text style={{ color: colors.green, fontSize: 14, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

function SolidButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.button, { borderColor: colors.green, backgroundColor: colors.green }]}>
      <Text style={{ color: colors.onGreen, fontSize: 14, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

/** Satellite with road and place names, for plots, where the street map is often blank. */
const mapType = (satellite: boolean) => (satellite ? "hybrid" : "standard");

/** The chosen spot, to look at only. Tapping it opens the large map; scrolling the page over it never moves it. */
function SpotMap({ pin, satellite, onPress }: { pin: LatLng; satellite: boolean; onPress: () => void }) {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const ready = useAfterFrame();
  return (
    // Not a second stop for screen readers: "Adjust on the map" is right below.
    <Pressable onPress={onPress} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View pointerEvents="none" style={[styles.spotMap, { backgroundColor: colors.surfaceAlt }]}>
        {ready && (
          <MapView
            style={StyleSheet.absoluteFill}
            // Google's map turns dark with the phone's system theme on its own; this screen is always light.
            userInterfaceStyle="light"
            mapType={mapType(satellite)}
            region={regionAt(pin, 16, width)}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            toolbarEnabled={false}
          >
            <Marker coordinate={{ latitude: pin.lat, longitude: pin.lng }} />
          </MapView>
        )}
      </View>
    </Pressable>
  );
}

/** The large map, over the whole screen. The pin is drawn over its middle and never moves. */
function MoveMapModal({
  start,
  startZoom,
  startAtSeller,
  satellite,
  onSatellite,
  onSet,
  onClose,
}: {
  start: LatLng;
  startZoom: number;
  /** Open where the seller is, if they already share their location. */
  startAtSeller: boolean;
  satellite: boolean;
  onSatellite: (satellite: boolean) => void;
  onSet: (spot: LatLng) => void;
  onClose: () => void;
}) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ready = useAfterFrame();
  const mapRef = useRef<MapView>(null);
  /** What the map shows now, kept up while it moves, so the button always sets the spot under the pin. */
  const regionRef = useRef(regionAt(start, startZoom, width));
  const [closeEnough, setCloseEnough] = useState(startZoom >= MIN_SET_ZOOM);
  const touchedRef = useRef(false);

  useEffect(() => {
    if (!startAtSeller) return;
    let closed = false;
    void positionIfAllowed().then((position) => {
      if (position && !closed && !touchedRef.current) mapRef.current?.animateToRegion(regionAt(position, 16, width), 300);
    });
    return () => {
      closed = true;
    };
    // Once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Sellers used to the old map tap the spot: bring it under the pin. */
  function bringUnderPin(coordinate: { latitude: number; longitude: number }) {
    mapRef.current?.animateCamera({ center: coordinate }, { duration: 300 });
  }

  function setHere() {
    const { latitude, longitude, longitudeDelta } = regionRef.current;
    const spot = { lat: latitude, lng: longitude };
    if (closeEnoughToSet(longitudeDelta, width)) onSet(spot);
    else mapRef.current?.animateToRegion(regionAt(spot, Math.min(zoomOf(longitudeDelta, width) + 3, MIN_SET_ZOOM), width), 300);
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.surface, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={styles.modalHeader}>
          <Text accessibilityRole="header" style={{ flex: 1, color: colors.text, fontSize: 14, fontWeight: "700" }}>
            Move the map until the pin is on the property
          </Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
            <Icon name="close" size={20} color={colors.muted} />
          </Pressable>
        </View>
        <View
          style={{ flex: 1, backgroundColor: colors.surfaceAlt }}
          onTouchStart={() => {
            touchedRef.current = true;
          }}
        >
          {ready && (
            <MapView
              ref={mapRef}
              style={StyleSheet.absoluteFill}
              userInterfaceStyle="light"
              mapType={mapType(satellite)}
              initialRegion={regionRef.current}
              rotateEnabled={false}
              pitchEnabled={false}
              toolbarEnabled={false}
              onRegionChange={(region) => {
                regionRef.current = region;
              }}
              onRegionChangeComplete={(region) => {
                regionRef.current = region;
                setCloseEnough(closeEnoughToSet(region.longitudeDelta, width));
              }}
              onPress={(e) => bringUnderPin(e.nativeEvent.coordinate)}
              onPoiClick={(e) => bringUnderPin(e.nativeEvent.coordinate)}
            />
          )}
          {/* The tip of the pin, not its middle, is on the centre of the map. */}
          <View pointerEvents="none" style={styles.fixedPin} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width={PIN_WIDTH} height={PIN_HEIGHT} viewBox="0 0 32 44">
              <Path d="M16 44C16 44 31 26 31 15.5A15 15 0 0 0 1 15.5C1 26 16 44 16 44Z" fill="#d93025" stroke="#fff" strokeWidth={1.5} />
              <Circle cx={16} cy={15.5} r={5.5} fill="#fff" />
            </Svg>
          </View>
          <Pressable
            onPress={() => onSatellite(!satellite)}
            accessibilityRole="button"
            style={[styles.satellite, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>{satellite ? "Street map" : "Satellite"}</Text>
          </Pressable>
        </View>
        <View style={{ padding: 12 }}>
          <SolidButton label={closeEnough ? "Set location here" : "Zoom in to the street"} onPress={setHere} />
        </View>
      </View>
    </Modal>
  );
}

const PIN_WIDTH = 36;
const PIN_HEIGHT = 49.5;

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  buttonRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  note: { borderRadius: 10, padding: 12, gap: 10 },
  spot: { borderWidth: 1, borderRadius: 10, overflow: "hidden" },
  spotMap: { width: "100%", height: 160 },
  modalHeader: { flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 6, paddingVertical: 4 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  fixedPin: { position: "absolute", left: "50%", top: "50%", marginLeft: -PIN_WIDTH / 2, marginTop: -PIN_HEIGHT },
  satellite: {
    position: "absolute",
    left: 12,
    top: 12,
    minHeight: 44,
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 14,
    elevation: 3,
  },
});
