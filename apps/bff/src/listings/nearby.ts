/** "Listings near this area": pure helpers, so the rules can be tested without a database. See docs/plans/area-nearby-listings.md. */

export interface Point {
  lat: number;
  lng: number;
}

/** The first radius tried, and the wider one used when it holds fewer than `NEARBY_MIN_LISTINGS`. */
export const NEARBY_RADII_KM = [3, 5] as const;
export const NEARBY_MIN_LISTINGS = 3;

export function distanceKm(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) *
      Math.cos(rad(b.lat)) *
      Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** About 110 m. A seller's exact pin is never published (see `jitteredLocation`), so distances are measured from a coarsened one. */
export function coarsen(point: Point): Point {
  return {
    lat: Math.round(point.lat * 1000) / 1000,
    lng: Math.round(point.lng * 1000) / 1000,
  };
}

/** To the nearest half kilometre, for the same reason: finer distances from several areas would locate a pin. */
export function roundToHalfKm(km: number): number {
  return Math.round(km * 2) / 2;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Where an area is: the median of its listings' pins (one wrong pin cannot drag it away), else the area's own stored point. */
export function areaCentre(
  pins: Point[],
  stored?: { lat: number | null; lng: number | null },
): Point | null {
  if (pins.length > 0)
    return {
      lat: median(pins.map((p) => p.lat)),
      lng: median(pins.map((p) => p.lng)),
    };
  if (stored?.lat != null && stored.lng != null)
    return { lat: stored.lat, lng: stored.lng };
  return null;
}

export function pickRadius(distances: number[]): number {
  const [near, wide] = NEARBY_RADII_KM;
  return distances.filter((d) => d <= near).length >= NEARBY_MIN_LISTINGS
    ? near
    : wide;
}
