import type { HomeCategoryFilter, ListingCategory, PropertyTypeFilter, TransactionType } from "@bhavano/types";
import type { HomeTabValue } from "./homeCategories";
import { CATEGORY_FIELD_CONFIG, categoryFieldsFor } from "@bhavano/types/categoryFields";
import { POSTABLE_TRANSACTION_TYPES, postableTransactionTypes } from "@bhavano/types/postingRules";
import { MAX_BEDROOMS, bedroomLabel, bedWord } from "@bhavano/types/bedrooms";

export { MAX_BEDROOMS, bedroomLabel };

// Deliberately zero dependency on `@/lib/bff` (which starts with `import "server-only"`) or
// anything that imports it — this file is reachable from client components too (ListingCard.tsx
// → listingPath.ts → here), and pulling in a server-only module would break the client bundle.
// `@/lib/browseRoute` re-exports the type guards/labels below for its own (server-only)
// resolveCity/resolveArea callers, rather than this file depending on that one.

export const TRANSACTION_TYPES: TransactionType[] = ["buy", "sell", "rent", "lease"];
export const LISTING_CATEGORIES: ListingCategory[] = [
  "house",
  "apartment",
  "villa",
  "pg",
  "storage",
  "coworking",
  "furniture",
  "interiors",
  "plot",
  "commercial",
  // US-only (docs/plans/us-categories-condo-townhouse-room.md); the URL grammar accepts them, India just never has listings in them.
  "condo",
  "townhouse",
  "room",
  "multifamily",
  "manufactured",
];

export function isTransactionType(value: string): value is TransactionType {
  return (TRANSACTION_TYPES as string[]).includes(value);
}

export function isListingCategory(value: string): value is ListingCategory {
  return (LISTING_CATEGORIES as string[]).includes(value);
}

const SHARED_CATEGORY_LABELS: Record<ListingCategory, string> = {
  house: "Houses",
  apartment: "Apartments",
  villa: "Villas",
  pg: "PG Accommodation",
  storage: "Storage Spaces",
  coworking: "Coworking Desks",
  furniture: "Furniture",
  interiors: "Interiors",
  plot: "Plots",
  commercial: "Commercial Spaces",
  condo: "Condos",
  townhouse: "Townhouses",
  multifamily: "Multi-Family Homes",
  manufactured: "Manufactured Homes",
  room: "Rooms for Rent",
};

/** The US calls a plot "Land". */
export const CATEGORY_LABELS: Record<ListingCategory, string> =
  buildMarket().id === "us" ? { ...SHARED_CATEGORY_LABELS, plot: "Land" } : SHARED_CATEGORY_LABELS;

export const TRANSACTION_LABELS: Record<TransactionType, string> = {
  buy: "for Sale",
  sell: "for Sale",
  rent: "for Rent",
  lease: "for Lease",
};

/** The subset of `ListListingsDto`'s fields the URL grammar (mega-menu links and the SEO
 * catch-all route) ever needs to populate — a local type rather than importing `ListingsQuery`
 * from `@/lib/bff` so this file stays free of that server-only module. */
export interface SegmentQuery {
  homeCategory?: HomeCategoryFilter;
  propertyType?: PropertyTypeFilter;
  category?: ListingCategory;
  transactionType?: TransactionType;
  bedrooms?: number[];
  sharingType?: string;
  condition?: string;
  serviceType?: string;
}

// Moved to @bhavano/types/listingPath — the BFF needs buildListingPath (see
// notifications.service.ts's notifyListingPosted) and buildListingPath needs
// transactionGroupFor, so both live where both apps can reach them now. Re-exported here so
// every existing `from "@/lib/seoRoute"` import in this app keeps working unchanged.
export type { TransactionGroup } from "@bhavano/types/listingPath";
export { transactionGroupFor } from "@bhavano/types/listingPath";
import type { TransactionGroup } from "@bhavano/types/listingPath";
import { buildMarket } from "./marketRobots";
import { formatCompactMoney } from "@bhavano/types/requirementQuestions";

export function isTransactionGroup(value: string): value is TransactionGroup {
  return value === "buy" || value === "rent-lease";
}

