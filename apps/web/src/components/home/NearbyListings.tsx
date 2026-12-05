import type { NearbyListingsDto } from "@bhavano/types";
import { formatDistance, nearbyFacts } from "@/lib/nearbyCopy";
import { buildMarket } from "@/lib/marketRobots";
import { ListingCard } from "./ListingCard";

/** What is on offer around an area that has few listings of its own. Server-rendered, and kept apart from the area's own grid: these
 * homes are somewhere else, and each card says how far. No structured data, and the page stays `noindex` (docs/plans/area-nearby-listings.md). */
export function NearbyListings({ nearby, areaName }: { nearby: NearbyListingsDto; areaName: string }) {
  if (nearby.items.length === 0) return null;
  const marketId = buildMarket().id;

  return (
    <section className="mt-10" aria-label={`Listings near ${areaName}`}>
      <h2 className="font-lora text-[20px] font-semibold m-0 mb-2 text-text">Listings near {areaName}</h2>
      <div className="mb-4 max-w-[720px]">
        {nearbyFacts(nearby, areaName, marketId).map((line) => (
          <p key={line} className="text-sm text-text-soft leading-relaxed m-0">
            {line}
          </p>
        ))}
      </div>
      <div className="grid gap-6 [grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr))]">
        {nearby.items.map(({ listing, distanceKm }) => (
          <div key={listing.id}>
            <div className="text-[12px] font-bold text-muted mb-1.5">
              In {listing.area}, about {formatDistance(distanceKm, marketId)} away
            </div>
            <ListingCard item={listing} />
          </div>
        ))}
      </div>
    </section>
  );
}
