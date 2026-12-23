import { findMapsLink, parseCoordinates, parseMapsUrl, pointFromMapsUrl } from "@bhavano/types/mapsLink";

/** The plain logic of the location step (docs/plans/faster-location-pin-step.md, phase 4). */

export interface LatLng {
  lat: number;
  lng: number;
}

/** A pasted Google Maps link or coordinates: the point itself, or a link only the server can open. Null for an address being typed. */
export function readPastedLocation(text: string): { point: LatLng } | { link: string } | null {
  const coordinates = parseCoordinates(text);
  if (coordinates) return { point: coordinates };
  const link = findMapsLink(text);
  if (!link) return null;
  const url = parseMapsUrl(link);
  const point = url && pointFromMapsUrl(url);
  return point ? { point } : { link };
}

/** Closer than this, the middle of the map is a street and not a whole town. Google's zoom scale, as on the website. */
export const MIN_SET_ZOOM = 14;

const TILE = 256;

/** Zoom from what a map of this width shows, so the rule is the same on Google's map (Android) and Apple's (iPhone). */
export function zoomOf(longitudeDelta: number, mapWidth: number): number {
  return Math.log2((360 * mapWidth) / (TILE * longitudeDelta));
}

/** The tenth allows for maps landing slightly off the zoom they were asked for. */
export function closeEnoughToSet(longitudeDelta: number, mapWidth: number): boolean {
  return zoomOf(longitudeDelta, mapWidth) >= MIN_SET_ZOOM - 0.1;
}

/** A map region at a zoom. The latitude span is kept small so the width decides, on any phone held upright. */
export function regionAt({ lat, lng }: LatLng, zoom: number, mapWidth: number) {
  const longitudeDelta = Math.min((360 * mapWidth) / (TILE * 2 ** zoom), 90);
  return { latitude: lat, longitude: lng, latitudeDelta: longitudeDelta / 2, longitudeDelta };
}
