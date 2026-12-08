import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import type { City, PopularSearchDto } from "@bhavano/types";
import { postHref } from "@/lib/postHref";
import type { ParsedSegments } from "@/lib/seoRoute";
import { LocationPicker } from "./LocationPicker";
import { SearchBar } from "./SearchBar";
import { ThemeToggle } from "./ThemeToggle";
import { HeaderAuthButtons } from "./HeaderAuthButtons";
import { HOME_TABS, type HomeTabValue } from "@/lib/homeCategories";
import { CategoryTabs } from "./CategoryTabs";
import { HeaderCompactOnScroll } from "./HeaderCompactOnScroll";
import { MobileHeaderCollapse } from "./MobileHeaderCollapse";
import { MobileInlineSearch } from "./MobileInlineSearch";
import { MessagesNavItem, UnreadCountProvider } from "./MessagesNavItem";
import { HeaderDrawer } from "./HeaderDrawer";
import { Icon } from "./Icon";
import { MarketFlag } from "./MarketFlag";
import { marketCopy } from "@/lib/marketCopy";
import { withBasePath } from "@/lib/basePath";
import { citySlug as toCitySlug } from "@bhavano/types/citySlug";
import { SERVER_MARKET } from "@/lib/serverMarket";

// next/image needs a local path to carry the build's base path (it is not added for you): "/us/logo.png" in the US build, "/logo.png" for India.
const LOGO_SRC = withBasePath("/logo.png");

// Market wording (India's strings unchanged): lib/marketCopy.ts.
const COPY = marketCopy();

