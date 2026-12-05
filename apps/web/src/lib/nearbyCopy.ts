/** Wording for the "Listings near {area}" block (see docs/plans/area-nearby-listings.md). Pure, so it can be tested. */
import type { Area, NearbyListingsDto } from "@bhavano/types";
import { bedroomLabel, CATEGORY_LABELS } from "@/lib/seoRoute";
import { bedWord } from "@bhavano/types/bedrooms";
import type { MarketId } from "@bhavano/types/market";
import { MIN_INDEXABLE_AREA_LISTINGS } from "@/lib/seoIndexing";

const KM_PER_MILE = 1.609344;

/** The BFF measures in kilometres; the US reads miles. */
export function formatDistance(km: number, marketId: string): string {
  const us = marketId === "us";
  const unit = us ? "mi" : "km";
  const value = us ? Math.round((km / KM_PER_MILE) * 10) / 10 : km;
  // Distances arrive rounded to half a kilometre, so "0" means under a quarter of one.
  return value === 0 ? `less than ${us ? "0.3" : "0.5"} ${unit}` : `${value} ${unit}`;
}

/** What is within the radius, as short lines: how many, what kinds and how many bedrooms. */
export function nearbyFacts(nearby: NearbyListingsDto, areaName: string, marketId: MarketId): string[] {
  if (nearby.total === 0) return [];
  const split = [
    nearby.forSale > 0 ? `${nearby.forSale} for sale` : null,
    nearby.forRent > 0 ? `${nearby.forRent} for rent` : null,
  ].filter(Boolean);
  const lines = [
    `Within ${formatDistance(nearby.radiusKm, marketId)} of ${areaName}, outside the area itself: ${nearby.total} ${nearby.total === 1 ? "listing" : "listings"}, ${split.join(" and ")}.`,
    `By type: ${nearby.categories.map((c) => `${CATEGORY_LABELS[c.category]} ${c.count}`).join(", ")}.`,
  ];
  if (nearby.bedrooms.length > 0) {
    lines.push(`By size: ${nearby.bedrooms.map((b) => `${bedroomLabel(b.bedrooms)} ${bedWord(marketId)} ${b.count}`).join(", ")}.`);
  }
  return lines;
}

/** The areas "Explore nearby" should offer: the closest ones that have a page of their own worth visiting, then the usual list. */
export function areasNearestFirst(nearby: NearbyListingsDto | null, cityAreas: Area[]): Area[] {
  if (!nearby) return cityAreas;
  const byId = new Map(cityAreas.map((a) => [a.id, a]));
  const near = nearby.areas
    .filter((a) => a.listings >= MIN_INDEXABLE_AREA_LISTINGS)
    .flatMap((a) => byId.get(a.areaId) ?? []);
  const taken = new Set(near.map((a) => a.id));
  return [...near, ...cityAreas.filter((a) => !taken.has(a.id))];
}
