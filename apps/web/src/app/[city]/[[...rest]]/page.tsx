import { notFound, permanentRedirect } from "next/navigation";
import { isThinAreaPage } from "@/lib/seoIndexing";
import type { Metadata } from "next";
import type { ListingCategory, ListingDetailDto } from "@bhavano/types";
import { plainListingDescription } from "@bhavano/types/listingDescriptionFormat";
import { slugify } from "@bhavano/types/slugify";
import { AMENITY_KEYS } from "@bhavano/types/categoryFields";
import type { AreaUnit } from "@bhavano/types/areaUnit";
import { auth } from "@/auth";
import {
  fetchAreaListingCounts,
  fetchAreas,
  fetchCities,
  fetchCitySlugRedirect,
  fetchListingById,
  fetchListingInventory,
  fetchListingMeta,
  fetchListings,
  fetchNearbyListings,
} from "@/lib/bff";
import { rankAreasForLinks } from "@/lib/areaRanking";
import { areasNearestFirst } from "@/lib/nearbyCopy";
import { sessionAccessToken, sessionHeaderName } from "@/lib/session";
import { CATEGORY_LABELS, isListingCategory, isTransactionType, resolveArea, resolveCity, formerCityRedirectPath } from "@/lib/browseRoute";
import { buildBrowsePath, buildListingPath } from "@/lib/listingPath";
import { siteMetaOther } from "@/lib/smartAppBanner";
import {
  buildFacetSlug,
  buildHeading,
  buildQueryForSegments,
  extractListingId,
  FURNISHING_VALUES,
  parseEnum,
  parseIntList,
  parsePage,
  parsePositiveInt,
  parseSegments,
  impliedTransactionGroup,
  isReservedSegment,
  SHARING_TYPE_VALUES,
  CONDITION_VALUES,
  SERVICE_TYPE_VALUES,
  SORT_VALUES,
  POSTED_BY_VALUES,
  transactionGroupFor,
  type ParsedSegments,
  retiredPathSegments,
} from "@/lib/seoRoute";
import { parseAreaSelection } from "@/lib/areaSelection";
import { BrowseListingsView, PAGE_SIZE } from "@/components/home/BrowseListingsView";
import { ListingDetailView } from "@/components/home/ListingDetailView";
import { JsonLd } from "@/components/JsonLd";
import { SERVER_MARKET } from "@/lib/serverMarket";
import { buildMarket } from "@/lib/marketRobots";
import { parseSearchFacts, type SearchFacts } from "@bhavano/types/searchFacts";
import { marketCopy } from "@/lib/marketCopy";
import { areaMetaTitle, listingMetaDescription, listingMetaTitle, truncateForMeta } from "@/lib/seoTitles";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://local.bhavano.com";

type RouteParams = { city: string; rest?: string[] };

/** Pre-restructuring URLs were /{transaction}/{category}/{city}/{locality}/{slug}-{id} — Next.js
 * doesn't allow two sibling top-level dynamic segments with different names (`[transaction]` vs
 * `[city]`), so rather than a separate route tree, a legacy URL is detected and redirected from
 * inside this same catch-all: its first segment is a raw TransactionType, never a real city slug. */
async function legacyRedirect(transaction: string, rest: string[]): Promise<never> {
  const [category, citySlug, locality, slugId] = rest;
  if (!isTransactionType(transaction)) notFound();
  // The display path the ads show (www.bhavano.com/rent/bengaluru) is not a real URL; send anyone who types it to the city's page for that group.
  if (category && !isListingCategory(category) && !citySlug && rest.length === 1) {
    const cityRow = await resolveCity(category);
    if (cityRow) permanentRedirect(buildBrowsePath({ cityName: cityRow.name, transactionGroup: transactionGroupFor(transaction) }));
  }
  if (!category || !isListingCategory(category) || !citySlug) notFound();

  if (slugId) {
    const listing = await fetchListingById(extractListingId(slugId)).catch(() => null);
    if (!listing) notFound();
    permanentRedirect(buildListingPath(listing));
  }

  const cityRow = (await resolveCity(citySlug)) ?? (await fetchCitySlugRedirect(citySlug).catch(() => null));
  if (!cityRow) notFound();
  const areaRow = locality ? await resolveArea(cityRow.id, locality) : null;
  if (locality && !areaRow) notFound();

  permanentRedirect(
    buildBrowsePath({ cityName: cityRow.name, transactionGroup: transactionGroupFor(transaction), category, areaName: areaRow?.name }),
  );
}