export function Header({
  cityName,
  popularCities,
  allCities,
  searchQuery,
  activeCategory,
  userName,
  accessToken,
  currentSegments,
  areaName,
  popularSearches,
}: {
  /** Undefined means "All cities" — the national routes (`/`, `/buy`). */
  cityName?: string;
  /** Curated subset shown in the city switcher (`LocationPicker`) — deliberately short, not
   * meant for recognizing a city typed into the search box (see `allCities`). */
  popularCities: City[];
  /** Complete city list, passed straight through to `SearchBar` for query-text city recognition
   * — must include every city, not just the curated `popularCities` subset, or a real but
   * non-"popular" city (most of India's smaller towns) can never be matched. */
  allCities: City[];
  searchQuery: string;
  activeCategory: HomeTabValue;
  userName?: string | null;
  /** BFF access token from the session — forwarded to the header's Messages count badge for its
   * unread fetch + socket subscription. Undefined when logged out. */
  accessToken?: string;
  /** Passed through to `LocationPicker` — see its own prop doc. Omitted on the homepage, which
   * has no path segments to preserve across a city switch. */
  currentSegments?: ParsedSegments;
  /** A representative area name for the current city, used only to make the search bar's
   * placeholder feel dynamic (e.g. "2BHK in Koramangala, Bengaluru…"). */
  areaName?: string;
  /** Passed straight through to `SearchBar`'s "Popular searches" section — see its own prop doc. */
  popularSearches?: PopularSearchDto[];
}) {
  // Built once, used in three slots (desktop's always-on bar, the mobile inline toggle, and the
  // collapsed bar's "extended header" panel) — the same element mounts as an independent instance
  // wherever it actually renders, so search behaves identically everywhere without three copies
  // of this prop list.
  // Names only — see SearchBar's `cityNames`.
  const cityNames = allCities.map((c) => c.name);

  // The category strip below streams in after the rest of the page (it sits in a <Suspense>), and with an
  // empty fallback its 1px slot grew to ~45px a moment later, pushing the whole page down — the main layout
  // shift on mobile. The fallback reserves exactly that height instead. Heights are the measured ones:
  // the tab row is 44.7px at every width; PG/Furniture/Interiors add a 36.6px chip row on phones only
  // (see CategoryTabs). Keep these in step with CategoryTabs if its padding or the chip row changes.
  const activeTabData = HOME_TABS.find((t) => t.value === activeCategory);
  const hasPhoneChipRow =
    !!activeTabData && activeTabData.column1.length > 0 && activeCategory !== "buy" && activeCategory !== "rentLease";
  const categoryTabsFallback = (
    <div aria-hidden className={`min-h-[44.7px] ${hasPhoneChipRow ? "max-sm:min-h-[81.3px]" : ""}`} />
  );
  const searchBarElement = (
    <Suspense>
      <SearchBar initialQuery={searchQuery} cityName={cityName} areaName={areaName} cityNames={cityNames} popularSearches={popularSearches} />
    </Suspense>
  );

  const cityQuery = cityName ? `?city=${toCitySlug(cityName)}` : "";

  return (
    // Around the whole header so the phone row's Messages badge and HeaderAuthButtons share one
    // unread count and one socket subscription.
    <UnreadCountProvider accessToken={accessToken}>
    <MobileHeaderCollapse
      searchBar={searchBarElement}
      // Phones only (< sm): the whole header in one 56px row instead of the utility bar plus two
      // rows (docs/plans/responsive-layout-space-use.md, phase 2). The menu button that opens the
      // drawer is added by MobileHeaderCollapse. Login, theme and the utility links are in that
      // drawer; the rows below still render (hidden) on phones, so every link stays in the HTML.
      phoneRow={
        <>
          <Link href="/" aria-label="Bhavano — home" className="relative flex shrink-0">
            <Image src={LOGO_SRC} alt="Bhavano" width={32} height={32} className="rounded-lg w-8 h-8" />
            <span className="absolute -bottom-1 -right-1.5 flex origin-bottom-right scale-75">
              <MarketFlag />
            </span>
          </Link>
          {/* Measured size of the compact chip, so nothing beside it moves when it streams in. */}
          <Suspense fallback={<div aria-hidden className="min-w-0 w-[104px] h-10" />}>
            <LocationPicker compact currentCityName={cityName} popularCities={popularCities} currentSegments={currentSegments} />
          </Suspense>
          <span className="flex-1" />
          <MobileInlineSearch>{searchBarElement}</MobileInlineSearch>
          {userName && (
            <MessagesNavItem href={`/messages${cityQuery}`} showLabel={false} className="shrink-0 text-text text-[19px] inline-flex items-center" />
          )}
          <Link
            href={postHref(cityName, "header_mobile")}
            className="shrink-0 inline-flex items-center gap-1 bg-green text-on-green rounded-lg px-2.5 h-10 text-[13px] font-bold whitespace-nowrap shadow-[0_1px_4px_rgba(0,0,0,0.18)]"
          >
            <Icon name="postAd" /> Post ad
          </Link>
        </>
      }
      collapsedBar={
        <>
          <Link href="/" aria-label="Bhavano — home" className="flex items-center shrink-0">
            {/* Unlike the desktop lockup below, there's no visible "Bhavano" text next to this
              * icon-only mobile/collapsed logo — alt="" (correct there, since adjacent text
              * already names it) would leave this link with no accessible name for an image-alt
              * crawl to find, despite the link's own aria-label already covering real screen
              * readers. */}
            <Image src={LOGO_SRC} alt="Bhavano" width={30} height={30} className="rounded-lg w-[30px] h-[30px]" />
          </Link>
          <MarketFlag className="ml-2" />
          <span className="flex-1" />
          <Link
            href={postHref(cityName, "header_mobile")}
            className="shrink-0 inline-flex items-center gap-1.5 bg-green text-on-green rounded-lg px-4 py-2 text-[13px] font-bold whitespace-nowrap shadow-[0_1px_4px_rgba(0,0,0,0.18)]"
          >
            <Icon name="postAd" /> Post ad
          </Link>
        </>
      }
      drawer={
        <HeaderDrawer
          cityName={cityName}
          popularCities={popularCities}
          currentSegments={currentSegments}
          activeCategory={activeCategory}
          userName={userName}
        />
      }
    >
      {/* Not on phones: For Owners, Tools, Plans and Help are all in the drawer there, and this bar
        * cost a line of the first screen. Still in the HTML (display:none). */}
      <div className="max-sm:hidden bg-green trellis-band text-on-green text-[13px] py-1.5 border-b border-[color:var(--gold)]/30">
        <div className="max-w-[1280px] 2xl:max-w-[1440px] mx-auto px-4 sm:px-8 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-0.5 sm:gap-0">
          {/* Hidden on phones, where it cost a whole line of a small screen to say something a
            * visitor who just tapped an ad does not need. Deliberately `hidden` rather than
            * removed: `display:none` still leaves it in the HTML, so it remains the earliest
            * crawlable statement of what the site is, which is the only reason it exists. */}
          <span className="hidden sm:block opacity-[0.85] truncate max-w-full">
            {COPY.headerTagline}
          </span>
          {/* Pushed right on a phone. The tagline that used to sit to their left is hidden
            * there, so left-aligned links ended up alone against the edge with the whole bar
            * empty beside them; against the right they line up with the account controls in the
            * row below. From sm up the tagline is back and justify-between spaces the two. */}
          <div className="flex gap-5 justify-end sm:justify-normal opacity-[0.85]">
            {/* prefetch={false}: the header these pages render includes the city chip, which is
              * read from a cookie during the server render. A prefetch happens while you are
              * still on the previous page, so /tools prefetched from /bengaluru bakes "Bengaluru"
              * into a payload that the router may then serve after you have moved to the
              * all-cities home — the chip showing a city you left behind. These are low-traffic
              * utility pages; a fresh fetch on click costs nothing worth this. */}
            <Link href={postHref(cityName, "utility_bar")} prefetch={false} className="text-inherit transition-colors hover:text-[color:var(--gold)]">
              For Owners
            </Link>
            <Link href="/tools" prefetch={false} className="text-inherit transition-colors hover:text-[color:var(--gold)]">
              Tools
            </Link>
            {SERVER_MARKET.paymentsEnabled && (
              <Link href={cityName ? `/premium?city=${toCitySlug(cityName)}` : "/premium"} prefetch={false} className="text-inherit transition-colors hover:text-[color:var(--gold)]">
                Plans
              </Link>
            )}
            <Link href="/help" prefetch={false} className="text-inherit transition-colors hover:text-[color:var(--gold)]">
              Help
            </Link>
          </div>
        </div>
      </div>

      {/* Sticky on this row only — the tagline/utility bar above (For Owners/Tools/Plans/Help)
        * scrolls away, and only this row (identity, search, category tabs) stays pinned. Border
        * alone doesn't read as "above" scrolling content once that content shares the same bg
        * tone — a soft downward shadow gives it the separation the sticky position implies.
        * Dropped on mobile only (`max-sm:`): the sub-category chip row (CategoryTabs) is the
        * last thing inside this header there, and this line sat directly under it. */}
      <header data-site-header className="bg-[image:var(--trellis-head),linear-gradient(180deg,var(--surface),var(--bg))] max-sm:border-b-0 border-b border-border sm:sticky sm:top-0 z-40 max-sm:shadow-none shadow-[0_2px_8px_rgba(11,61,46,0.09)]">
        {/* Two explicit rows. The first is identity — logo and account — and the second is what
          * a visitor acts on. This started as one row that wrapped on a phone, which worked but
          * left the layout dependent on how the widths happened to add up; stating the rows means
          * desktop and phone differ only in what each row holds, not in how it is built. The
          * original single row summed to roughly twice a 360px viewport and pushed the page into
          * horizontal scroll, which is what made everything else look misaligned. */}
        {/* Hidden on phones, where MobileHeaderCollapse's one-row header replaces both rows. Hidden,
          * not removed: HeaderAuthButtons also mounts the session keep-alive and guest-save sync. */}
        <div className="max-sm:hidden max-w-[1280px] 2xl:max-w-[1440px] mx-auto px-4 sm:px-8">
          {/* On a 360px phone the Google Play icon, Messages icon and account name are all on this row
            * too. The logo side is the one that gives way (the wordmark truncates) and the theme button is
            * shrink-0, so the button can never be pushed past the screen edge and clipped. */}
          <div data-hdr-row1 className="flex items-center gap-2 sm:gap-3 py-2.5 sm:py-3">
            <Link href="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <span className="relative flex shrink-0">
                <Image src={LOGO_SRC} alt="" width={38} height={38} className="rounded-[10px] w-8 h-8 sm:w-[38px] sm:h-[38px]" priority />
                {/* Signed in on a narrow phone, the row has no width to spare, so the flag sits on the logo's corner instead of beside the title. */}
                {userName && (
                  <span className="absolute -bottom-1 -right-1.5 flex origin-bottom-right scale-75 min-[400px]:hidden">
                    <MarketFlag />
                  </span>
                )}
              </span>
              <span className="font-lora font-bold text-xl sm:text-2xl tracking-[-0.01em] text-green truncate">Bhavano</span>
              <span className={userName ? "hidden min-[400px]:flex shrink-0" : "flex shrink-0"}>
                <MarketFlag />
              </span>
            </Link>
            <HeaderAuthButtons userName={userName} cityName={cityName} accessToken={accessToken} />
            {/* Visible at every size. It was hidden below sm while the header was one crowded
              * row and this was the least important thing competing for the space — but the row
              * is no longer crowded, and hiding it left phone users with no way to switch theme
              * at all, since nothing else offers one. */}
            <div className="flex items-center shrink-0">
              <ThemeToggle />
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 pb-2.5 sm:pb-3 relative">
            {/* Placeholder is the picker's measured size (130x45px on a phone) so the search and Post ad
              * buttons beside it do not jump, and the row does not grow 5px, when it streams in. */}
            <Suspense fallback={<div aria-hidden className="shrink-0 w-[130px] h-[45.3px]" />}>
              <LocationPicker currentCityName={cityName} popularCities={popularCities} currentSegments={currentSegments} />
            </Suspense>
            {/* Desktop and tablet: the full bar, always visible. On a phone it starts as a plain
              * icon (no room beside the city picker and Post-ad button) that expands to cover
              * this row on tap — see MobileInlineSearch, which needs this row's `relative` above
              * to position itself over it. */}
            <div className="flex-1 min-w-0">{searchBarElement}</div>
            {/* One element at every size now, since it sits on this row in both layouts — only
              * the label shortens. */}
            {/* Filled rather than outlined. It is the action the ad campaigns pay for and the
              * only thing on this row that is not navigation, so it should not look like the
              * city chip beside it. */}
            <Link
              href={postHref(cityName, "header_desktop")}
              className="ml-auto sm:ml-0 shrink-0 bg-green text-on-green border-0 rounded-lg px-4 sm:px-5 py-[10px] text-[13px] sm:text-sm font-bold whitespace-nowrap shadow-[0_1px_4px_rgba(0,0,0,0.18)]"
            >
              <span className="sm:hidden inline-flex items-center gap-1.5">
                <Icon name="postAd" /> Post ad
              </span>
              <span className="hidden sm:inline">+ Post ad</span>
            </Link>
          </div>
        </div>

        {/* A distinct warm-sand band rather than a continuation of the header ground — the
          * category row reads as its own strip, and the gold accents in CategoryTabs sit on a
          * tone that isn't the same near-white as everything above. */}
        {/* From sm up, HeaderCompactOnScroll hides the row above and this band while you scroll
          * down and brings them back on scroll-up (globals.css, phase 4 of
          * docs/plans/responsive-layout-space-use.md). */}
        <div data-hdr-tabs className="bg-surface-alt border-t border-border">
          <div className="max-w-[1280px] 2xl:max-w-[1440px] mx-auto px-4 sm:px-8">
            <Suspense fallback={categoryTabsFallback}>
              <CategoryTabs active={activeCategory} cityName={cityName} currentSegments={currentSegments} />
            </Suspense>
          </div>
        </div>
        <HeaderCompactOnScroll />
      </header>
    </MobileHeaderCollapse>
    </UnreadCountProvider>
  );
}
