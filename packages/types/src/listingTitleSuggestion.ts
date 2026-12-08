import type { ListingCategory, TransactionType } from "./index";
import type { MarketId } from "./market";
import { TITLE_MAX_LENGTH, TITLE_MIN_LENGTH } from "./listingLimits";
import { bedroomLabel } from "./bedrooms";

/**
 * A title written from the seller's own answers ("2 BHK Apartment for Rent in Whitefield, Bengaluru"), shown in the
 * title box until the seller types their own. The title was the second most common thing blocking Preview
 * (docs/plans/post-preview-confirmation-ux-plan.md, C1); most sellers wrote exactly this by hand anyway.
 *
 * Null when there is nothing worth suggesting yet (no category, a requirement rather than an ad, or too little to
 * reach the minimum length).
 */
export function suggestListingTitle(input: {
  category: ListingCategory | null;
  transactionType: TransactionType | null;
  attributes: Record<string, unknown>;
  area: string;
  city: string;
  marketId: MarketId;
}): string | null {
  const { category, transactionType, attributes, marketId } = input;
  if (!category || !transactionType || transactionType === "buy" || category === "interiors") return null;

  const core = coreFor(category, transactionType, attributes, marketId);
  const area = input.area.trim();
  const city = input.city.trim();
  const withCity = area && city && area.toLowerCase() !== city.toLowerCase() ? `${area}, ${city}` : area || city;

  for (const place of [withCity, area || city, ""]) {
    const title = place ? `${core} in ${place}` : core;
    if (title.length <= TITLE_MAX_LENGTH) return title.length >= TITLE_MIN_LENGTH ? title : null;
  }
  return null;
}

const HOMES: ReadonlySet<ListingCategory> = new Set(["house", "apartment", "villa", "condo", "townhouse", "multifamily", "manufactured"]);

const TYPE_NAMES: Record<ListingCategory, string> = {
  house: "House",
  apartment: "Apartment",
  villa: "Villa",
  pg: "PG",
  storage: "Storage Space",
  coworking: "Coworking Space",
  furniture: "Furniture",
  interiors: "Interiors",
  plot: "Plot",
  commercial: "Commercial Space",
  condo: "Condo",
  townhouse: "Townhouse",
  multifamily: "Multi-Family Home",
  manufactured: "Manufactured Home",
  room: "Room",
};

const DEALS: Partial<Record<TransactionType, string>> = { sell: "for Sale", rent: "for Rent", lease: "for Lease" };

function positive(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

function coreFor(category: ListingCategory, transactionType: TransactionType, attributes: Record<string, unknown>, marketId: MarketId): string {
  const deal = DEALS[transactionType] ?? "";
  if (category === "pg") {
    const gender = attributes.gender;
    return gender === "men" ? "PG for Men" : gender === "women" ? "PG for Women" : gender === "coed" ? "Co-ed PG" : "PG Accommodation";
  }
  const type = category === "plot" && marketId === "us" ? "Land" : TYPE_NAMES[category];
  if (HOMES.has(category)) {
    const beds = positive(attributes.bedrooms);
    const bedPart = beds === null ? "" : marketId === "us" ? `${bedroomLabel(beds)} Bed ` : `${bedroomLabel(beds)} BHK `;
    const furnished = attributes.furnished === "furnished" ? "Furnished " : attributes.furnished === "semi" ? "Semi-Furnished " : "";
    return `${furnished}${bedPart}${type} ${deal}`.trim();
  }
  return `${type} ${deal}`.trim();
}