/** National browsing — `/buy`, `/rent-lease/pg`, `/furniture` — where the first segment is
 * reserved category vocabulary rather than a city slug.
 *
 * Returns null for anything that is not national, so the caller falls through to the city and
 * legacy branches untouched. Two rejections carry the weight:
 *
 * - **An area disqualifies it.** A locality only exists inside a city, so a parse that yields
 *   one is really the legacy `/{transaction}/{category}/{city}` shape — `/buy/apartment/bengaluru`
 *   parses as group+category+area and must keep 301ing, not render nationally.
 * - **A listing slug-id disqualifies it.** Every listing has a canonical URL under its own city.
 *
 * This ordering matters because "buy" is both a TransactionGroup and a TransactionType, so `/buy`
 * would otherwise be swallowed by `legacyRedirect` and 404. */
function nationalSegments(first: string, rest: string[]): ParsedSegments | null {
  if (!isReservedSegment(first)) return null;
  const parsed = parseSegments([first, ...rest]);
  if (!parsed || parsed.areaSlug || parsed.listingSlugId) return null;
  return parsed;
}

/** `filters` is omitted for the `<title>` and supplied for the H1 — see buildHeading's own note on
 * why the indexed title stays driven by the path while the visible heading describes the actual
 * view. */
function headingFor(
  parsed: ParsedSegments,
  cityName: string,
  areaName?: string,
  filters?: {
    areaCount?: number;
    furnished?: string;
    minPrice?: number;
    maxPrice?: number;
    sharingType?: string;
    condition?: string;
    serviceType?: string;
  },
): string {
  const query = buildQueryForSegments(parsed);
  // Sharing and service type name the *subject* ("PG Double sharing", "Modular Kitchen Interiors"),
  // which buildHeading only reaches when no category label has already claimed it. A path facet
  // does that by leaving `parsed.category` out of the fallback below; a query-param choice has to
  // suppress it the same way or it would read "PG Accommodation" with the filter invisible.
  // Condition is different — "Used Furniture" wants the category label — so it is not listed here.
  const namesSubject = filters?.sharingType !== undefined || filters?.serviceType !== undefined;
  return buildHeading({
    ...filters,
    // Buy/Rent, from the path — so it is in the title too, which is where people's own phrasing
    // ("rent apartment in koramangala") actually matches. The *implied* group, so /bengaluru/plot
    // (whose path omits the sell-only group as redundant) reads "Buy Plots in Bengaluru" rather
    // than dropping the verb the filter row shows.
    transactionGroup: impliedTransactionGroup(parsed),
    // A group with no category is not "All Listings" — /buy and /bengaluru/buy are specifically
    // things for sale, and said so nowhere before this. With the leading verb now carrying that,
    // the label drops the "for Sale"/"for Rent" it used to need: "Buy Properties in India", not
    // "Buy Properties for Sale in India".
    fallbackLabel: impliedTransactionGroup(parsed) ? "Properties" : "All Listings",
    cityName,
    areaName,
    propertyType: query.propertyType,
    bedrooms: query.bedrooms?.[0],
    // buildQueryForSegments folds pg and interiors into `homeCategory` and drops `category`, so
    // /rent-lease/pg lost its label and read "All Listings". Fall back to the category from the
    // URL — but only when no narrower branch of buildHeading would have fired, since those read
    // better: a facet gives "PG Single Sharing", a propertyType gives "2 BHK Apartments".
    listingCategory:
      query.category ??
      (parsed.facetValue === undefined && !query.propertyType && !namesSubject ? parsed.category : undefined),
    transactionType: query.transactionType,
    // Query param over path facet, the same precedence `bedrooms` and `areaIds` already have.
    sharingType: filters?.sharingType ?? query.sharingType,
    condition: filters?.condition ?? query.condition,
    serviceType: filters?.serviceType ?? query.serviceType,
  });
}

/**
 * The three config-derived select filters from Phase 2 of docs/plans/contextual-search-filters.md.
 *
 * `BrowseFilterBar` has always written these as query params and `ListListingsDto` has always
 * accepted them, but neither route branch read them back — so choosing "Double sharing" on
 * /bengaluru/pg changed the URL, kept the pill lit, and returned the unfiltered 34 listings. Only
 * the path-facet spelling (/bengaluru/pg/double) ever filtered.
 */
function parseAssetSelects(sp: Record<string, string | string[] | undefined>): {
  sharingType?: string;
  condition?: string;
  serviceType?: string;
  facts: SearchFacts;
} {
  return {
    sharingType: parseEnum(sp.sharingType, SHARING_TYPE_VALUES),
    condition: parseEnum(sp.condition, CONDITION_VALUES),
    serviceType: parseEnum(sp.serviceType, SERVICE_TYPE_VALUES),
    facts: parseSearchFacts((key) => sp[key], buildMarket().id),
  };
}

/** `?amenities=lift,gym` — validated against the config's own keys so a hand-edited URL cannot
 * reach the BFF with a key its DTO would reject. Which of them apply to the category being browsed
 * is the filter row's business; an amenity the category never declares simply matches nothing. */
