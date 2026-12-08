import { createHmac } from 'node:crypto';

/** How far the public pin may be from the seller's real one. */
export const PUBLIC_PIN_JITTER_METERS = 150;

const METERS_PER_DEGREE_LAT = 111_320;

/** The public stand-in for a listing's location (docs/plans/google-maps-location-picker.md,
 * docs/plans/desktop-split-map-view.md). The seller's exact pin never leaves the BFF:
 *
 * - With a pin: offset by up to PUBLIC_PIN_JITTER_METERS in a direction and distance derived from
 *   the listing id. Fixed per listing rather than random per request, so the browse map and the
 *   listing page agree, the pin does not jump between loads, and many requests cannot be averaged
 *   back to the real point.
 *   The offset is an HMAC keyed with a server secret (`AUTH_JWT_SECRET`, as hashIdentifier uses),
 *   not a plain hash of the id: this code is public, so anyone could recompute an unkeyed offset
 *   and subtract it to get the exact pin. Rotating that secret moves every public pin once.
 * - Without one: the area centroid, marked approximate.
 * - Neither: null. */
export function publicLocation(
  listing: {
    id: string;
    lat: number | null;
    lng: number | null;
    area: { lat: number | null; lng: number | null };
  },
  secret: string,
): { lat: number; lng: number; approximate: boolean } | null {
  if (listing.lat != null && listing.lng != null) {
    const digest = createHmac('sha256', secret)
      .update(`public-pin:${listing.id}`)
      .digest();
    const angle = (digest.readUInt32BE(0) / 0x1_0000_0000) * 2 * Math.PI;
    // sqrt keeps the points evenly spread over the disc rather than bunched near the centre.
    const distance =
      Math.sqrt(digest.readUInt32BE(4) / 0x1_0000_0000) *
      PUBLIC_PIN_JITTER_METERS;
    const metersPerDegreeLng =
      METERS_PER_DEGREE_LAT * Math.cos((listing.lat * Math.PI) / 180);
    return {
      lat: listing.lat + (Math.sin(angle) * distance) / METERS_PER_DEGREE_LAT,
      lng: listing.lng + (Math.cos(angle) * distance) / metersPerDegreeLng,
      approximate: false,
    };
  }
  if (listing.area.lat != null && listing.area.lng != null) {
    return { lat: listing.area.lat, lng: listing.area.lng, approximate: true };
  }
  return null;
}
