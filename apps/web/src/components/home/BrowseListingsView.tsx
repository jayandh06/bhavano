import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import type { Area, City, ListingCardDto, ListingCategory, NearbyListingsDto } from "@bhavano/types";
import { requirementCriteriaFromBrowse } from "@bhavano/types/requirementQuestions";
import { auth } from "@/auth";
import { fetchListings, type ListingsQuery } from "@/lib/bff";
import { headerTabForSegments, homeCategoryForSegments, impliedTransactionGroup, type ParsedSegments } from "@/lib/seoRoute";
import { citySlug } from "@bhavano/types/citySlug";
import { SponsoredSlot } from "./SponsoredCard";
import { sessionAccessToken } from "@/lib/session";
import { buildListingPath } from "@/lib/listingPath";
import { listingHeadlinePrice } from "@bhavano/types/priceWords";
import { Header } from "./Header";
import { ListingGrid } from "./ListingGrid";
import { PickAnAreaNotice } from "./PickAnAreaNotice";
import { SearchTracker } from "./SearchTracker";
import { RequirementPrompt } from "./RequirementPrompt";
import { AreaFilter } from "./AreaFilter";
import { FilterPanel, FilterProvider, FiltersButton } from "./FilterSection";
import { AssetTypeFilter } from "./TypeFilters";
import { BhkFilter } from "./BhkFilter";
import { BrowseFilterBar } from "./BrowseFilterBar";
import { OwnersOnlyToggle } from "./OwnersOnlyToggle";
import { SaveSearchButton } from "./SaveSearchButton";
import { SortDropdown } from "./SortDropdown";
import { Pagination } from "./Pagination";
import { Footer } from "./Footer";
import { AreaOverview } from "./AreaOverview";
import { AreaPrices } from "@/components/home/AreaPrices";
import { CityOverview } from "./CityOverview";
import { BrowseSeoIntro } from "./BrowseSeoIntro";
import { NearbyListings } from "./NearbyListings";
import { JsonLd } from "@/components/JsonLd";
import { resolvePopularSearches } from "@/lib/popularSearches";
import { marketCopy } from "@/lib/marketCopy";
import { LIST_VIEW_COOKIE, parseListingView } from "@/lib/listView";
import { ListViewToggle } from "./ListViewToggle";
import { BROWSE_MAP_COOKIE, parseBrowseMap, type BrowseMapPoint } from "@/lib/browseMap";
import { MapToggle } from "./MapToggle";
import { BrowseMapPanel } from "./BrowseMapPanel";

export const PAGE_SIZE = 12;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://local.bhavano.com";

/** ItemList schema for the current page's result grid — `position` is the listing's rank across
 * the whole result set (not just this page), so paginated pages describe a coherent single list. */
function browseItemListJsonLd(items: ListingCardDto[], offset: number, total: number) {
  return {
    "@type": "ItemList",
    numberOfItems: total,
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: offset + i + 1,
      url: `${SITE_URL}${buildListingPath(item)}`,
      name: item.title,
      ...(item.photos[0] ? { image: item.photos[0] } : {}),
    })),
  };
}

/** Wraps the result `ItemList` in a `CollectionPage` — schema.org's convention for a search-
 * results/browse page, distinct from the `ItemList` alone which just describes the list itself. */
function browseCollectionPageJsonLd(params: { heading: string; url: string; itemList: ReturnType<typeof browseItemListJsonLd> }) {
  return {
    "@type": "CollectionPage",
    name: params.heading,
    url: params.url,
    mainEntity: params.itemList,
  };
}

/** Distinct-window `?page=N` href for this browse page — page 1 always omits `page` entirely so
 * it matches the canonical (no-query) path exactly (see docs/plans/seo-distinct-window-pagination.md). */