/** Path words the URL grammar owns: the two transaction groups plus every ListingCategory.
 *
 * They are reserved everywhere a free-form slug could otherwise appear — the city position
 * (so `/buy` is national browsing rather than a city named Buy) and the area position (so
 * `/bengaluru/furniture` is a category rather than a locality). Verified against production:
 * no city and none of the 368 areas slugifies to any of these. A city or area that ever did
 * would become unreachable, so this list is the constraint to check when seeding new ones.
 *
 * `middleware.ts` keeps its own copy in RESERVED_FIRST_SEGMENTS — it runs in the edge runtime
 * and importing the types package there is not worth the bundle. Change both together. */
export function isReservedSegment(value: string): boolean {
  return isTransactionGroup(value) || isListingCategory(value);
}

/** Which groups a category is reachable under, derived from the market's posting rules —
 * one source of truth, not a second hardcoded map. */
export function categoryGroupsFor(category: ListingCategory): TransactionGroup[] {
  const types = postableTransactionTypes(category, buildMarket().id);
  const groups: TransactionGroup[] = [];
  if (types.some((t) => t === "buy" || t === "sell")) groups.push("buy");
  if (types.some((t) => t === "rent" || t === "lease")) groups.push("rent-lease");
  return groups;
}

/** A category with one group whose address still spells it out. US apartments became rent-only
 * (docs/plans/us-listing-model.md); their existing /rent-lease/apartment addresses stay as they are. */
export function keepsTransactionGroup(category: ListingCategory): TransactionGroup | undefined {
  return buildMarket().id === "us" && category === "apartment" ? "rent-lease" : undefined;
}

/** Where a US address that no longer exists now lives: villas are listed as houses, and a unit for sale is a condo
 * rather than an apartment. Null when the address is fine, and always null in India. */
export function retiredPathSegments(segments: string[]): string[] | null {
  if (buildMarket().id !== "us") return null;
  const next = segments.map((segment, i) => {
    if (segment === "villa") return "house";
    if (segment === "apartment" && segments[i - 1] === "buy") return "condo";
    return segment;
  });
  return next.some((segment, i) => segment !== segments[i]) ? next : null;
}

/** Generic Next.js searchParams parsing helpers shared by the homepage and the SEO catch-all
 * route, which both parse the same set of query-string dimensions (minPrice/maxPrice/furnished/
 * bedrooms/etc.) from two different URL shapes. */
export function parsePositiveInt(value: string | string[] | undefined): number | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  const n = Number(v);
  return v !== undefined && Number.isInteger(n) && n >= 0 ? n : undefined;
}

/** Parses a comma-separated list of positive integers (e.g. `?bedrooms=1,3,5`) — used by the
 * multi-select BHK filter, which (unlike the single-value `parsePositiveInt` fields) can carry
 * more than one bucket at once. Returns `undefined` if the param is absent or every entry is
 * invalid, so callers can tell "not filtering" apart from "filtered to nothing valid." */
export function parseIntList(value: string | string[] | undefined): number[] | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  if (v === undefined) return undefined;
  const nums = v
    .split(",")
    .map((s) => Number(s))
    .filter((n) => Number.isInteger(n) && n >= 0);
  return nums.length > 0 ? nums : undefined;
}

/** Shared by the homepage and the `[city]/[[...rest]]` route's `generateMetadata`/page body, so
 * all three can never disagree on which page a request is for (see
 * docs/plans/seo-distinct-window-pagination.md). Always ≥ 1 — invalid/missing input is page 1. */
export function parsePage(value: string | string[] | undefined): number {
  const v = Array.isArray(value) ? value[0] : value;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export function parseEnum<T extends string>(value: string | string[] | undefined, allowed: readonly T[]): T | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return allowed.includes(v as T) ? (v as T) : undefined;
}

export const FURNISHING_VALUES = ["unfurnished", "semi", "furnished"] as const;
export const PROPERTY_TYPE_VALUES: PropertyTypeFilter[] = ["house", "apartment", "villa", "condo", "townhouse", "multifamily", "manufactured", "room", "storage", "coworking"];
export const SHARING_TYPE_VALUES = CATEGORY_FIELD_CONFIG.pg.find((f) => f.key === "sharingType")!.options!.map((o) => o.value);
export const CONDITION_VALUES = CATEGORY_FIELD_CONFIG.furniture.find((f) => f.key === "condition")!.options!.map((o) => o.value);
export const SERVICE_TYPE_VALUES = CATEGORY_FIELD_CONFIG.interiors.find((f) => f.key === "serviceType")!.options!.map((o) => o.value);

