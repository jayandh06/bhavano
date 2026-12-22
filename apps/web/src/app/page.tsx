import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { ListingCategory } from "@bhavano/types";
import { auth } from "@/auth";
import { MARKETS } from "@bhavano/types/market";
import { postingFeeLabel, postingFeeRange } from "@bhavano/types/platformFeePricing";
import {
  BffAuthError,
  fetchAreaListingCounts,
  fetchAreas,
  fetchCities,
  fetchListings,
  fetchPlanPricing,
  fetchPublishedAreaOverviewLinks,
} from "@/lib/bff";
import { rankAreasForLinks } from "@/lib/areaRanking";
import { AD_LANDING_INTENTS, resolveAdLandingIntent } from "@/lib/adLandingCard";
import { AdLandingCard, LISTINGS_ANCHOR_ID } from "@/components/home/AdLandingCard";
import { DiwaliBanner } from "@/components/home/DiwaliBanner";
import { showDiwali } from "@/lib/festive";
import { marketCopy } from "@/lib/marketCopy";
import { homeIntents } from "@/lib/homeIntent";
import { sessionAccessToken, sessionHeaderName } from "@/lib/session";
import { Header } from "@/components/home/Header";
import { segmentsForHomeCategory } from "@/lib/seoRoute";
import { Icon } from "@/components/home/Icon";
import { AreaFilter } from "@/components/home/AreaFilter";
import { FilterPanel, FilterProvider, FiltersButton } from "@/components/home/FilterSection";
import { AssetTypeFilter } from "@/components/home/TypeFilters";
import { BhkFilter } from "@/components/home/BhkFilter";
import { OwnersOnlyToggle } from "@/components/home/OwnersOnlyToggle";
import { ListingGrid } from "@/components/home/ListingGrid";
import { ListViewToggle } from "@/components/home/ListViewToggle";
import { LIST_VIEW_COOKIE, parseListingView } from "@/lib/listView";
import { cookies } from "next/headers";
import { FeaturedRail } from "@/components/home/FeaturedRail";
import { SponsoredSlot } from "@/components/home/SponsoredCard";
import { HomeHero } from "@/components/home/HomeHero";
import { SearchBar } from "@/components/home/SearchBar";
import { Pagination } from "@/components/home/Pagination";
import { Footer } from "@/components/home/Footer";
import { HomeSeoSections } from "@/components/home/HomeSeoSections";
import { resolvePopularSearches } from "@/lib/popularSearches";
import { parseAreaSelection } from "@/lib/areaSelection";
import { PickAnAreaNotice } from "@/components/home/PickAnAreaNotice";
import { SearchTracker } from "@/components/home/SearchTracker";
import { HOME_TABS, type HomeTabValue } from "@/lib/homeCategories";
import { isListingCategory, isTransactionType } from "@/lib/browseRoute";
import {
  buildHeading,
  CONDITION_VALUES,
  FURNISHING_VALUES,
  parseEnum,
  parseIntList,
  parsePage,
  POSTED_BY_VALUES,
  PROPERTY_TYPE_VALUES,
  SERVICE_TYPE_VALUES,
  SHARING_TYPE_VALUES,
} from "@/lib/seoRoute";
import { citySlug as toCitySlug } from "@bhavano/types/citySlug";
import { parseSearchFacts } from "@bhavano/types/searchFacts";
import { buildMarket } from "@/lib/marketRobots";

const PAGE_SIZE = 12;
/** The Featured rail's own item count, and how many of the main grid's boosted matches the BFF
 * should skip past when computing its own (much smaller) guaranteed-featured slots — see
 * `featuredRailLimit` below and docs/plans/homepage-category-mix-and-boost-page-cap.md's Part 2,
 * 2026-10-02 update. One constant, not two separately-hardcoded `10`s, so the rail's own fetch and
 * the grid's reserve can never silently drift apart. */
const FEATURED_RAIL_LIMIT = 10;