function parseAmenities(value: string | string[] | undefined): string[] | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return undefined;
  const keys = raw.split(",").filter((key) => AMENITY_KEYS.includes(key));
  return keys.length > 0 ? keys : undefined;
}

/** The canonical browse path for this exact resolved depth, built fresh from the resolved city/
 * area/segments (not the raw requested path) — so a pre-migration, area-last URL that still
 * resolves (see `parseSegments`) always canonicalizes/redirects to the current area-first shape,
 * never to itself. Filtered query strings (?minPrice=.., ?furnished=..) layer on top of this same
 * clean path without changing it. */
function resolvedCanonicalPath(cityName: string, parsed: ParsedSegments, areaName?: string): string {
  return buildBrowsePath({
    cityName,
    transactionGroup: parsed.transactionGroup,
    category: parsed.category,
    facetValue: parsed.facetValue,
    areaName,
  });
}

function breadcrumbJsonLd(cityName: string, citySlug: string, parsed: ParsedSegments, areaName?: string) {
  const items: { name: string; path: string }[] = [{ name: cityName, path: `/${citySlug}` }];
  let path = `/${citySlug}`;

  if (areaName) {
    path += `/${slugify(areaName)}`;
    items.push({ name: areaName, path });
  }
  if (parsed.transactionGroup) {
    path += `/${parsed.transactionGroup}`;
    items.push({ name: parsed.transactionGroup === "buy" ? "Buy" : buildMarket().id === "us" ? "Rent" : "Rent & Lease", path });
  }
  if (parsed.category) {
    path += `/${parsed.category}`;
    items.push({ name: CATEGORY_LABELS[parsed.category], path });
  }
  if (parsed.facetValue !== undefined && parsed.category) {
    path += `/${buildFacetSlug(parsed.category, parsed.facetValue)}`;
    items.push({ name: String(parsed.facetValue), path });
  }

  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}

// Categories with real property/land, as opposed to rentable space, goods, or services — these
// get a location-aware `RealEstateListing` instead of the generic `Product` schema.
const REAL_ESTATE_CATEGORIES = new Set<ListingCategory>(["house", "apartment", "villa", "plot", "commercial", "condo", "townhouse", "multifamily", "manufactured", "room"]);

// `attributes` values arrive as sanitized strings from PostAdWizard's number inputs, never numbers.
const SQFT_ATTRIBUTE_KEY: Partial<Record<ListingCategory, string>> = {
  house: "sqft",
  apartment: "sqft",
  villa: "sqft",
  condo: "sqft",
  townhouse: "sqft",
  multifamily: "carpetAreaSqft",
  manufactured: "carpetAreaSqft",
  commercial: "sqft",
  plot: "plotAreaSqft",
};