/** "auto" (default) is the recent-listings mix + boosted-page-cap (see
 * docs/plans/homepage-category-mix-and-boost-page-cap.md) — the other 4, "newest" included, are
 * plain top-level `Listing` columns (createdAt/price/viewCount) with no mixing: picking "newest"
 * explicitly means literal posting-date order, boosted listings still first but uncapped, same as
 * picking a price/popularity sort. See ListingsService.list()'s `ORDER_BY`/`wantsExplicitSort`. */
export const SORT_VALUES = ["auto", "newest", "price_asc", "price_desc", "popular"] as const;
export const POSTED_BY_VALUES = ["owner"] as const;

export type FacetKind = "bedrooms" | "sharingType" | "condition" | "serviceType" | "none";

export function facetKindForCategory(category: ListingCategory): FacetKind {
  if (category === "house" || category === "apartment" || category === "villa" || category === "condo" || category === "townhouse" || category === "manufactured") return "bedrooms";
  if (category === "pg") return "sharingType";
  if (category === "furniture") return "condition";
  if (category === "interiors") return "serviceType";
  return "none";
}

const BEDROOM_SLUG_RE = /^([1-5])bhk$/;

/** Compact INR formatting for quick-pick price brackets and the search bar's live interpretation
 * preview — the two places a raw rupee amount needs to read like "₹85L"/"₹1.2Cr" instead of a
 * long number. */
export function formatINR(n: number): string {
  // The US writes "$25k" and "$1.5M"; the name is India's, where this began.
  if (buildMarket().id === "us") return formatCompactMoney(n, "us");
  if (n >= 10_000_000) return `₹${(n / 10_000_000).toFixed(n % 10_000_000 === 0 ? 0 : 1)}Cr`;
  if (n >= 100_000) return `₹${(n / 100_000).toFixed(n % 100_000 === 0 ? 0 : 1)}L`;
  if (n >= 1_000) return `₹${Math.round(n / 1_000)}k`;
  return `₹${n}`;
}

function facetOptionValues(category: ListingCategory, key: string): string[] {
  return categoryFieldsFor(category, buildMarket().id).find((f) => f.key === key)?.options?.map((o) => o.value) ?? [];
}

/** Parses a facet URL segment for the given category — returns `undefined` if it doesn't match
 * (the caller then knows to try this segment as a locality/listing instead, since a facet
 * segment is optional in the grammar). */
export function parseFacetSlug(category: ListingCategory, slug: string): string | number | undefined {
  const kind = facetKindForCategory(category);
  if (kind === "bedrooms") {
    const match = BEDROOM_SLUG_RE.exec(slug);
    return match ? Number(match[1]) : undefined;
  }
  if (kind === "none") return undefined;
  const key = kind === "sharingType" ? "sharingType" : kind === "condition" ? "condition" : "serviceType";
  return facetOptionValues(category, key).includes(slug) ? slug : undefined;
}

export function buildFacetSlug(category: ListingCategory, value: string | number): string {
  const kind = facetKindForCategory(category);
  return kind === "bedrooms" ? `${value}bhk` : String(value);
}

/** A listing's `id` is either a cuid (no hyphens — Prisma's default, used by seed/admin-created
 * rows) or a real UUID (client-generated via `crypto.randomUUID()` in `PostAdWizard` so photo
 * uploads have a stable key before the listing row exists — required by `CreateListingDto`'s
 * `@IsUUID()`, so every normally-posted listing has one of these, hyphens and all). The UUID's
 * shape is fully fixed-width, so it's matched explicitly rather than folded into the cuid case's
 * "last dash" heuristic below, which would otherwise only catch the trailing 12 hex chars. */
const UUID_SUFFIX_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** No real locality name looks like either an id shape below, so this reliably disambiguates a
 * terminal "is this a listing or a locality" segment without needing a DB round-trip. */
