import * as Location from "expo-location";
import type { LatLng } from "./locationStep";
import { withTimeLimit } from "./timeLimit";

const POSITION_TIMEOUT_MS = 15_000;

async function precisePosition(): Promise<LatLng> {
  const { coords } = await withTimeLimit(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), POSITION_TIMEOUT_MS);
  return { lat: coords.latitude, lng: coords.longitude };
}

/** Where the phone is, asking for permission if needed. Rejects with a message for the seller. */
export async function currentPosition(): Promise<LatLng> {
  let granted = false;
  try {
    granted = (await Location.requestForegroundPermissionsAsync()).granted;
    if (granted) return await precisePosition();
  } catch {
    // Said below.
  }
  throw new Error(
    granted
      ? "Couldn't find where you are. Search for the address or choose the spot on the map instead."
      : "Location access is off for Bhavano. Search for the address or choose the spot on the map instead.",
  );
}

/** Where the phone is, only if the seller ALREADY allowed it: a starting view for the map, never a prompt. */
export async function positionIfAllowed(): Promise<LatLng | null> {
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 });
    return last ? { lat: last.coords.latitude, lng: last.coords.longitude } : await precisePosition();
  } catch {
    return null;
  }
}
