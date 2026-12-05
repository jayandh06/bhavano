import {
  areaCentre,
  coarsen,
  distanceKm,
  pickRadius,
  roundToHalfKm,
} from './nearby';

describe('nearby listings helpers', () => {
  it('places an area at the median of its pins, so one wrong pin does not move it', () => {
    const centre = areaCentre([
      { lat: 18.5, lng: 73.8 },
      { lat: 18.51, lng: 73.81 },
      { lat: 28.6, lng: 77.2 },
    ]);
    expect(centre).toEqual({ lat: 18.51, lng: 73.81 });
  });

  it('falls back to the stored point, and to nothing without either', () => {
    expect(areaCentre([], { lat: 12, lng: 77 })).toEqual({ lat: 12, lng: 77 });
    expect(areaCentre([], { lat: null, lng: null })).toBeNull();
  });

  it('measures about 111 km to a degree of latitude', () => {
    expect(distanceKm({ lat: 18, lng: 73 }, { lat: 19, lng: 73 })).toBeCloseTo(
      111.2,
      0,
    );
  });

  it('widens the radius only when the near one has fewer than three listings', () => {
    expect(pickRadius([0.5, 1, 2.9, 4])).toBe(3);
    expect(pickRadius([0.5, 4, 4.5])).toBe(5);
  });

  it('coarsens pins and distances', () => {
    expect(coarsen({ lat: 18.51234, lng: 73.81789 })).toEqual({
      lat: 18.512,
      lng: 73.818,
    });
    expect(roundToHalfKm(1.74)).toBe(1.5);
  });
});