export function looksLikeListingSlugId(segment: string): boolean {
  return UUID_SUFFIX_RE.test(segment) || /-[a-z0-9]{20,}$/i.test(segment);
}

export function extractListingId(slugId: string): string {
  const uuidMatch = slugId.match(UUID_SUFFIX_RE);
  if (uuidMatch) return uuidMatch[0];
  const lastDash = slugId.lastIndexOf("-");
  return lastDash === -1 ? slugId : slugId.slice(lastDash + 1);
}

export interface ParsedSegments {
  transactionGroup?: TransactionGroup;
  category?: ListingCategory;
  facetValue?: string | number;
  areaSlug?: string;
  listingSlugId?: string;
}

/** Walks the `rest` array strictly left-to-right per the grammar
 * (`/{city}/{locality}/{transactionGroup}/{category}/{facet}/{slug}-{id}`) — area sits right
 * after the city (so `/{city}/{area}` is a real, indexable landing page on its own), everything
 * after that is optional but can't be skipped out of order. Returns `null` for any invalid
 * combination (unknown group/category, a category not valid under its group, malformed tail).
 *
 * Also still parses the *old* area-last shape
 * (`/{city}/{transactionGroup}/{category}/{facet}/{locality}/{slug}-{id}`) purely so
 * already-indexed/bookmarked listing URLs keep resolving (by id) instead of 404ing — the page
 * then 301s to the new canonical via `buildListingPath`. `buildBrowsePath`/`buildListingPath`
 * never produce that shape anymore. */
export function parseSegments(rest: string[]): ParsedSegments | null {
  const result: ParsedSegments = {};
  let i = 0;
  if (i >= rest.length) return result;

  // New-shape area, right after the city — anything that isn't reserved vocabulary (and isn't
  // itself a listing slug-id, which never legitimately appears this early). Whether it's a
  // *real* locality is verified against the DB by the caller (resolveArea), same as before.
  let areaConsumedAtFront = false;
  if (!isReservedSegment(rest[i]) && !looksLikeListingSlugId(rest[i])) {
    result.areaSlug = rest[i];
    areaConsumedAtFront = true;
    i++;
    if (i >= rest.length) return result;
  }

  // Either a transaction group (`/buy/apartment`) or a bare category (`/furniture`). The bare
  // form exists because `furniture` is postable as both sell and rent, so forcing it under a
  // group would silently show half its listings — the header's Furniture tab had no correct
  // destination until this. It is also what makes the cityless `/furniture` route possible.
  const groupCandidate = rest[i];
  if (isTransactionGroup(groupCandidate)) {
    result.transactionGroup = groupCandidate;
    i++;
    if (i >= rest.length) return result;

    const categoryCandidate = rest[i];
    if (!isListingCategory(categoryCandidate) || !categoryGroupsFor(categoryCandidate).includes(groupCandidate)) return null;
    result.category = categoryCandidate;
    i++;
  } else if (isListingCategory(groupCandidate)) {
    result.category = groupCandidate;
    i++;
  } else {
    return null;
  }
  if (i >= rest.length) return result;

  const category = result.category;
  if (!category) return null;

  if (facetKindForCategory(category) !== "none") {
    const facetValue = parseFacetSlug(category, rest[i]);
    if (facetValue !== undefined) {
      result.facetValue = facetValue;
      i++;
    }
  }
  if (i >= rest.length) return result;

  const remaining = rest.slice(i);

  // New shape: the area (if any) was already consumed up front, so only a terminal listing
  // slug-id can legitimately remain here — a second trailing segment would be ambiguous.
  if (areaConsumedAtFront) {
    if (remaining.length === 1 && looksLikeListingSlugId(remaining[0])) {
      result.listingSlugId = remaining[0];
      return result;
    }
    return null;
  }

  // Old shape fallback (area at the end) — see the doc comment above.
  if (remaining.length > 2) return null;

  if (remaining.length === 1) {
    if (looksLikeListingSlugId(remaining[0])) result.listingSlugId = remaining[0];
    else result.areaSlug = remaining[0];
    return result;
  }

  const [localitySeg, listingSeg] = remaining;
  if (!looksLikeListingSlugId(listingSeg)) return null;
  result.areaSlug = localitySeg;
  result.listingSlugId = listingSeg;
  return result;
}