function parseCategory(value: string | string[] | undefined): Exclude<HomeTabValue, "commercial"> {
  const v = Array.isArray(value) ? value[0] : value;
  // The Commercial tab (US) has pages of its own and is not a filter of this one.
  if (v === "commercial") return "all";
  // "all" is the default now: "/" is every city and every category. A visitor arriving with no
  // filters should see the whole marketplace rather than one arbitrary slice of it.
  return HOME_TABS.some((t) => t.value === v) ? (v as Exclude<HomeTabValue, "commercial">) : "all";
}

// The homepage's own tab/query-string filtering is a UX convenience, not meant to rank
// separately per combination the way the dedicated /{city}/... pages are — every variant
// canonicalizes back to the plain root.
export const metadata: Metadata = { alternates: { canonical: "/" } };

// Market wording for the home page (India's strings unchanged): lib/marketCopy.ts.
const COPY = marketCopy();

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const category = parseCategory(sp.category);
  const propertyType = parseEnum(sp.propertyType, PROPERTY_TYPE_VALUES);
  const q = typeof sp.q === "string" ? sp.q : "";
  const cityParam = typeof sp.city === "string" ? sp.city : undefined;
  const page = parsePage(sp.page);

  // A list, not a single value: the BHK filter is a multi-select ("2 BHK or 3 BHK"), and a
  // single-value `?bedrooms=3` from a mega-menu link parses as a one-element list unchanged.
  const bedrooms = parseIntList(sp.bedrooms);
  /** The one selected bucket, for the heading's "2 BHK Apartments" subject — meaningless once
   * several are chosen, where the heading names the asset alone. */
  const singleBedroom = bedrooms?.length === 1 ? bedrooms[0] : undefined;
  const furnished = parseEnum(sp.furnished, FURNISHING_VALUES);
  const postedBy = parseEnum(sp.postedBy, POSTED_BY_VALUES);
  const sharingType = parseEnum(sp.sharingType, SHARING_TYPE_VALUES);
  const condition = parseEnum(sp.condition, CONDITION_VALUES);
  const serviceType = parseEnum(sp.serviceType, SERVICE_TYPE_VALUES);
  const facts = parseSearchFacts((key) => sp[key], buildMarket().id);

  // Raw bypass (currently only Furniture's mega-menu links use this, to split Buy vs Rent —
  // the tab-grouped `category`/`propertyType` filter above doesn't distinguish transaction
  // type for the furniture/interiors/pg tabs).
  const listingCategory = typeof sp.listingCategory === "string" && isListingCategory(sp.listingCategory) ? sp.listingCategory : undefined;
  const transactionType = typeof sp.transactionType === "string" && isTransactionType(sp.transactionType) ? sp.transactionType : undefined;

  // AreaFilter's multi-select, homepage mode — always a comma-separated list of area ids.
  // `noAreaSelected` is the visitor having unchecked every area — a real state, not "all", and
  // not a search worth running. See lib/areaSelection.ts.
  const { areaIds, noneSelected: noAreaSelected } = parseAreaSelection(sp.areas);

  // Fetched with `all=true` (not just the popular subset) so a tier-2 "more cities" selection
  // still resolves here instead of silently falling back to the default city.
  const [session, allCities] = await Promise.all([auth(), fetchCities(undefined, true)]);
  // Phone grid/list choice (docs/plans/responsive-layout-space-use.md, phase 6).
  const listingView = parseListingView((await cookies()).get(LIST_VIEW_COOKIE)?.value);
  const popularCities = allCities.filter((c) => c.isPopular);
  // Slug first — that is what the picker emits and what every other `?city=` in the app uses
  // (/post?city=bengaluru and friends). The id lookup stays as a fallback so links shared or
  // bookmarked while this emitted a cuid keep resolving.
  //
  // No fallback to a remembered or IP-guessed city: "/" is the all-cities view, and only an
  // explicit `?city=` narrows it. A visitor who wants their own city picks it, which puts them
  // on /{city} — a real, linkable address rather than an invisible default.
  const resolvedCity =
    allCities.find((c) => toCitySlug(c.name) === cityParam) ?? allCities.find((c) => c.id === cityParam);

  const offset = (page - 1) * PAGE_SIZE;
  const listingsQuery = {
    homeCategory: category === "all" ? undefined : category,
    propertyType,
    category: listingCategory,
    transactionType,
    cityId: resolvedCity?.id,
    areaIds,
    q: q || undefined,
    bedrooms,
    furnished,
    postedBy,
    sharingType,
    condition,
    serviceType,
    facts,
    offset,
    limit: PAGE_SIZE,
    // Asks the BFF to compute the homepage's own Featured rail in this same request (returned as
    // `featuredRail`) and reserve the main grid's own smaller per-page cap past it, so the two
    // never guarantee the same boosted listing a slot twice — see
    // docs/plans/homepage-category-mix-and-boost-page-cap.md's Part 2, 2026-10-02 update. Never
    // relevant for a text search, where the rail is never shown (a rail of promoted listings above
    // someone's own search results reads as noise, backwards from what search is for) — not
    // conditioned on the current page number, since the reserve has to stay consistent across a
    // page-1 request and a later page-2 request for the same browsing session, not just apply on
    // whichever page happens to actually render the rail component.
    featuredRailSize: q ? undefined : FEATURED_RAIL_LIMIT,
  };
  // Nothing selected means there is nothing to ask for — skipping the call is both correct and
  // one fewer uncached query per such page view. See lib/areaSelection.ts.
  //
  // The homepage shows listings to every visitor, logged in or not — accessToken here is only
  // ever an enhancement (e.g. isFavourited/contactRevealed on each card), never a requirement to
  // see the page at all, unlike favourites/messages/profile/my-listings (see
  // docs/plans/fix-stale-session-crash-on-authed-pages.md, which fixed those but missed this
  // call). A stale session (its embedded BFF token expired, or invalidated by a secret rotation)
  // must not crash the single highest-traffic route on the site — retrying once with no token
  // shows the same real listings a logged-out visitor would see, instead of an error page or a
  // login prompt that makes no sense here.
  //
  // One request now covers both the grid and the Featured rail (`listingsPage.featuredRail`) —
  // see docs/plans/homepage-category-mix-and-boost-page-cap.md's Part 2, 2026-10-02 update. Used
  // to be two independent `fetchListings` calls (the rail as its own separate, un-coordinated
  // request), which is how the rail and the grid ended up guaranteeing the same boosted listings a
  // slot twice while leaving the grid otherwise 100% boosted.
  const listingsPromise = noAreaSelected
    ? Promise.resolve({ items: [], total: 0, nextCursor: null, featuredRail: undefined })
    : fetchListings(listingsQuery, session?.accessToken).catch((error) => {
        if (error instanceof BffAuthError) return fetchListings(listingsQuery, undefined);
        throw error;
      });

  // The unfiltered homepage: every city, every category, first page, nothing searched or narrowed.
  // Only this view gets the descriptive H1 and the explanatory sections below the grid; a filtered
  // view keeps its own heading, which describes exactly what it shows.
  const isPlainRoot =
    page === 1 &&
    category === "all" &&
    !q &&
    !resolvedCity &&
    !propertyType &&
    !listingCategory &&
    !transactionType &&
    !furnished &&
    !postedBy &&
    !sharingType &&
    !condition &&
    !serviceType &&
    Object.keys(facts).length === 0 &&
    !(bedrooms && bedrooms.length > 0) &&
    !(areaIds && areaIds.length > 0) &&
    !noAreaSelected;

  // Only the landing request carries the ad params, so the card goes away on the next navigation
  // and a crawler (which never arrives with them) is always served the ordinary page.
  // Both markets show it, each with its own wording and ad group ids.
  const marketId = COPY.indiaContent ? "in" : "us";
  const adLanding = resolveAdLandingIntent(sp, marketId);

  // Everything else the page needs depends only on the city, not on the listings, so it is fetched
  // at the same time as them instead of one request after another (TTFB was ~0.9 s in field data;
  // see docs/plans/homepage-modernization.md, Phase 1).
  const [listingsPage, [cityAreas, areaCounts], popularSearches, postingFeeText, popularAreas] = await Promise.all([
    listingsPromise,
    // Full area list for both the search bar's placeholder hint and the AreaFilter multi-select.
    resolvedCity
      ? Promise.all([fetchAreas(resolvedCity.id, undefined, true), fetchAreaListingCounts(resolvedCity.id)])
      : Promise.resolve<[Awaited<ReturnType<typeof fetchAreas>>, Record<string, number>]>([[], {}]),
    resolvePopularSearches(resolvedCity?.name ?? COPY.anywhere, resolvedCity?.id),
    // A card with no category (generic, "House/Apartment") is judged on the property tier, which
    // is what nearly every one of those clicks posts. Pricing unavailable → say nothing. India's card says only "free", never a fee.
    adLanding
      ? fetchPlanPricing().then(
          ({ platformFee }) => {
            const range = postingFeeRange([AD_LANDING_INTENTS[adLanding.intent].category ?? "house"], platformFee);
            return marketId === "in" && range?.max !== 0 ? null : postingFeeLabel(range, MARKETS[marketId].currencySymbol);
          },
          () => null,
        )
      : Promise.resolve(null),
    // Only the plain homepage shows the block, so only it pays for the lookup.
    isPlainRoot ? fetchPublishedAreaOverviewLinks(12) : Promise.resolve([]),
  ]);

  // Page 1 with zero results is a normal "nothing here yet" state — only pages *past* the last
  // real page are a crawl-trap/dead-end worth 404ing (see docs/plans/seo-distinct-window-pagination.md).
  const totalPages = Math.ceil(listingsPage.total / PAGE_SIZE);
  if (page > 1 && page > totalPages) notFound();

  // Only ever rendered on page 1 — the BFF computes `featuredRail` on every page of the mixed
  // window (so its own reservation logic stays consistent across a page-1 then page-2 request),
  // but a dedicated rail only makes sense as the very first thing a visitor sees.
  const featuredRailItems = page === 1 ? (listingsPage.featuredRail ?? []) : [];
  // Below this many, a dedicated horizontal rail reads as sparse rather than a showcase — fold
  // those few into the top of the main grid instead. No dedup needed here: the BFF computes the
  // rail and the grid from the same shared boosted-listings fetch, reserving the grid's own cap
  // past whatever became the rail, so they're disjoint by construction rather than by a
  // best-effort filter after the fact.
  const showFeaturedRail = featuredRailItems.length >= 4;
  const gridItems = showFeaturedRail ? listingsPage.items : [...featuredRailItems, ...listingsPage.items].slice(0, PAGE_SIZE);

  const activeTab = HOME_TABS.find((t) => t.value === category) ?? HOME_TABS[0];
  /** The asset the homepage is currently narrowed to, from either spelling — the raw
   * `?listingCategory=` bypass or the tab row's own `?propertyType=`. */
  const homeAsset: ListingCategory | undefined = listingCategory ?? (propertyType as ListingCategory | undefined);
  const cityName = resolvedCity?.name;
  const linkAreas = rankAreasForLinks(cityAreas, areaCounts);

  const heading = buildHeading({
    // Buy/Rent leads, matching how people phrase it. Taken from the active tab via the same
    // mapping the filters use, so the heading and the filter pills always agree.
    transactionGroup: segmentsForHomeCategory(activeTab.value).transactionGroup,
    // The "All" tab's own label is just "All", which reads as a fragment — "All in India". With a
    // verb present the tab label would double up ("Buy Buy"), so the generic noun stands in.
    fallbackLabel:
      activeTab.value === "all"
        ? "All Listings"
        : segmentsForHomeCategory(activeTab.value).transactionGroup && !listingCategory && !propertyType
          ? "Properties"
          : activeTab.label,
    // "India" when no city is selected, so the H1 reads "Rent & Lease in India" rather than
    // dropping the location and leaving a bare category.
    cityName: cityName ?? COPY.anywhere,
    propertyType,
    bedrooms: singleBedroom,
    listingCategory,
    transactionType,
    sharingType,
    condition,
    serviceType,
    // The homepage's own filters, so its H1 describes the view too. It has no price filter.
    furnished,
    areaCount: areaIds && areaIds.length > 1 ? areaIds.length : undefined,
  });

  const displayHeading = isPlainRoot ? COPY.homeHeading : heading;

  function buildPageHref(nextPage: number): string {
    const params = new URLSearchParams();
    params.set("category", category);
    if (propertyType) params.set("propertyType", propertyType);
    if (q) params.set("q", q);
    if (resolvedCity) params.set("city", toCitySlug(resolvedCity.name));
    if (bedrooms && bedrooms.length > 0) params.set("bedrooms", bedrooms.join(","));
    if (furnished) params.set("furnished", furnished);
    if (postedBy) params.set("postedBy", postedBy);
    if (sharingType) params.set("sharingType", sharingType);
    if (condition) params.set("condition", condition);
    if (serviceType) params.set("serviceType", serviceType);
    for (const [key, value] of Object.entries(facts)) params.set(key, value);
    if (listingCategory) params.set("listingCategory", listingCategory);
    if (transactionType) params.set("transactionType", transactionType);
    if (areaIds && areaIds.length > 0) params.set("areas", areaIds.join(","));
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    return qs ? `/?${qs}` : "/";
  }

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <Header
        cityName={cityName}
        popularCities={popularCities}
        allCities={allCities}
        searchQuery={q}
        activeCategory={category}
        userName={sessionHeaderName(session)}
        accessToken={sessionAccessToken(session)}
        areaName={cityAreas[0]?.name}
        popularSearches={popularSearches}
      />
      {/* On a phone the plain homepage's hero band runs edge to edge straight under the header, so it starts at the top. */}
      <main className={`flex-1 w-full max-w-[1280px] 2xl:max-w-[1440px] mx-auto px-4 sm:px-8 ${isPlainRoot ? "pt-0 sm:pt-6" : "pt-8"} pb-20`}>
        {isPlainRoot ? (
          <HomeHero
            heading={displayHeading}
            intro={COPY.homeIntro}
            introShort={COPY.homeIntroShort}
            // Ad visitors get their own card right below; a search field or city row above it would
            // push the card and the rail down for people who already said what they want. Crawlers
            // never carry the ad params, so they always get the full hero.
            intents={adLanding ? [] : homeIntents(marketId)}
            cities={adLanding ? [] : popularCities}
            search={
              adLanding ? null : (
                <SearchBar
                  initialQuery={q}
                  cityName={cityName}
                  areaName={cityAreas[0]?.name}
                  cityNames={allCities.map((c) => c.name)}
                  popularSearches={popularSearches}
                />
              )
            }
          />
        ) : (
          <>
        <h1 className="font-lora text-[22px] leading-[1.25] sm:text-[26px] sm:leading-normal font-semibold m-0 mb-1.5 text-text">{displayHeading}</h1>
        {/* Two versions, not one shrunk down. The full paragraph does two jobs — says what
          * Bhavano is, and explains the login model — and neither survives being forced onto one
          * line on a phone: category breadth is already visible in the tabs right below, so
          * restating it is the more droppable half, and the login explanation is no longer load
          * bearing either, now that the login prompt itself only ever appears at the moment it's
          * needed (see the "Ads shown without login" removal) rather than needing to be
          * pre-announced. What's left for mobile is the one line that actually earns its place:
          * the reason to use this over a broker. `truncate` is the real guarantee of a single
          * line — it clips gracefully on the narrowest phones instead of wrapping if the exact
          * copy ever runs long. */}
        <p className="hidden sm:block text-[14px] text-text-soft mb-5">
          {COPY.homeIntro}
        </p>
        <p className="sm:hidden truncate text-[13px] text-text-soft mb-5">
          {COPY.homeIntroShort}
        </p>
          </>
        )}
        {COPY.indiaContent && showDiwali(new Date(), sp.festive) && <DiwaliBanner />}
        {adLanding && (
          <AdLandingCard
            intent={adLanding.intent}
            preview={adLanding.preview}
            postingFeeText={postingFeeText}
            marketId={marketId}
            city={typeof sp.city === "string" ? sp.city : undefined}
          />
        )}
        {showFeaturedRail && <FeaturedRail items={featuredRailItems} />}
        {/* Pan India sponsors only. Not for someone who came from one of our ads to post their own. */}
        {!adLanding && <SponsoredSlot placement="home" className="mb-6" />}
        {/* One Filters button opens the filter panel under it; the dropdowns in the panel only edit a draft, and the panel's one Apply searches (see FilterSection).
          * The All tab mixes every category together, so the category filters don't mean one consistent thing across a PG, a plot and a sofa in the same grid —
          * same reasoning as BrowseListingsView. Area is the exception, and is offered on its own once a city is chosen. */}
        <FilterProvider
          urlMode="query"
          cityName={resolvedCity?.name}
          areas={cityAreas}
          intent={activeTab.value}
          category={homeAsset}
          enabled={activeTab.value !== "all" || (!!resolvedCity && cityAreas.length > 1)}
          defaultOpen={noAreaSelected}
        >
          <div className="mb-3 flex items-center justify-between">
            <FiltersButton />
            {!noAreaSelected && <ListViewToggle initialView={listingView} />}
          </div>
          <FilterPanel>
            {/* Area first when a city is chosen, same reasoning as the browse pages. City itself stays a top-level choice in the header, not a filter. */}
            {resolvedCity && <AreaFilter />}
            {activeTab.value !== "all" && (
              <>
                {/* No transaction-type pill here — the tab row above it (CategoryTabs) already *is* that choice. */}
                <AssetTypeFilter />
                {/* 1 BHK … 5+ BHK, once the chosen asset actually has bedrooms per CATEGORY_FIELD_CONFIG. The homepage has no browse path, so it writes `?bedrooms=`. */}
                <BhkFilter />
                {(activeTab.value === "buy" || activeTab.value === "rentLease") && <OwnersOnlyToggle active={postedBy === "owner"} />}
              </>
            )}
          </FilterPanel>
        </FilterProvider>
        {/* The homepage expresses every filter as a query param, so without this its searches
            were entirely invisible — a whole session logged one row reading `path: "/"`. */}
        {!noAreaSelected && (
          <SearchTracker
            criteria={{
              path: "/",
              q: q || undefined,
              cityId: resolvedCity?.id,
              areaIds,
              category: listingCategory,
              transactionType,
              // No price filter on the homepage — it lives on the browse pages' filter bar.
              bedrooms,
              furnished,
              resultCount: listingsPage.total,
            }}
          />
        )}
        {/* Below the sticky header when scrolled to from AdLandingCard's "Browse listings". */}
        <div id={LISTINGS_ANCHOR_ID} className="scroll-mt-40" />
        {noAreaSelected ? (
          <PickAnAreaNotice />
        ) : (
        <ListingGrid
          items={gridItems}
          view={listingView}
          requirement={{
            label: heading,
            criteria: {
              // The homepage's tabs are intent groupings (homeCategory/propertyType) rather than
              // a single category, so only the concrete ones are carried — an admin reading the
              // row still has `searchLabel` and the landing path for the rest.
              category: listingCategory,
              transactionType,
              cityId: resolvedCity?.id,
              bedrooms: singleBedroom,
              landingPath: "/",
            },
          }}
        />
        )}
        {!noAreaSelected && (
          <Pagination currentPage={page} totalPages={Math.max(totalPages, 1)} buildHref={buildPageHref} />
        )}
        {isPlainRoot && <HomeSeoSections popularCities={popularCities} popularAreas={popularAreas} />}
      </main>
      <Footer currentCityName={resolvedCity?.name} cityAreas={linkAreas} allCities={allCities} />
    </div>
  );
}
