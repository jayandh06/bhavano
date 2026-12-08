import { PUBLIC_PIN_JITTER_METERS, publicLocation } from './public-location';

const area = { lat: 12.93, lng: 77.62 };
const SECRET = 'test-secret';

function metersBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = (a.lat - b.lat) * 111_320;
  const dLng = (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

describe('publicLocation', () => {
  const pinned = { id: 'listing-1', lat: 12.9716, lng: 77.5946, area };

  it('offsets a real pin by at most the jitter radius, never returning it exactly', () => {
    const point = publicLocation(pinned, SECRET)!;
    expect(point.approximate).toBe(false);
    expect(point.lat === pinned.lat && point.lng === pinned.lng).toBe(false);
    expect(metersBetween(point, pinned)).toBeLessThanOrEqual(
      PUBLIC_PIN_JITTER_METERS + 0.5,
    );
  });

  it('gives the same point for the same listing every time, so it cannot be averaged back', () => {
    expect(publicLocation(pinned, SECRET)).toEqual(
      publicLocation(pinned, SECRET),
    );
  });

  it('gives different listings at the same spot different offsets', () => {
    expect(publicLocation({ ...pinned, id: 'listing-2' }, SECRET)).not.toEqual(
      publicLocation(pinned, SECRET),
    );
  });

  it('falls back to the area centroid, marked approximate, when there is no pin', () => {
    expect(
      publicLocation({ id: 'x', lat: null, lng: null, area }, SECRET),
    ).toEqual({ ...area, approximate: true });
  });

  it('returns null with neither a pin nor an area centroid', () => {
    expect(
      publicLocation(
        { id: 'x', lat: null, lng: null, area: { lat: null, lng: null } },
        SECRET,
      ),
    ).toBeNull();
  });

  it('depends on the server secret, so the offset cannot be recomputed from the public code', () => {
    expect(publicLocation(pinned, 'another-secret')).not.toEqual(
      publicLocation(pinned, SECRET),
    );
  });
});