/** Maps a parsed, resolved browse target onto the `fetchListings` query shape the mega-menu
 * already uses for the identical combination — `cityId`/`areaId` are added by the caller once
 * resolved, since this function only knows about the URL grammar, not the DB. */
export function buildQueryForSegments(parsed: ParsedSegments): SegmentQuery {
  const { transactionGroup, category, facetValue } = parsed;
  if (!category) {
    return transactionGroup ? { homeCategory: transactionGroup === "buy" ? "buy" : "rentLease" } : {};
  }
  if (category === "furniture") {
    return {
      category: "furniture",
      // No group in the path (`/furniture`) means both sides deliberately — furniture is
      // postable as sell AND rent, so defaulting the absent group to one of them would hide
      // half the listings on a URL that promised all of them.
      transactionType: transactionGroup === undefined ? undefined : transactionGroup === "buy" ? "sell" : "rent",
      condition: typeof facetValue === "string" ? facetValue : undefined,
    };
  }
  if (category === "pg") return { homeCategory: "pg", sharingType: typeof facetValue === "string" ? facetValue : undefined };
  if (category === "interiors") return { homeCategory: "interiors", serviceType: typeof facetValue === "string" ? facetValue : undefined };
  if (category === "storage" || category === "coworking") {
    return { homeCategory: "rentLease", propertyType: category };
  }
  // house/apartment/villa/plot/commercial. Same rule as furniture above: an absent group means
  // "either", so omit homeCategory rather than letting the ternary silently pick rent.
  return {
    homeCategory: transactionGroup === undefined ? undefined : transactionGroup === "buy" ? "buy" : "rentLease",
    propertyType: category,
    bedrooms: typeof facetValue === "number" ? [facetValue] : undefined,
  };
}

/** Maps a parsed URL onto the homepage's tab-grouped `HomeCategoryFilter` — used to highlight the
 * right tab (and thus mega-menu) in `<Header>` when it's rendered on a path-driven SEO page rather
 * than the homepage's own query-string-driven one. Falls back to "buy" for the bare city/group
 * root, matching the homepage's own default tab. */
export function homeCategoryForSegments(parsed: ParsedSegments): HomeTabValue {
  const { category } = parsed;
  if (category === "furniture") return "furniture";
  if (category === "pg") return "pg";
  if (category === "coworking") return "coworking";
  if (category === "interiors") return "interiors";
  const transactionGroup = impliedTransactionGroup(parsed);
  // No group and nothing to imply one from is the city root (/bengaluru) or the national root
  // (/) — every category, which is what the "all" tab means. This used to fall through to "buy",
  // so those pages rendered "All Listings in Bengaluru" under a highlighted Buy tab.
  if (!transactionGroup) return "all";
  return transactionGroup === "rent-lease" ? "rentLease" : "buy";
}

/** The tab the header highlights. The same as `homeCategoryForSegments`, except that the US has a Commercial tab for its commercial
 * pages. Filters and copy keep going by `homeCategoryForSegments`, which says what is being bought or rented. */
export function headerTabForSegments(parsed: ParsedSegments, marketId: string = buildMarket().id): HomeTabValue {
  if (marketId === "us" && parsed.category === "commercial") return "commercial";
  return homeCategoryForSegments(parsed);
}

/**
 * The transaction group a path means, including the one it leaves unsaid.
 *
 * `buildBrowsePath` drops the group whenever the category only has one — plots are sell-only, so
 * Buy + Plots is `/bengaluru/plot`, not `/bengaluru/buy/plot`. That is a presentation choice, but
 * every reader that asked `parsed.transactionGroup` directly took it as *no transaction chosen*:
 * picking Plots under Buy made the transaction filter snap back to "All", which then hid the asset
 * filter, so the selection looked like it had been thrown away. The path had not lost the
 * transaction — it had never needed to spell it out.
 *
 * Only a single-group category implies anything. A house with no group in the path
 * (`/bengaluru/apartment`, reachable from older links) genuinely has not chosen between buying and
 * renting, and still answers `undefined`.
 */
