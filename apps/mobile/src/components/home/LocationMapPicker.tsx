import { useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import type { ReverseGeocodeResultDto } from "@bhavano/types";
import { useAppTheme } from "../../theme/ThemeContext";
import type { LatLng } from "../../lib/locationStep";
import { useAfterFrame } from "../../lib/useAfterFrame";
import { usePinLookup } from "../../lib/usePinLookup";
import { LookupFailed } from "./LocationSpotPicker";
import { PlaceSearchBox } from "./PlaceSearchBox";

/** The map for moving a listing that is already posted: tap or drag a marker, or search for an address or landmark, mirroring the website's
 * LocationMapPicker. (Posting an ad uses LocationSpotPicker.) Every pin move hands the raw lat/lng plus a City/Area *suggestion* up to the
 * caller, never auto-locking those fields itself, since Google's locality boundaries won't line up perfectly with Bhavano's own Area
 * granularity. See docs/plans/google-maps-location-picker.md. */
export function LocationMapPicker({
  defaultCenter,
  initialPin,
  onPinChange,
}: {
  defaultCenter: LatLng;
  initialPin?: LatLng | null;
  onPinChange: (pin: LatLng, suggestion: ReverseGeocodeResultDto | null) => void;
}) {
  const { colors } = useAppTheme();
  const mapRef = useRef<MapView>(null);
  const mapReady = useAfterFrame();
  const [pin, setPin] = useState<LatLng | null>(initialPin ?? null);
  const [message, setMessage] = useState<string | null>(null);
  const { lookUp, trackPin, resolving, failedPin } = usePinLookup({ onPinChange });
  const [start] = useState(initialPin ?? defaultCenter);

  function place(next: LatLng, known: ReverseGeocodeResultDto | null = null) {
    setPin(next);
    setMessage(null);
    void lookUp(next, known);
  }
  const placeAt = ({ latitude, longitude }: { latitude: number; longitude: number }) => place({ lat: latitude, lng: longitude });

  return (
    <View>
      <PlaceSearchBox
        near={pin ?? defaultCenter}
        placeholder="Search for an address or landmark…"
        track={trackPin}
        onStart={() => setMessage(null)}
        onPlace={(next, _method, known) => {
          mapRef.current?.animateToRegion({ latitude: next.lat, longitude: next.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 400);
          place(next, known);
        }}
        onNotFound={setMessage}
      />
      {mapReady ? (
        <MapView
          ref={mapRef}
          style={styles.map}
          // Google's map turns dark with the phone's system theme on its own; this screen is always light.
          userInterfaceStyle="light"
          initialRegion={{
            latitude: start.lat,
            longitude: start.lng,
            latitudeDelta: initialPin ? 0.01 : 0.05,
            longitudeDelta: initialPin ? 0.01 : 0.05,
          }}
          onPress={(e) => placeAt(e.nativeEvent.coordinate)}
        >
          {pin && (
            <Marker
              coordinate={{ latitude: pin.lat, longitude: pin.lng }}
              draggable
              onDragEnd={(e) => placeAt(e.nativeEvent.coordinate)}
            />
          )}
        </MapView>
      ) : (
        // Same footprint as the map itself, so nothing shifts once it swaps in a frame later.
        <View style={[styles.map, styles.mapPlaceholder, { backgroundColor: colors.surfaceAlt }]}>
          <ActivityIndicator size="small" color={colors.green} />
        </View>
      )}
      {!pin && (
        <Text style={[styles.hint, { color: colors.muted }]}>Nothing is set yet. Search above, or tap the map where the place is.</Text>
      )}
      {resolving && (
        <View style={styles.hintRow}>
          <ActivityIndicator size="small" color={colors.green} />
          <Text style={{ fontSize: 12, color: colors.muted }}>Looking up this location…</Text>
        </View>
      )}
      {failedPin && <LookupFailed onRetry={() => void lookUp(failedPin)} />}
      {message && <Text style={[styles.hint, { color: "#c0554b" }]}>{message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  map: { width: "100%", height: 220, borderRadius: 10, marginTop: 8 },
  mapPlaceholder: { alignItems: "center", justifyContent: "center" },
  hintRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  hint: { fontSize: 12, marginTop: 6 },
});