function numericAttribute(value: unknown): number | undefined {
  if (value === undefined || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

// schema.org's `unitCode` uses UN/CEFACT codes — there's no standard one for "cent" (a
// India-specific land unit), so a Plot/Commercial listing measured in cents omits `floorSize`
// entirely rather than emitting a wrong unit code.
const AREA_UNIT_CODE: Partial<Record<AreaUnit, string>> = {
  sqft: "FTK",
  sqm: "MTK",
  acre: "ACR",
  hectare: "HAR",
};

/** What this listing is, in one string, for a machine to read.
 *
 * The seller's own description first — it is the only field written to describe the place rather
 * than to label it. `specs` was standing in for this before the field existed, which meant every
 * listing page described itself as "3 Beds, 1450 sqft". Title last, so there is always something.
 *
 * As plain text on one line: the description comes from a textarea and carries line breaks, and may
 * carry bold and bullet marks. Those belong on the page (see ListingDetailView), not inside a meta tag
 * or structured data. */
function listingSummary(listing: Pick<ListingDetailDto, "description" | "specs" | "title">): string {
  const own = plainListingDescription(listing.description ?? "");
  return own || listing.specs.join(", ") || listing.title;
}

function listingJsonLd(listing: ListingDetailDto) {
  // priceOnRequest listings ("Contact for price") have no real amount to report — emitting
  // `price: "0"` would be actively misleading to crawlers/rich results, so the whole Offer is
  // omitted rather than reporting a fake price. See docs/plans/pg-coworking-google-places-leadgen.md.
  // Offer.price must be the actual whole-rupee total a buyer pays — when `priceUnit` is set,
  // `listing.price` is a per-unit display figure ("5,000" meaning ₹5,000/cent), not the total, so
  // it's re-derived from the area attribute rather than reported as-is.
  const offerPriceDigits = (() => {
    const shown = Number(listing.price.replace(/[^\d]/g, ""));
    if (!listing.priceUnit) return String(shown);
    const areaKey = SQFT_ATTRIBUTE_KEY[listing.category];
    const areaValue = areaKey ? numericAttribute(listing.attributes[areaKey]) : undefined;
    return areaValue ? String(Math.round(shown * areaValue)) : String(shown);
  })();
  const offers = listing.priceOnRequest
    ? undefined
    : {
        "@type": "Offer",
        price: offerPriceDigits,
        priceCurrency: "INR",
        availability: listing.status === "active" ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
        url: `${SITE_URL}${buildListingPath(listing)}`,
      };

  if (!REAL_ESTATE_CATEGORIES.has(listing.category)) {
    // Google's Product snippet requires `offers` (or aggregateRating/review). A "contact for price" PG,
    // coworking space, storage unit or service has no amount to report, and a Product without one is
    // flagged invalid in Search Console / site audits (49 pages as of 2026-10-20). Those are places and
    // services, not products, so they are described as what they are instead; anything with a real price
    // keeps the Product + Offer it always had. See docs/plans/structured-data-no-price-listings.md.
    if (!offers) {
      const base = {
        name: listing.title,
        description: listingSummary(listing),
        url: `${SITE_URL}${buildListingPath(listing)}`,
        image: listing.photosFull,
      };
      if (listing.category === "interiors") return { "@type": "Service", ...base, areaServed: listing.cityName };
      if (listing.category === "furniture") return { "@type": "Thing", ...base };
      return {
        "@type": "Place",
        ...base,
        address: {
          "@type": "PostalAddress",
          addressLocality: listing.area,
          addressRegion: listing.cityName,
          addressCountry: SERVER_MARKET.countryCode,
        },
        ...(listing.lat !== undefined && listing.lng !== undefined
          ? { geo: { "@type": "GeoCoordinates", latitude: listing.lat, longitude: listing.lng } }
          : {}),
      };
    }
    return {
      "@type": "Product",
      name: listing.title,
      description: listingSummary(listing),
      category: listing.category,
      image: listing.photosFull,
      offers,
    };
  }

  const sqftKey = SQFT_ATTRIBUTE_KEY[listing.category];
  const sqft = sqftKey ? numericAttribute(listing.attributes[sqftKey]) : undefined;
  const areaUnitCode = sqftKey
    ? AREA_UNIT_CODE[(listing.attributes[`${sqftKey}Unit`] as AreaUnit | undefined) ?? "sqft"]
    : undefined;
  const bedrooms = numericAttribute(listing.attributes.bedrooms);

  return {
    "@type": "RealEstateListing",
    name: listing.title,
    description: listingSummary(listing),
    url: `${SITE_URL}${buildListingPath(listing)}`,
    image: listing.photosFull,
    address: {
      "@type": "PostalAddress",
      addressLocality: listing.area,
      addressRegion: listing.cityName,
      addressCountry: SERVER_MARKET.countryCode,
    },
    ...(listing.lat !== undefined && listing.lng !== undefined
      ? { geo: { "@type": "GeoCoordinates", latitude: listing.lat, longitude: listing.lng } }
      : {}),
    ...(bedrooms !== undefined ? { numberOfRooms: bedrooms } : {}),
    ...(sqft !== undefined && areaUnitCode ? { floorSize: { "@type": "QuantitativeValue", value: sqft, unitCode: areaUnitCode } } : {}),
    ...(offers ? { offers } : {}),
  };
}

/** The national counterpart of the city page body below. Deliberately a separate function rather
 * than threading `cityRow: City | null` through that one: the city branch resolves an area, builds
 * breadcrumb JSON-LD, canonicalises an area-first path and fetches that city's areas, none of
 * which mean anything without a city. Making all of it conditional is where SEO regressions hide.
 *
 * No breadcrumb JSON-LD and no SEO intro copy here on purpose — both are city-shaped — and these
 * routes stay out of sitemap.xml, so they are navigation rather than acquisition surfaces. */
async function NationalBrowsePage({
  parsed,
  requestedPath,
  searchParams,
}: {
  parsed: ParsedSegments;
  /** The path as asked for, so a non-canonical spelling can 301 the way the city branch does. */
  requestedPath: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Same canonical redirect the city branch does, and before any I/O: basePath depends only on
  // the parsed path, so resolving a session and the city list first would throw that work away on
  // every non-canonical request. Without this, /rent-lease/pg served a 200 beside /pg — the
  // self-canonical pointed Google at the right one, but two live URLs for identical content is a
  // weaker signal than one.
  const basePath = buildBrowsePath({
    transactionGroup: parsed.transactionGroup,
    category: parsed.category,
    facetValue: parsed.facetValue,
  });
  if (requestedPath !== basePath) permanentRedirect(basePath);

  const sp = await searchParams;
  const page = parsePage(sp.page);
  const minPrice = parsePositiveInt(sp.minPrice);
  const maxPrice = parsePositiveInt(sp.maxPrice);
  const furnished = parseEnum(sp.furnished, FURNISHING_VALUES);
  const sort = parseEnum(sp.sort, SORT_VALUES);
  const postedBy = parseEnum(sp.postedBy, POSTED_BY_VALUES);
  const bedroomsFromQuery = parseIntList(sp.bedrooms);
  const selects = parseAssetSelects(sp);
  const amenities = parseAmenities(sp.amenities);

  const session = await auth();
  const baseQuery = buildQueryForSegments(parsed);
  const allCities = await fetchCities(undefined, true);

  return (
    <BrowseListingsView
      query={{
        ...baseQuery,
        bedrooms: bedroomsFromQuery ?? baseQuery.bedrooms,
        minPrice,
        maxPrice,
        furnished,
        postedBy,
        sort,
        sharingType: selects.sharingType ?? baseQuery.sharingType,
        condition: selects.condition ?? baseQuery.condition,
        serviceType: selects.serviceType ?? baseQuery.serviceType,
        facts: selects.facts,
        amenities,
      }}
      heading={headingFor(parsed, marketCopy().anywhere)}
      filteredHeading={headingFor(parsed, marketCopy().anywhere, undefined, { furnished, minPrice, maxPrice, ...selects })}
      page={page}
      basePath={basePath}
      filterCategory={parsed.category}
      popularCities={allCities.filter((c) => c.isPopular)}
      userName={sessionHeaderName(session)}
      currentSegments={parsed}
      cityAreas={[]}
      allCities={allCities}
    />
  );
}

/** Puts the capitals back on "United States" after a heading is lower-cased. India's description is left exactly as it was. */
function keepCountryName(text: string): string {
  return text.replace("the united states", "the United States");
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { city, rest = [] } = await params;

  // National routes self-canonicalise and are deliberately absent from sitemap.xml: they overlap
  // the /{city}/... pages that are the actual ranking strategy, so they exist to be navigated to,
  // not to compete for the same queries.
  const national = nationalSegments(city, rest);
  if (national) {
    const heading = headingFor(national, marketCopy().anywhere);
    const path = buildBrowsePath({
      transactionGroup: national.transactionGroup,
      category: national.category,
      facetValue: national.facetValue,
    });
    return {
      // Bare, not `${heading} | Bhavano`: the root layout's title template already appends
      // " — Bhavano", so the explicit suffix produced "Buy Properties in India | Bhavano — Bhavano".
      title: heading,
      // Lower-cased to read as a sentence; a country name keeps its capitals (India's text is as it has always been).
      description: `Browse ${keepCountryName(heading.toLowerCase())} across every city on Bhavano. Post your own ad free — no brokerage.`,
      alternates: { canonical: path },
    };
  }

  if (isTransactionType(city)) return {};
  const cityRow = await resolveCity(city);
  if (!cityRow) {
    const next = await formerCityRedirectPath(city, rest);
    if (next) permanentRedirect(next);
    return {};
  }
  const parsed = parseSegments(rest);
  if (!parsed) return {};

  if (parsed.listingSlugId) {
    // The page component below fetches the full listing separately (fetchListingById) — this
    // is the lean, public, metadata-only endpoint (see ListingMetaDto's doc comment) so
    // generateMetadata's unavoidable second fetch (confirmed via testing that Next's App Router
    // doesn't dedupe generateMetadata against the page component here — see fetchListingById's
    // own comment) is cheap rather than a second full detail fetch.
    const listing = await fetchListingMeta(extractListingId(parsed.listingSlugId)).catch(() => null);
    if (!listing) return {};
    const canonicalPath = buildListingPath(listing);
    const priceText = [listing.price, listing.priceQualifier].filter(Boolean).join(" ");
    // With no seller-written description the summary is only the specs ("Single, Men"), so every similar
    // listing in an area got the identical meta description (flagged as duplicates by a site audit, 2026-10-20:
    // PGs in Marathahalli, Dum Dum and Aundh). The title leads in that case so each page's text is its own.
    // A seller's own description already differs per listing and is used as before.
    const ownDescription = plainListingDescription(listing.description ?? "");
    // India names the type and the place in both (see lib/seoTitles.ts); other markets keep their wording.
    const india = buildMarket().id === "in";
    const description = india
      ? listingMetaDescription({ ...listing, ownDescription })
      : truncateForMeta(
          ownDescription
            ? `${priceText} — ${listingSummary(listing)} in ${listing.area}, ${listing.cityName}.`
            : `${listing.title}: ${priceText} — ${listingSummary(listing)} in ${listing.area}, ${listing.cityName}.`,
        );
    // Sellers write titles of any length — up to a whole sentence — and the layout appends
    // " — Bhavano" to the <title>, which pushed many past what a results page shows (about 60
    // characters) and was flagged by the SEO audit. The shortened form is only for <title>; the
    // page's heading, the share cards and the structured data keep the seller's full text.
    const metaTitle = india ? listingMetaTitle(listing) : truncateForMeta(listing.title, 50);
    return {
      title: metaTitle,
      description,
      alternates: { canonical: canonicalPath },
      // No `images` key at all (rather than an explicit `[]`) when the listing has no photo —
      // an empty array would suppress the site-wide default (opengraph-image.tsx) instead of
      // falling back to it.
      openGraph: { title: listing.title, description, ...(listing.ogImage ? { images: [listing.ogImage] } : {}) },
      twitter: { title: listing.title, description },
      // Safari's "Open" button takes an iPhone user to this exact listing in the app, not its home screen.
      other: siteMetaOther(`${SITE_URL}${canonicalPath}`),
    };
  }

  const areaRow = parsed.areaSlug ? await resolveArea(cityRow.id, parsed.areaSlug) : null;
  if (parsed.areaSlug && !areaRow) return {};

  const heading = headingFor(parsed, cityRow.name, areaRow?.name);
  // The plain `/{city}/{area}` page, as opposed to an area + category or facet page.
  const isPlainAreaPage = !!parsed.areaSlug && !parsed.transactionGroup && !parsed.category && !parsed.facetValue;

  // Count-driven description — matches the canonical (filter-stripped) page's actual result count,
  // since query-string filters (?minPrice=, ?furnished=, …) always collapse to this same canonical
  // URL (see `resolvedCanonicalPath` below) and never get their own indexable description.
  const baseQuery = buildQueryForSegments(parsed);
  const { total } = await fetchListings({ ...baseQuery, cityId: cityRow.id, areaId: areaRow?.id, limit: 1 }).catch(
    () => ({ total: 0, items: [], nextCursor: null }),
  );
  // "All Listings in Ghatlodiya" matches nothing anyone types; the plain locality page's <title> and description name what is
  // there instead. The H1 is unchanged.
  const metaHeading =
    isPlainAreaPage && total > 0 && buildMarket().id === "in"
      ? areaMetaTitle(await fetchListingInventory().catch(() => []), areaRow!.name, cityRow.name)
      : heading;
  const baseDescription =
    total > 0
      ? `${metaHeading} on Bhavano: ${total} ${total === 1 ? "listing" : "listings"} posted by owners and agents.`
      : `Browse ${heading} on Bhavano.`;

  // Distinct-window pagination (docs/plans/seo-distinct-window-pagination.md): page 1 is the
  // clean canonical as before, but page N>1 is genuinely different content — self-canonical with
  // `?page=N` (not collapsed into page 1) so each page can be indexed independently. Filter query
  // strings (?minPrice=, ?furnished=, …) still collapse to the clean base path, unaffected.
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const canonicalBase = resolvedCanonicalPath(cityRow.name, parsed, areaRow?.name);
  const canonicalPath = page > 1 ? `${canonicalBase}?page=${page}` : canonicalBase;
  const title = page > 1 ? `${metaHeading} — Page ${page}` : metaHeading;
  // Each page is its own indexable URL, so each needs its own description — every page past the
  // first used to repeat page 1's word for word, which Search Console flags as duplicates. The
  // window of results it holds makes it distinct without inventing copy.
  const firstShown = (page - 1) * PAGE_SIZE + 1;
  const lastShown = Math.min(page * PAGE_SIZE, total);
  const description =
    page > 1 && total > 0
      ? `${baseDescription} Page ${page}: showing listings ${firstShown}–${Math.max(lastShown, firstShown)}.`
      : baseDescription;

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: { title, description },
    twitter: { title, description },
    // A valid city/area/category/bhk combination with zero current listings still renders a real
    // 200 (RequirementPrompt + nearby links, not a dead end — see BrowseListingsView's own
    // comment on why page-1 zero-results is an intentional 200, not a 404) but has no listing
    // content to back the title/heading it still shows. Left un-signalled, Google crawls it via
    // every real page's own "explore nearby" links (sitemap.ts never submits these directly —
    // only combinations with real inventory), judges the thin boilerplate a soft 404, and flags
    // it in Search Console. `follow: true` keeps link equity moving through those nearby links to
    // the real, indexable pages instead of dead-ending it here.
    ...(total === 0 || (isPlainAreaPage && isThinAreaPage(total)) ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function CityBrowsePage({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { city, rest = [] } = await params;

  const retired = retiredPathSegments([city, ...rest]);
  if (retired) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(await searchParams)) {
      for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, item);
    }
    const qs = query.toString();
    permanentRedirect(`/${retired.join("/")}${qs ? `?${qs}` : ""}`);
  }

  const national = nationalSegments(city, rest);
  if (national) {
    return NationalBrowsePage({
      parsed: national,
      requestedPath: `/${[city, ...rest].join("/")}`,
      searchParams,
    });
  }

  if (isTransactionType(city)) await legacyRedirect(city, rest);

  const cityRow = await resolveCity(city);
  if (!cityRow) {
    const next = await formerCityRedirectPath(city, rest);
    if (next) permanentRedirect(next);
    notFound();
  }

  const parsed = parseSegments(rest);
  if (!parsed) notFound();

  const session = await auth();

  if (parsed.listingSlugId) {
    const id = extractListingId(parsed.listingSlugId);
    const listing = await fetchListingById(id, session?.accessToken).catch(() => null);
    if (!listing) notFound();

    const canonicalPath = buildListingPath(listing);
    const requestedPath = `/${city}/${rest.join("/")}`;
    if (requestedPath !== canonicalPath) permanentRedirect(canonicalPath);

    // Areas as well as cities, for the footer's location blocks — same pair the browse branch
    // below fetches. Listing pages are where search traffic actually lands, so leaving them
    // without a footer left every area and city page under-linked from the deepest, most
    // content-rich pages on the site.
    const [allCitiesForDetail, areasForDetail, countsForDetail] = await Promise.all([
      fetchCities(undefined, true),
      fetchAreas(cityRow.id, undefined, true),
      fetchAreaListingCounts(cityRow.id),
    ]);
    // Most-listed areas first, so the footer links the areas worth ranking (see lib/areaRanking.ts).
    const cityAreasForDetail = rankAreasForLinks(areasForDetail, countsForDetail);

    return (
      <>
        <JsonLd data={breadcrumbJsonLd(cityRow.name, city, parsed, listing.area)} />
        <JsonLd data={listingJsonLd(listing)} />
        <ListingDetailView
          listing={listing}
          popularCities={allCitiesForDetail.filter((c) => c.isPopular)}
          allCities={allCitiesForDetail}
          cityAreas={cityAreasForDetail}
          cityName={cityRow.name}
          userName={sessionHeaderName(session)}
          accessToken={sessionAccessToken(session)}
        />
      </>
    );
  }

  const areaRow = parsed.areaSlug ? await resolveArea(cityRow.id, parsed.areaSlug) : null;
  if (parsed.areaSlug && !areaRow) notFound();

  // A pre-migration, area-last URL that still parses (see `parseSegments`) always redirects here
  // to the current area-first shape — the query string (minPrice/furnished/area/etc., handled
  // below) never affects this comparison, so filtered variants of an already-canonical path are
  // never redirected.
  const canonicalPath = resolvedCanonicalPath(cityRow.name, parsed, areaRow?.name);
  const requestedPath = `/${city}${rest.length ? `/${rest.join("/")}` : ""}`;
  if (requestedPath !== canonicalPath) permanentRedirect(canonicalPath);

  const sp = await searchParams;
  const page = parsePage(sp.page);
  const minPrice = parsePositiveInt(sp.minPrice);
  const maxPrice = parsePositiveInt(sp.maxPrice);
  const furnished = parseEnum(sp.furnished, FURNISHING_VALUES);
  const sort = parseEnum(sp.sort, SORT_VALUES);
  const postedBy = parseEnum(sp.postedBy, POSTED_BY_VALUES);

  // The multi-select BHK filter (`?bedrooms=1,3,5`) — when present it wins over the single
  // bedroom bucket already resolved from the path facet (same precedence `areaIds` already has
  // over the path-based `areaId`), since it reflects a more specific, more recent user choice.
  const bedroomsFromQuery = parseIntList(sp.bedrooms);

  // Soft, best-effort locality filter for the search bar's "area in a city" case, which has no
  // path segment of its own once a category isn't also known — unlike `parsed.areaSlug` (a real
  // path segment), an unresolved `?area=` is silently ignored rather than a 404.
  // `resolveArea` matches a slug, but the search bar sends the words as typed ("hsr layout"), so the
  // text is slugified first. Without that, any area name of more than one word never resolved and
  // fell through to a title search.
  const areaQueryParam = typeof sp.area === "string" ? sp.area : undefined;
  const areaRowFromQuery = !areaRow && areaQueryParam ? await resolveArea(cityRow.id, slugify(areaQueryParam)).catch(() => null) : null;
  // The search bar's leftover text after city/category/price extraction is only ever a
  // *guess* at a locality — when it doesn't match a real area in this city, it was previously
  // just dropped on the floor (silently returning the city's unfiltered listings). Falling back
  // to a real title search here is what lets a plain keyword (or a city-name-shaped word that
  // isn't actually a locality of the city being browsed) still find something.
  const qFromUnresolvedArea = areaQueryParam && !areaRow && !areaRowFromQuery ? areaQueryParam : undefined;

  // A search that named a real area (`/bengaluru?area=hsr+layout&rememberCity=0`) is the same
  // page as the area's own address, so it goes there: the path is what is indexed and shared, the
  // query form is a duplicate with a heading that said "all of Bengaluru" over one area's results.
  // The category and facet the search bar already put in the path are kept, and every other query
  // param (price, `rememberCity=0`, ...) travels along; only `area` is dropped, since the path now
  // carries it. Cannot loop: the target has the area in its path, so `areaRow` resolves and this
  // branch is skipped. A permanent redirect, so already-shared `?area=` links consolidate onto it.
  if (areaRowFromQuery) {
    const target = buildBrowsePath({
      cityName: cityRow.name,
      areaName: areaRowFromQuery.name,
      transactionGroup: parsed.transactionGroup,
      category: parsed.category,
      facetValue: parsed.facetValue,
    });
    const carried = new URLSearchParams();
    for (const [key, value] of Object.entries(sp)) {
      if (key === "area") continue;
      if (typeof value === "string") carried.set(key, value);
      else if (Array.isArray(value)) value.forEach((v) => carried.append(key, v));
    }
    const qs = carried.toString();
    permanentRedirect(qs ? `${target}?${qs}` : target);
  }

  // `AreaFilter`'s multi-select — a comma-separated list of area ids (`?areas=`), distinct from
  // the single-locality `?area=`/path-based cases above. No resolution needed, these ids round-trip
  // straight into the backend's `areaIds` filter.
  const { areaIds, noneSelected: noAreaSelected } = parseAreaSelection(sp.areas);

  const selects = parseAssetSelects(sp);
  const amenities = parseAmenities(sp.amenities);

  const baseQuery = buildQueryForSegments(parsed);
  const heading = headingFor(parsed, cityRow.name, areaRow?.name);
  const [allCities, cityAreas, areaCounts] = await Promise.all([
    fetchCities(undefined, true),
    fetchAreas(cityRow.id, undefined, true),
    fetchAreaListingCounts(cityRow.id),
  ]);
  // The footer and "Explore nearby" link to the areas with the most listings, not the first few
  // alphabetically. The area filter keeps the full alphabetical `cityAreas`.
  const linkAreas = rankAreasForLinks(cityAreas, areaCounts);
  // On any area page: orders "Explore nearby" by distance, and fills a thin plain area page with what is around it.
  const nearby = areaRow ? await fetchNearbyListings(areaRow.id, sessionAccessToken(session)) : null;
  // By the area's own total, not the grid's: a filter that hides everything must not make a busy area look thin. No counts, no block.
  const isThinArea =
    !!areaRow && !parsed.transactionGroup && !parsed.category && !parsed.facetValue && Object.keys(areaCounts).length > 0 && isThinAreaPage(areaCounts[areaRow.id] ?? 0);

  const filteredHeading = headingFor(parsed, cityRow.name, areaRow?.name, {
    // Only counted when several are chosen and no single area names the path — one area is
    // named, and "all areas" is just the city.
    areaCount: areaIds && areaIds.length > 1 ? areaIds.length : undefined,
    furnished,
    minPrice,
    maxPrice,
    ...selects,
  });

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(cityRow.name, city, parsed, areaRow?.name)} />
      <BrowseListingsView
        query={{
          ...baseQuery,
          cityId: cityRow.id,
          areaId: areaRow?.id,
          areaIds,
          q: qFromUnresolvedArea,
          bedrooms: bedroomsFromQuery ?? baseQuery.bedrooms,
          minPrice,
          maxPrice,
          furnished,
          postedBy,
          sort,
          sharingType: selects.sharingType ?? baseQuery.sharingType,
          condition: selects.condition ?? baseQuery.condition,
          serviceType: selects.serviceType ?? baseQuery.serviceType,
          facts: selects.facts,
          amenities,
        }}
        cityName={cityRow.name}
        heading={heading}
        page={page}
        basePath={canonicalPath}
        filterCategory={parsed.category}
        popularCities={allCities.filter((c) => c.isPopular)}
        userName={sessionHeaderName(session)}
        currentSegments={parsed}
        pathAreaName={areaRow?.name}
        areaName={areaRow?.name ?? cityAreas[0]?.name}
        cityAreas={cityAreas}
        linkAreas={linkAreas}
        exploreAreas={areasNearestFirst(nearby, linkAreas)}
        nearby={isThinArea ? nearby : null}
        allCities={allCities}
        noAreaSelected={noAreaSelected}
        filteredHeading={
          qFromUnresolvedArea ? `${filteredHeading}: results for “${qFromUnresolvedArea}”` : filteredHeading
        }
      />
    </>
  );
}