export function impliedTransactionGroup(parsed: ParsedSegments): TransactionGroup | undefined {
  if (parsed.transactionGroup) return parsed.transactionGroup;
  if (!parsed.category) return undefined;
  const groups = categoryGroupsFor(parsed.category);
  return groups.length === 1 ? groups[0] : undefined;
}

/** Inverse of `homeCategoryForSegments` — the browse-path segments a header tab should land on,
 * so clicking a tab from a /{city}/... page moves to the equivalent browse page instead of
 * bouncing back to the homepage's query-string filter view.
 *
 * `furniture` is the one lossy direction: it is postable as both `sell` and `rent`
 * (POSTABLE_TRANSACTION_TYPES), so the homepage tab shows both while a browse path must pick a
 * group. It resolves to `buy` — the dominant intent for second-hand furniture, and the group the
 * mega menu lists first. Rent stays one click away in the mega menu, and the browse page's own
 * related links cross-link to it (see `browseSeoCopy`). `pg` (rent-only) and `interiors`
 * (sell-only) have exactly one group each, so they are not lossy. */
export function segmentsForHomeCategory(tab: HomeTabValue): {
  transactionGroup?: TransactionGroup;
  category?: ListingCategory;
} {
  switch (tab) {
    case "all":
      return {};
    // Both lease and sale: the commercial page for either.
    case "commercial":
      return { category: "commercial" };
    case "rentLease":
      return { transactionGroup: "rent-lease" };
    case "pg":
      return { transactionGroup: "rent-lease", category: "pg" };
    case "coworking":
      return { transactionGroup: "rent-lease", category: "coworking" };
    case "furniture":
      // No group: furniture is postable as both sell and rent, and `/furniture` now exists
      // precisely so this tab does not have to pick one and hide the other half.
      return { category: "furniture" };
    case "interiors":
      return { transactionGroup: "buy", category: "interiors" };
    default:
      return { transactionGroup: "buy" };
  }
}

/** Human-readable H1 for whatever combination of filters is active — shared by the homepage
 * (query-string driven) and the SEO catch-all route (path-segment driven), both of which reduce
 * to the same underlying dimensions. `fallbackLabel` is used when nothing more specific is
 * resolved (e.g. the homepage's current tab name, or "All Listings" for the SEO city root). */
/** Buy/Rent as a leading verb, which is how people phrase the search ("rent apartment in
 * Koramangala") and what the heading was missing entirely. Kept as the *group*, since `sell` and
 * `lease` are the same intent to a browsing visitor. */
const GROUP_VERBS: Record<TransactionGroup, string> = { buy: "Buy", "rent-lease": "Rent" };

/** Furnishing labels come from the same config the posting form and the filter use, so the three
 * cannot drift apart. */
function furnishingLabel(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return categoryFieldsFor("apartment", buildMarket().id).find((f) => f.key === "furnished")?.options?.find((o) => o.value === value)
    ?.label;
}

/** "between ₹20k and ₹2L" / "under ₹2L" / "above ₹20k" — omitted entirely when neither bound is
 * set, so an unfiltered heading reads no differently than before. */
function priceClause(minPrice?: number, maxPrice?: number): string | undefined {
  if (minPrice !== undefined && maxPrice !== undefined) return `between ${formatINR(minPrice)} and ${formatINR(maxPrice)}`;
  if (maxPrice !== undefined) return `under ${formatINR(maxPrice)}`;
  if (minPrice !== undefined) return `above ${formatINR(minPrice)}`;
  return undefined;
}

/**
 * Where the results are, in words.
 *
 * A single area names it ("BTM Layout, Bengaluru"); several are counted rather than listed ("4
 * areas of Bengaluru"), because naming them runs long, varies per visitor, and would put a
 * different string in the heading for every combination of checkboxes. No city at all is "India",
 * matching what the national routes already pass.
 */
export function buildPlaceLabel(params: { cityName: string; areaName?: string; areaCount?: number }): string {
  const { cityName, areaName, areaCount } = params;
  if (areaName) return `${areaName}, ${cityName}`;
  if (areaCount !== undefined && areaCount > 1) return `${areaCount} areas of ${cityName}`;
  return cityName;
}

