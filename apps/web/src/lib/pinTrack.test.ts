import { describe, expect, it } from "vitest";
import { distanceMeters, pinSettledDetail, recordPinMove } from "@bhavano/types/pinTrack";

const start = { lat: 12.9716, lng: 77.5946 };

describe("pinTrack", () => {
  it("reports one placement as not moved", () => {
    expect(pinSettledDetail(recordPinMove(null, start, 1000), 7000)).toEqual({ field: "none", ms: 6000, left: 1 });
  });

  it("measures from the first pin to the last, and does not count a retry on the same spot", () => {
    let track = recordPinMove(null, start, 0);
    track = recordPinMove(track, { ...start, lat: start.lat + 0.02 }, 5000);
    track = recordPinMove(track, { ...start, lat: start.lat + 0.001 }, 9000);
    track = recordPinMove(track, { ...start, lat: start.lat + 0.001 }, 9500);
    expect(pinSettledDetail(track, 10_000)).toEqual({ field: "50_200m", ms: 10_000, left: 3 });
  });

  it("measures distance", () => {
    expect(distanceMeters(start, { ...start, lat: start.lat + 0.01 })).toBeCloseTo(1112, -1);
  });
});
