import { describe, expect, it } from "vitest";
import type { Area, NearbyListingsDto } from "@bhavano/types";
import { areasNearestFirst, formatDistance, nearbyFacts } from "./nearbyCopy";

const area = (id: string, name: string): Area => ({ id, name, cityId: "c", lat: null, lng: null });

const nearby: NearbyListingsDto = {
  radiusKm: 3,
  total: 3,
  forSale: 2,
  forRent: 1,
  categories: [
    { category: "apartment", count: 2 },
    { category: "pg", count: 1 },
  ],
  bedrooms: [{ bedrooms: 2, count: 2 }],
  items: [],
  areas: [
    { areaId: "thin", name: "Thin", distanceKm: 0.5, listings: 1 },
    { areaId: "aundh", name: "Aundh", distanceKm: 1.5, listings: 4 },
  ],
};

describe("nearby listings wording", () => {
  it("states the radius, the sale and rent split, the types and the sizes", () => {
    expect(nearbyFacts(nearby, "Wakad", "in")).toEqual([
      "Within 3 km of Wakad, outside the area itself: 3 listings, 2 for sale and 1 for rent.",
      "By type: Apartments 2, PG Accommodation 1.",
      "By size: 2 BHK 2.",
    ]);
    expect(nearbyFacts({ ...nearby, total: 0 }, "Wakad", "in")).toEqual([]);
  });

  it("shows miles in the US", () => {
    expect(formatDistance(1.5, "in")).toBe("1.5 km");
    expect(formatDistance(3, "us")).toBe("1.9 mi");
    expect(formatDistance(0, "in")).toBe("less than 0.5 km");
  });

  it("puts the nearest areas with their own page first, and keeps the rest", () => {
    const list = [area("big", "Big"), area("thin", "Thin"), area("aundh", "Aundh")];
    expect(areasNearestFirst(nearby, list).map((a) => a.id)).toEqual(["aundh", "big", "thin"]);
    expect(areasNearestFirst(null, list)).toBe(list);
  });
});