/** The subject of the heading — "Apartments", "2 BHK Houses", "PG Single Sharing" — without the
 * place. Split out of `buildHeading` so the place can be substituted (a count instead of a name)
 * and so the verb, furnishing and price can wrap around it. */
function buildHeadingSubject(params: {
  fallbackLabel: string;
  propertyType?: PropertyTypeFilter;
  bedrooms?: number;
  listingCategory?: ListingCategory;
  transactionType?: TransactionType;
  sharingType?: string;
  condition?: string;
  serviceType?: string;
  /** Suppresses the "for Sale"/"for Rent" suffix, which would otherwise read "Rent Apartments for
   * Rent" once a leading verb is present. */
  hasVerb?: boolean;
}): string {
  const { fallbackLabel, propertyType, bedrooms, listingCategory, transactionType, sharingType, condition, serviceType, hasVerb } =
    params;

  if (listingCategory) {
    const conditionLabel = condition
      ? CATEGORY_FIELD_CONFIG.furniture.find((f) => f.key === "condition")?.options?.find((o) => o.value === condition)?.label
      : undefined;
    const base = `${conditionLabel ? `${conditionLabel} ` : ""}${CATEGORY_LABELS[listingCategory]}`;
    const suffix = !hasVerb && transactionType ? TRANSACTION_LABELS[transactionType] : "";
    return `${base} ${suffix}`.replace(/\s+/g, " ").trim();
  }
  if (bedrooms !== undefined && propertyType) return `${bedroomLabel(bedrooms)} ${bedWord(buildMarket().id)} ${CATEGORY_LABELS[propertyType]}`;
  if (sharingType) {
    const label = CATEGORY_FIELD_CONFIG.pg.find((f) => f.key === "sharingType")?.options?.find((o) => o.value === sharingType)?.label ?? sharingType;
    return `PG ${label}`;
  }
  if (serviceType) {
    const label =
      CATEGORY_FIELD_CONFIG.interiors.find((f) => f.key === "serviceType")?.options?.find((o) => o.value === serviceType)?.label ?? serviceType;
    return `${label} Interiors`;
  }
  if (propertyType) return CATEGORY_LABELS[propertyType];
  return fallbackLabel;
}

/**
 * The heading, in the order people say it:
 *
 *   `{Verb} {Furnishing} {BHK} {Asset} in {Place} {Price}`
 *
 * e.g. "Rent Unfurnished Apartments in 4 areas of Bengaluru between ₹20k and ₹2L".
 *
 * Every slot beyond the subject is optional, so callers passing only path facets get the same
 * shape as before plus the verb. That split is deliberate and is what the two call sites use:
 *
 * - **`<title>` / metadata: path facets only.** These pages are indexed, and a title driven by
 *   the path stays stable instead of producing a permutation per filter combination on URLs that
 *   canonicalise straight back to it.
 * - **The H1: path facets *and* the query filters.** That is what the visitor is actually looking
 *   at, and on a canonicalised variant it carries no ranking weight.
 */
export function buildHeading(params: {
  fallbackLabel: string;
  cityName: string;
  areaName?: string;
  /** How many areas are selected, when it is more than one and no single area names the path. */
  areaCount?: number;
  propertyType?: PropertyTypeFilter;
  bedrooms?: number;
  listingCategory?: ListingCategory;
  transactionType?: TransactionType;
  /** Adds the leading Buy/Rent. */
  transactionGroup?: TransactionGroup;
  sharingType?: string;
  condition?: string;
  serviceType?: string;
  /** `?furnished=` — H1 only. */
  furnished?: string;
  /** `?minPrice=`/`?maxPrice=` — H1 only. */
  minPrice?: number;
  maxPrice?: number;
}): string {
  const verb = params.transactionGroup ? GROUP_VERBS[params.transactionGroup] : undefined;
  const subject = buildHeadingSubject({ ...params, hasVerb: verb !== undefined });
  const place = buildPlaceLabel(params);

  return [verb, furnishingLabel(params.furnished), subject, `in ${place}`, priceClause(params.minPrice, params.maxPrice)]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
