import { pinShiftBand } from "./postFieldEvents";

interface LatLng {
  lat: number;
  lng: number;
}

/** The pin moves of one visit to the location question, kept in memory only by the website and the app: what is reported is a distance band and a count. */
export interface PinTrack {
  first: LatLng;
  last: LatLng;
  firstAt: number;
  moves: number;
}

/** Adds a pin placement. The same spot again (a retried lookup) is not a move. */
export function recordPinMove(track: PinTrack | null, pin: LatLng, now: number): PinTrack {
  if (!track) return { first: pin, last: pin, firstAt: now, moves: 1 };
  if (track.last.lat === pin.lat && track.last.lng === pin.lng) return track;
  return { ...track, last: pin, moves: track.moves + 1 };
}

export function distanceMeters(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** The `pin_settled` event's details. */
export function pinSettledDetail(track: PinTrack, now: number): { field: string; ms: number; left: number } {
  return { field: pinShiftBand(distanceMeters(track.first, track.last)), ms: now - track.firstAt, left: track.moves };
}