function buildPageHref(basePath: string, query: Omit<ListingsQuery, "limit" | "cursor" | "offset">, page: number): string {
  const params = new URLSearchParams();
  if (query.minPrice !== undefined) params.set("minPrice", String(query.minPrice));
  if (query.maxPrice !== undefined) params.set("maxPrice", String(query.maxPrice));
  if (query.furnished) params.set("furnished", query.furnished);
  if (query.postedBy) params.set("postedBy", query.postedBy);
  if (query.areaIds && query.areaIds.length > 0) params.set("areas", query.areaIds.join(","));
  if (query.bedrooms && query.bedrooms.length > 0) params.set("bedrooms", query.bedrooms.join(","));
  if (query.sort) params.set("sort", query.sort);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Shared body for the SEO browse-landing pages — a filtered grid driven by an already-resolved
 * query (see apps/web/src/lib/seoRoute.ts for how a URL's segments become this), distinct from
 * the homepage's own tab-grouped browsing model. */
export async function BrowseListingsView({
  query,
  cityName,
  heading,
  page,
  basePath,
  filterCategory,
  popularCities,
  userName,
  currentSegments,
  areaName,
  pathAreaName,
  cityAreas,
  linkAreas,
  exploreAreas,
  nearby,
  allCities,
  noAreaSelected = false,
  filteredHeading,
}: {
  query: Omit<ListingsQuery, "limit" | "cursor" | "offset">;
  /** Undefined for national browsing (`/buy`, `/furniture`). Without a city there is no area
   * filter to offer and no city-scoped footer links, so both are dropped rather than shown
   * empty. */
  cityName?: string;
  heading: string;
  page: number;
  basePath: string;
  /** Which category's price/furnished quick-picks to show — omitted (city/group-root pages)
   * means no filter bar at all, since there's no single category to size price brackets for. */
  filterCategory?: ListingCategory;
  popularCities: City[];
  userName?: string | null;
  currentSegments: ParsedSegments;
  areaName?: string;
  /** Locality from the URL path (`/{city}/{area}/…`), when present — not the search-bar placeholder. */
  pathAreaName?: string;
  /** Every area in this city, for the multi-select `AreaFilter` — distinct from `areaName`
   * (just a placeholder hint for the search bar). */
  cityAreas: Area[];
  /** The areas to link to from the intro, "Explore nearby" and the footer, most listings first.
   * `cityAreas` stays alphabetical for the area filter. Defaults to `cityAreas`. */
  linkAreas?: Area[];
  /** "Explore nearby" order on an area page: closest first. Defaults to `linkAreas`. */
  exploreAreas?: Area[];
  /** Set only for a plain area page with too few listings of its own. */
  nearby?: NearbyListingsDto | null;
  /** Every city, passed through to the footer's all-cities block — the caller already fetches
   * this for `popularCities`, so reuse it instead of Footer fetching it again. */
  allCities: City[];
  /** The visitor unchecked every area (`?areas=none`). There is nothing to ask the BFF for, so
   * the fetch is skipped entirely and the grid is replaced by a prompt — see
   * lib/areaSelection.ts. */
  noAreaSelected?: boolean;
  /** The heading including the query-param filters — what the visitor is actually looking at
   * ("Rent Unfurnished Apartments in 4 areas of Bengaluru between ₹20k and ₹2L"). `heading` stays
   * the path-only form and remains what the `<title>` and the SEO copy use, so the indexed title
   * does not acquire a permutation per filter combination. */
  filteredHeading?: string;
}) {
  const session = await auth();
  // Phone grid/list choice (phase 6). The page is already per-request (auth reads cookies too).
  const cookieStore = await cookies();
  const listingView = parseListingView(cookieStore.get(LIST_VIEW_COOKIE)?.value);
  const mapCookieOn = parseBrowseMap(cookieStore.get(BROWSE_MAP_COOKIE)?.value);
  // The same reverse mapping the tab row uses, so the filter and the highlighted tab can never
  // disagree about which intent this page is. It is also what makes /bengaluru/pg read as "PG"
  // rather than "Any": that path carries no transaction group, only the category.
  const activeIntent = homeCategoryForSegments(currentSegments);
  const offset = (page - 1) * PAGE_SIZE;
  const [listingsPage, popularSearches] = await Promise.all([
    // Nothing selected means there is nothing to ask for — skipping the call is both correct and
    // one fewer uncached query per such page view.
    noAreaSelected
      ? Promise.resolve({ items: [], total: 0, nextCursor: null })
      : fetchListings({ ...query, offset, limit: PAGE_SIZE }, session?.accessToken),
    resolvePopularSearches(cityName ?? marketCopy().anywhere, query.cityId),
  ]);

  // Page 1 with zero results is a normal "nothing here yet" state — only pages *past* the last
  // real page are a crawl-trap/dead-end worth 404ing (see docs/plans/seo-distinct-window-pagination.md).
  const totalPages = Math.ceil(listingsPage.total / PAGE_SIZE);
  if (page > 1 && page > totalPages) notFound();

  // What the visitor is looking at, as a requirement. The query speaks the tab vocabulary
  // (homeCategory + propertyType), so it goes through the shared mapping rather than reading
  // `category`/`transactionType` directly — those are set only by a few raw SEO filters, and
  // reading them alone stored most captures with no category at all. The label is the heading
  // they actually saw, query-param filters included.
  const requirementLabel = filteredHeading ?? heading;
  // Same rule FilterProvider is given below. With nothing to filter there is no rail, so the grid keeps the full width.
  const filtersEnabled = activeIntent !== "all" || (!!cityName && cityAreas.length > 1);
  // The rail is worth a grid column only when it holds more than the area filter: on the All tab
  // that one filter keeps its button and the grid keeps 4 columns.
  // Desktop split map (docs/plans/desktop-split-map-view.md): offered only when this page has
  // something to put on it. Turned on, it takes the rail's place: the Filters button comes back
  // and the results share the width with the map.
  const mapPoints: BrowseMapPoint[] = listingsPage.items.flatMap((item) =>
    item.mapPoint
      ? [{ id: item.id, ...item.mapPoint, title: item.title, price: [listingHeadlinePrice(item).priceInWords ?? item.price, item.priceQualifier].filter(Boolean).join(" "), href: buildListingPath(item) }]
      : [],
  );
  const mapAvailable = !noAreaSelected && mapPoints.length > 0;
  const mapOn = mapAvailable && mapCookieOn;
  const filterRail = !mapOn && filtersEnabled && activeIntent !== "all";
  const requirementCriteria = { ...requirementCriteriaFromBrowse(query), landingPath: basePath };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <Header
        cityName={cityName}
        popularCities={popularCities}
        allCities={allCities}
        searchQuery=""
        activeCategory={headerTabForSegments(currentSegments)}
        userName={userName}
        accessToken={sessionAccessToken(session)}
        currentSegments={currentSegments}
        areaName={areaName}
        popularSearches={popularSearches}
      />
      <main className="flex-1 w-full max-w-[1280px] 2xl:max-w-[1440px] mx-auto px-4 sm:px-8 pt-8 pb-20">
        {/* The heading has the line to itself. Sharing it with the count squeezed a long one —
          * "2 BHK Apartments in HSR Layout, Bengaluru" — into a narrow column on a phone and
          * wrapped it to three lines beside a number. */}
        <h1 className="font-lora text-[22px] leading-[1.25] sm:text-[26px] sm:leading-normal font-semibold m-0 mb-2 sm:mb-3 text-text">{filteredHeading ?? heading}</h1>
        {page === 1 && cityName && (
          <BrowseSeoIntro
            heading={heading}
            cityName={cityName}
            areaName={pathAreaName}
            segments={currentSegments}
            listingTotal={listingsPage.total}
            cityAreas={linkAreas ?? cityAreas}
            part="intro"
          />
        )}
        {/* Builders sell to buyers: buy pages, and a city's or area's own page. */}
        {(impliedTransactionGroup(currentSegments) === "buy" || (!impliedTransactionGroup(currentSegments) && !currentSegments.category)) && (
          <SponsoredSlot
            citySlug={cityName ? citySlug(cityName) : undefined}
            placement={pathAreaName ? "locality" : "browse"}
            className="mb-4"
          />
        )}
        {/* One Filters button (before Sort) opens the filter panel under it; the dropdowns in the panel only edit a draft, and the panel's one Apply searches
          * (see FilterSection). The All tab shows every category mixed together — transaction, asset type, price, BHK and facets don't mean one consistent thing
          * across a PG, a plot and a sofa in one grid, so none of those are offered there. Area is the exception: a place means the same thing whatever is being
          * listed, and without it a visitor on /{city} had no way to narrow to an area from this tab at all. So inside a city the All tab's panel has the Area filter
          * alone, and with no city there is nothing to filter and no button. */}
        {/* From xl, a sticky filter rail on the left and the results beside it (docs/plans/responsive-layout-space-use.md, phase 5). The
          * rail is FilterPanel itself, placed into column 1 by its own classes; the Filters/count/Sort row and the results go in column 2.
          * Below xl this is a plain block and everything stacks as before: row, panel (under the Filters button), results. */}
        {/* With the map on (xl and up) the results take the left ~55 % and the sticky map the rest. */}
        <div
          className={
            mapOn
              ? "xl:grid xl:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] xl:gap-x-6 xl:items-start"
              : filterRail
                ? "xl:grid xl:grid-cols-[260px_minmax(0,1fr)] xl:gap-x-7 xl:items-start"
                : undefined
          }
        >
        <div className={mapOn ? "xl:col-start-1 xl:row-start-1 min-w-0" : "contents"}>
        <FilterProvider
          rail={filterRail}
          urlMode="path"
          cityName={cityName}
          areas={cityAreas}
          segments={currentSegments}
          pathAreaName={pathAreaName}
          intent={activeIntent}
          category={filterCategory}
          enabled={filtersEnabled}
          // With no area picked the panel is the only way forward, so it starts open.
          defaultOpen={noAreaSelected}
        >
          {/* Filters, the count and Sort share the line directly above the grid: the count reflects whatever the filters have narrowed it to, and sort is the one control that
            * acts on the results rather than defining them. */}
          {!noAreaSelected && (
            // Pinned under the collapsed phone header bar (52px) once scrolled to, so Filters and
            // Sort stay a tap away through a long list (docs/plans/responsive-layout-space-use.md,
            // phase 2). Full-bleed band on phones; plain row from sm. Sticky, not fixed, so it
            // keeps its place in the flow and nothing shifts.
            <div className="xl:col-start-2 xl:row-start-1 flex items-center justify-between gap-3 mb-3 max-sm:sticky max-sm:top-[52px] max-sm:z-30 max-sm:-mx-4 max-sm:px-4 max-sm:py-2 max-sm:bg-bg/95 max-sm:backdrop-blur-sm">
              {/* Filters and the count on the left, Sort alone on the right: the panel opens under the Filters button, and filtering (which listings) is a different job from sorting (what order). */}
              <div className="flex items-center gap-3">
                <FiltersButton />
                <span className="text-[13px] text-muted whitespace-nowrap">
                  {listingsPage.total} {listingsPage.total === 1 ? "listing" : "listings"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ListViewToggle initialView={listingView} />
                {mapAvailable && <MapToggle initialOn={mapOn} />}
                <SortDropdown activeSort={query.sort} />
              </div>
            </div>
          )}
          <FilterPanel>
            {activeIntent === "all" ? (
              <AreaFilter />
            ) : (
              <>
                  {/* Area first, but only inside a city — it is the question everything else is asked
                    * *within*, and the one filter a visitor almost always sets before any other.
                    *
                    * City is deliberately *not* here. It is a top-level choice, not a filter: it picks
                    * which site you are on (and which page ranks), so it lives in the header at every
                    * depth via `LocationPicker`. On a national page (`/`, `/buy`) there are no areas to
                    * pick, so this row simply starts at the transaction filter rather than repeating the
                    * header's city control a second time in a second style. */}
                  {cityName && <AreaFilter />}
                  {/* Then the asset, at every depth a real tab resolves to (group-root pages included,
                    * e.g. /buy or /bengaluru/buy with no asset chosen yet). No transaction-type pill
                    * here — the tab row above (CategoryTabs) already *is* that choice (All/Buy/Rent &
                    * Lease/PG/Furniture/Interiors), and this dropdown offered the identical options
                    * with identical navigation, just in a second style. Everything after this filter
                    * is asset-dependent: BrowseFilterBar's price brackets are sized from
                    * PRICE_BOUNDS[category] and BhkFilter only means anything where the config says the
                    * asset has bedrooms, so those appear once an asset is chosen rather than guessing a
                    * scale that would be wrong for a ₹4,000 sofa and a ₹90L flat at once. See
                    * docs/plans/contextual-search-filters.md. */}
                  <AssetTypeFilter />
                  {/* Config-driven, not `house || apartment`: CATEGORY_FIELD_CONFIG says villa has
                    * bedrooms too, so the BHK filter was simply missing there. See lib/assetFilters.ts. */}
                  {/* `cityName` is no longer required: without one BhkFilter builds the national path
                    * (/buy/apartment/2bhk), so /buy/apartment is no longer the one apartment page in the
                    * site with no BHK filter. */}
                  {/* Decides for itself from the asset in the draft, so it shows right after a Type is picked. */}
                  <BhkFilter />
                  <BrowseFilterBar
                    activeMinPrice={query.minPrice}
                    activeMaxPrice={query.maxPrice}
                    activeFurnished={query.furnished}
                    activeAmenities={query.amenities}
                  activeSharingType={query.sharingType}
                    activeCondition={query.condition}
                    activeServiceType={query.serviceType}
                    activeFacts={query.facts}
                  />
                  {(activeIntent === "buy" || activeIntent === "rentLease") && (
                    <OwnersOnlyToggle active={query.postedBy === "owner"} />
                  )}
                  {/* Renders nothing until city + a full price range are set (same mandatory fields as
                    * the standalone /saved-searches form) — see
                    * docs/plans/saved-search-multi-area-and-mandatory-fields.md. Placed last so it
                    * only appears once the filters ahead of it have actually narrowed the search. */}
                  <SaveSearchButton
                    criteria={{
                      cityId: query.cityId,
                      areaIds: query.areaIds,
                      category: query.category,
                      transactionType: query.transactionType,
                      minPrice: query.minPrice,
                      maxPrice: query.maxPrice,
                      bedroomOptions: query.bedrooms,
                    }}
                  />
              </>
            )}
          </FilterPanel>
        </FilterProvider>
        <div className="xl:col-start-2 xl:row-start-2 min-w-0">
        {/* What was searched for and how many results it gave — the only record of either, since
            PageView keeps just the path. Skipped when nothing is selected: that is not a search. */}
        {!noAreaSelected && (
          <SearchTracker
            criteria={{
              path: basePath,
              q: query.q,
              cityId: query.cityId,
              areaIds: query.areaIds ?? (query.areaId ? [query.areaId] : undefined),
              category: query.category,
              transactionType: query.transactionType,
              minPrice: query.minPrice,
              maxPrice: query.maxPrice,
              bedrooms: query.bedrooms,
              furnished: query.furnished,
              sort: query.sort,
              resultCount: listingsPage.total,
            }}
          />
        )}
        {noAreaSelected ? (
          // Deliberately not the requirement capture: that one says "we have nothing here", and
          // this says "you haven't told us where yet". Offering to go and find something before
          // the visitor has named an area would be nonsense.
          <PickAnAreaNotice />
        ) : (
          <>
            {listingsPage.items.length > 0 && (
              <JsonLd
                data={browseCollectionPageJsonLd({
                  heading,
                  url: `${SITE_URL}${page > 1 ? `${basePath}?page=${page}` : basePath}`,
                  itemList: browseItemListJsonLd(listingsPage.items, offset, listingsPage.total),
                })}
              />
            )}
            <ListingGrid
              items={listingsPage.items}
              requirement={{ label: requirementLabel, criteria: requirementCriteria, cityName }}
              besideRail={filterRail}
              besideMap={mapOn}
              view={listingView}
            />
          </>
        )}
        {!noAreaSelected && (
          <Pagination currentPage={page} totalPages={Math.max(totalPages, 1)} buildHref={(p) => buildPageHref(basePath, query, p)} />
        )}
        {/* Someone who looked at results and left unsatisfied is unmet demand too, and until now
          * nothing captured them — only the zero-result case did. Quiet and below the grid on
          * purpose: it must not compete with the listings someone came to read. */}
        {listingsPage.items.length > 0 && (
          <div className="mt-6 text-center">
            <RequirementPrompt variant="inline" label={requirementLabel} criteria={requirementCriteria} cityName={cityName} />
          </div>
        )}
        </div>
        </div>
        {mapOn && <BrowseMapPanel points={mapPoints} shownCount={mapPoints.length} pageCount={listingsPage.items.length} />}
        </div>
        {page === 1 && !noAreaSelected && nearby && pathAreaName && <NearbyListings nearby={nearby} areaName={pathAreaName} />}
        {page === 1 && cityName && (
          <CityOverview cityName={cityName} cityId={cityAreas[0]?.cityId} segments={currentSegments} />
        )}
        {page === 1 && cityName && (
          <AreaPrices
            cityName={cityName}
            areaId={cityAreas.find((a) => a.name === pathAreaName)?.id}
            areaName={pathAreaName}
            segments={currentSegments}
          />
        )}
        {page === 1 && cityName && (
          <AreaOverview
            cityName={cityName}
            areaId={cityAreas.find((a) => a.name === pathAreaName)?.id}
            areaName={pathAreaName}
            segments={currentSegments}
          />
        )}
        {/* "Explore nearby" lives here, at the bottom, rather than above the results: a dozen
          * links that send people away had been sitting between the heading and the listings
          * someone came to read. Still server-rendered in the same document, so crawlers see the
          * same links — just after the content instead of ahead of it. */}
        {page === 1 && cityName && (
          <BrowseSeoIntro
            heading={heading}
            cityName={cityName}
            areaName={pathAreaName}
            segments={currentSegments}
            listingTotal={listingsPage.total}
            cityAreas={exploreAreas ?? linkAreas ?? cityAreas}
            part="links"
          />
        )}
      </main>
      <Footer currentCityName={cityName} cityAreas={linkAreas ?? cityAreas} allCities={allCities} />
    </div>
  );
}
