# Desktop and mobile web layout: using the space better

Status: **Phases 1 (PR #242) and 3 (PR #245) deployed to India and US on 2026-12-08, image `sha-9320965e`.**
Phase 2 (PR #249) deployed to India and US on 2026-12-08, image `sha-df24f355` (from master, with #243/#244/#247/#248; #243's bff and migration were already live on both). Phase 4 (PR #254) deployed to India and US on 2026-12-08, image `sha-c905f476`; checked live at 1440×900 on `/bengaluru` (compacts on scroll-down, full on scroll-up, no layout-shift entries). Phases 5 (PR #257) and 6 (PR #258, phone list view) deployed to India and US on 2026-12-08, image `sha-9414be25`; checked live (India: rail + 3 columns at 1440, rail follows the compact header, phone list cards 184 px, no layout shifts; US: browse pages render the rail). Phase 6: the desktop split map view has its own plan, [desktop-split-map-view.md](desktop-split-map-view.md); deployed to India and US on 2026-12-08, image `sha-5cb05660`. See the "Phase N results" sections.

Deploy note: master at the time also had #243 (owner channel off switches), which needs a bff migration
first, so the web image was built from branch `deploy/responsive-layout-web` = master before #243
(4eb3db6b) + #242 + #245. The next web deploy from master brings #243's web part along; deploy its bff
and migration first. Checked live after the deploy: India and US home, browse and API health 200;
`/bengaluru/buy/apartment` has the 4-column grid; a listing page shows the mosaic and sticky panel at
1440×900 with CLS 0. Fixed after: wide mosaic tiles (2–4 photos) asked for a 320px image for a ~600px
slot (PR "Sharper wide tiles…"); not in `sha-9320965e`.

Builds on, and must not contradict:
- [homepage-modernization.md](homepage-modernization.md): SEO guardrails and the performance budget
  (LCP, CLS, INP, JS, CSS) apply to every phase here unchanged. 4:3 card photos stay.
- [mobile-collapsing-header.md](mobile-collapsing-header.md) and
  [mobile-cls-collapsing-header.md](mobile-cls-collapsing-header.md): the phone header already
  collapses; Suspense fallback sizes in `Header.tsx` must be updated if header heights change.
- [mobile-filters-and-sort.md](mobile-filters-and-sort.md), [contextual-search-filters.md](contextual-search-filters.md):
  the filter set and its draft-then-Apply model stay; only where the panel sits changes.

## What the live site does today (measured 2026-12-08 on www.bhavano.com)

| Where | Viewport | Measurement | Problem |
|---|---|---|---|
| Browse `/bengaluru/buy/apartment` | 1440×900 | Container 1280 px, grid `auto-fill minmax(340px)` → **3 columns**, card **389×553 px** | About 1.3 rows on screen: 3 listings fully visible on a big monitor |
| All pages | 1440×900 | Sticky header **165 px** (main row + category tabs), never shrinks | 18 % of a 900 px screen; 21 % on a 1366×768 laptop |
| Browse | 1440×900 | Filters collapsed behind a button | Room to the side is unused while the filters are hidden |
| Listing detail | 1440×900 | 340 px right column holds only Favourite / Message / View contact, not sticky | Column scrolls away; most of it is empty; price and contact leave the screen |
| Listing detail | 1440×900 | One wide photo, small thumbnails below, map full main-column width | Gallery reads as one photo; map takes a full screen of scroll |
| Browse | 375×812 | Utility bar + 2 header rows + tabs + H1 (2 lines) + 2 intro paragraphs + filter row | **First card starts at 506 px**: only its photo top is above the fold, no price or title |
| Browse | 375×812 | Card **343×498 px** | 1.6 cards per screen |
| All pages | 375×812 | `OpenInAppStrip` fixed bottom, ~64 px | Covers content and card buttons on every page |
| Listing detail | 375×812 | No sticky action bar; Message/Contact are far down | The main conversion action is off screen most of the time |

## Target layout

### Breakpoints

| Width | Header | Browse | Detail |
|---|---|---|---|
| < 640 (phone) | One 56 px row + tab scroller 44 px; collapses as today | 1 column, compact card; optional list view | Full-bleed swipe gallery, sticky bottom action bar |
| 640–1023 (tablet) | Desktop header, compact on scroll | 2 columns, Filters button | Single column, sticky bottom action bar |
| 1024–1279 | Desktop header, compact on scroll | 3 columns (min 300 px), Filters button | Main + 320 px sticky aside |
| 1280–1535 | Same | **260 px sticky filter rail + 3 columns** | Main + 360 px sticky aside |
| ≥ 1536 | Same, container 1440 px | **Filter rail + 4 columns** | Main + 380 px sticky aside, container 1280 px (text width stays readable) |

The container widens from 1280 to 1440 px only at ≥ 1536 and only on browse and home; detail,
static and form pages keep 1280/720.

### 1. Desktop header: compact on scroll (all pages)

- At the top of the page: unchanged (165 px).
- After scrolling past the hero: one 64 px row — logo, city, search, Favourites, Messages, account,
  Post ad. The category tab row slides away and returns on scroll-up (headroom pattern).
- Saves ~100 px of every screen after the first.
- Implementation: extend the existing `MobileHeaderCollapse` sentinel to `sm+`. The header box
  must not change its height in flow (that is a layout shift): keep the sticky wrapper at a fixed
  reserved height and move the tab row with `transform`, or make the compact bar a separate
  `position: fixed` element shown by the same sentinel. `Header.tsx` stays a Server Component;
  every link stays in the server HTML.
- **As built (phase 4) this differs:** no single 64 px row. Rearranging the two rows into one would
  need a second copy of the header or a layout change; instead the existing city/search/Post ad row
  stays pinned (58 px) and the logo/account row and the tab band hide. See "Phase 4 results".

### 2. Browse pages (`/[city]/…`, `/`, `/buy`, …)

**Desktop ≥ 1280: filter rail.** `FilterPanel` renders as a left `aside` (260 px,
`position: sticky; top: <compact header>`; own scroll if taller than the screen) instead of a
collapsible panel under the Filters button. Same components (Area, Type, BHK, price, facets,
Owners only, Save search), same draft model; the Apply button is pinned at the bottom of the rail.
Below 1280 the existing Filters button and panel stay. Rationale: filters always in view lead to
more refined searches (and more saved searches), and a 3-column grid of 300 px cards at 1280 still
shows more listings per screen than today's 3 × 389 px because the card also gets shorter (below).

**Compact card (all widths).** Same markup, tighter body:
- Title clamped to 2 lines (`line-clamp-2`); full title stays in the HTML and in `title`.
- Location and Owner/Agent on one line; beds · baths · area on one line.
- Views/likes and Message/Contact on one row (already so), buttons `h-8`.
- 4:3 photo kept (homepage-modernization Phase 4).
- Target height at 300 px width ≈ 400 px (from 553 px at 389 px). Result at 1440×900 with the
  compact header: **~2 full rows = 6 listings** visible vs 3 today; at ≥ 1536 with 4 columns, 8.

**Above the grid.** H1 + count + Sort only. `BrowseSeoIntro part="intro"` shrinks to one sentence
above the grid; the rest moves below the grid (it is already split into parts). Text stays in the
server HTML, so nothing crawlable is lost; Google weights it the same anywhere on the page.

**Grid CSS.** Replace `repeat(auto-fill, minmax(min(340px,100%),1fr))` with explicit columns so
counts are predictable and image `sizes` can be set exactly. Phase 1 shipped
`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4` (`LISTING_GRID_CLASS`), i.e. 4 columns
of ~286 px already at ≥ 1280 in the 1280 px container, rather than waiting for the 1440 px container.
Phase 5 revisits this: with a 260 px filter rail at ≥ 1280 the grid beside it goes back to 3.

**As built (phase 5) this differs:** the rail is on the browse pages only and not on the All tab
(there it would hold just the area filter, so that keeps its button and 4 columns); the home page
keeps its Filters button. Popovers open over the grid, so the rail has no scroll of its own. See
"Phase 5 results".

**Later, optional: split map view** at ≥ 1280 (list left, map right, toggle "Map"). Client-only
island loaded on demand; the list stays server-rendered so SEO is unaffected. Own plan when we get
there — it needs map tile cost and clustering decisions.

### 3. Listing detail (`/[city]/…/<slug>`)

**Desktop ≥ 1024**
- **Gallery mosaic**: one large photo (left 2/3) + 2×2 tiles (right 1/3), max height 480 px,
  "+N photos" on the last tile opening the existing `MediaLightbox`. Full container width, above
  the two columns.
- **Sticky aside** (`sticky top-[compact header + 16px]`): price (with words), /month or
  negotiable badge, key facts chips (beds, baths, area, furnishing), Owner/Agent, primary
  **Contact** and **Message**, then Favourite / Share / Report as icon buttons. Everything the
  visitor needs to act stays on screen while they read.
- Main column: title, location, description, Pricing & fees, category fields, then a **smaller
  map** (`aspect-[16/7]`, lazy) with Get directions, then `NearbyListings` as a full-width rail.

**Phone and tablet < 1024**
- **Full-bleed gallery**: edge-to-edge, CSS `scroll-snap` swipe, "1/7" counter, no thumbnail row
  (no new library).
- Price, title, location and facts chips directly under the photo.
- **Sticky bottom action bar** (56 px + safe area): price on the left, Message + Contact on the
  right. On this page it replaces `OpenInAppStrip`.
- Map collapsed to a 16:9 static-looking block, loaded on approach (already lazy).

### 4. Phone browse and home: get a listing above the fold

Target at 375×812: **first card top ≤ 330 px** (506 px before phase 1, 424 px after).

| Item | Today | Change | Saves |
|---|---|---|---|
| Utility bar (For Owners / Tools / Plans / Help) | ~36 px | Move into `HeaderDrawer` on `< sm` (links already there or added there, so still in HTML) | 36 px |
| Header rows | Logo row + city/search/Post ad row | One row: ☰, logo, city chip, search icon, Post ad | ~56 px |
| H1 | 26 px, 2 lines | 22 px | ~12 px |
| SEO intro | 2 paragraphs | 1 line above grid, rest below grid | ~150 px |
| Filters / count / Sort | Separate row | Same row, becomes **sticky under the collapsed header** as a horizontal chip row (Filters · Area · BHK · Price · Sort) | — (but always reachable) |
| App strip | Fixed 64 px from first paint | Show after the visitor has scrolled one screen or opened a second page; once dismissed, hidden for 7 days (it already has a close) | 64 px of first screen |

**Compact phone card**: same compaction as desktop (2-line title, one meta line) brings 498 → ~420 px.

**List view toggle (phase 3, optional)**: grid ⇄ list (horizontal card: 112 px 4:3 thumb left,
price/title/facts right, ~140 px tall → ~5 listings per screen). Same server markup with a
`data-view` attribute switching CSS; the choice is stored in a cookie read on the server so the
first paint is already right (reading `localStorage` after hydration would shift the layout).

## Phase 1 results (2026-12-08, local `web-prod-api` against the live India API)

What changed:
- `lib/listingGrid.ts`: `LISTING_GRID_CLASS` (1 / 2 / 3 / 4 columns at base / sm / lg / xl, gap 16 px on
  phones, 24 px above). Used by `ListingGrid` (home and browse), `NearbyListings`, `GuestFavourites`,
  `/favourites` and `/agent/[userId]`. All five sit in 1280 px containers.
- `ListingCard`: body padding 18 → 14/16 px, gaps 10 → 6–8 px, title `line-clamp-2` everywhere (was rail
  only; full title in a `title` attribute and still in the HTML), location truncates on one line, facts
  on one line, action row `mt-auto` (rows line up across a grid row) and `flex-wrap` (a revealed phone
  number on a narrow card wraps instead of being clipped). Image `sizes` now
  `(max-width: 639px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 300px`.
- `BrowseSeoIntro`: only the first intro paragraph sits above the grid (clamped to 2 lines on phones);
  the second leads into "Explore nearby" below the grid and is only rendered when that block has links.
  Its copy now says "filters above" / "links below" (`lib/browseSeoCopy.ts`). Text is still server-rendered.

Measured on `/bengaluru/buy/apartment`:

| | Before (production) | After (local) |
|---|---|---|
| 1440×900 columns × card | 3 × 389×553 px | 4 × 286×411 px |
| 1440×900 cards fully visible on first screen | 0 (first row cut off at the fold) | 4 |
| 1100×800 columns | 3 × ~340 px | 3 × 324 px |
| 375×812 card height | 498 px | 450 px |
| 375×812 first card top | 506 px | 424 px |
| Desktop card photo downloaded | `w=640` | `w=640` (same) |

Not verified: Lighthouse/PSI and CLS in production (do after deploy); the US stack; dark mode visually.
Typecheck, lint and web unit tests (396) pass.

## Phase 2 results (2026-12-08, local against the live India API)

What changed (phones, < 640px; tablet and desktop unchanged):
- **One-row header** (56px): ☰, logo (flag on its corner), compact city chip, search icon (expands
  over the row, `MobileInlineSearch`), Messages icon with unread badge when signed in, Post ad. It
  is rendered by `MobileHeaderCollapse` from Header's new `phoneRow`. The utility bar and both header
  rows are `max-sm:hidden` (still in the HTML; `HeaderAuthButtons` keeps mounting the session
  keep-alive and guest-save sync). Category tabs stay as the second band.
- **Drawer** now opens from the top row as well as the collapsed bar: moved out of the fixed bar,
  full height with its own header and ✕, `role="dialog"`. It already held city, Login, the
  categories, Tools, Blog, Plans, Requirements, For Owners, Help and the theme toggle.
- **`UnreadCountProvider`** moved from `HeaderAuthButtons` up to `Header`, so the phone row and the
  desktop row share one count and one socket.
- **`LocationPicker compact`**: 40px tall, no caret, name truncates.
- **H1** 22px on phones on browse pages and `/?…` (26px from sm). The homepage hero H1 is unchanged.
- **Filters / count / Sort row** is `sticky` under the 52px collapsed bar on phones (browse pages).
  `FilterPanel` scrolls itself into view when opened from the pinned row. **Differs from the plan:**
  the existing row is pinned as is, not split into separate Area / BHK / Price chips.
- **Not done: app strip timing** ("Open app" after the first screen). Left for a decision
  (open question 3).

Measured on `/bengaluru/buy/apartment` at 375×812: first card top **296 px** (424 after phase 1,
506 before); no layout-shift entries on load, while scrolling, opening Filters from the pinned row,
or opening the drawer; no horizontal overflow; desktop header still 165px with CLS 0. Not checked:
signed-in phone row (Messages badge), a 320px-wide phone, the US stack, dark mode.

## Phase 3 results (2026-12-08, local against the live India API)

What changed (`ListingDetailView`, `ListingMediaGallery`, `ListingDetailActions`, `globals.css`):
- **Gallery**: one list of slides laid out by CSS only, so each image is in the HTML once (the first
  stays `priority`, the LCP image). Below lg: full-bleed swipe strip (scroll-snap, 4:3 on phones,
  16:9 from sm) with a "2 / 3" counter. From lg: mosaic 440 px tall, `2fr 1fr 1fr` × 2 rows, one large
  photo plus up to 4 tiles, cells re-spanned for 2–4 items so none is empty, "+N" on the 5th tile and
  "Show all N photos". Tapping any slide opens `MediaLightbox` there. The 80 px thumbnail row is gone.
  Gallery now sits above both columns at full container width.
- **Sticky aside (lg+)**: 360 px, `sticky top-[181px]` (header is 165 px; update in phase 4), own scroll
  if taller than the screen. Holds price (with qualifier, annual rate), "Posted by", then actions.
  Below lg the price leads the main column instead (one copy per breakpoint).
- **Actions**: "View contact" is a full-width primary button; Message and Favourite share the second row.
- **Bottom bar (< lg)**: compact price + qualifier, Message, Contact; after a reveal, Call / WhatsApp
  (or Email). Same component and state as the panel. Hidden for the owner and when there is nothing
  to do. **Differs from the plan:** it sits *above* `OpenInAppStrip` (`bottom: --app-strip-h`) instead
  of replacing it, so app installs are untouched; replacing it is still the open question 3.
  `globals.css` sets `--action-bar-h` with `:root:has([data-listing-action-bar])` under 1024 px (CSS,
  so it is right before hydration); `<body>` padding and the other pinned prompts (login nudge, profile
  banner, unfinished-ad prompt, post-exit prompt) add it so nothing sits under the bar.
- **Map**: moved below the description and detail sections under a "Location" label; Get directions is
  now a secondary (outlined) button.
- Facts chips were *not* added: the page deliberately has none (they repeated the labelled sections).

Checked: 1440×900 (mosaic, aside sticks while scrolling), 768×1024 and 375×812 (swipe + counter, bar
61 px above the 56 px app strip, body padding 120 px), no layout-shift entries on a phone load,
typecheck, lint, 396 unit tests. Not checked: a listing with 5+ photos or a video, a revealed contact
in the bar (needs login), owner view, the US stack, dark mode, production PSI.

## Phase 4 results (2026-12-08, local against the live India API)

What changed (`HeaderCompactOnScroll` new, `Header.tsx`, `globals.css`, `LocationPicker`,
`ListingDetailView`):
- **Headroom, sm and up.** A client leaf that renders nothing listens to scroll (passive, one rAF)
  and sets `data-hdr="compact"` on `<html>` after 12 px of downward scroll below y = 240; 48 px of
  upward scroll, or being above 240, removes it. No React state, so scrolling never re-renders.
- **CSS does the rest, paint-only:** the header gets `translateY(-row1)` (the logo/Favourites/
  Messages/account/theme row slides up out of view) and `clip-path` cuts off the category band,
  keeping its 1px top border as the edge. The header keeps its 165 px in the flow, so nothing moves:
  no layout shift. Row heights are measured into `--hdr-row1-h` / `--hdr-tabs-h` (62/45 px), with
  those as CSS fallbacks. 0.2 s transition on the transform; none with reduced motion.
- **Pinned header while scrolling down: 164 → 58 px** (city, search, Post ad). Scroll up and the full
  header returns.
- **Differs from the plan:** no single 64 px row with logo and account (see section 1). Account,
  Favourites and Messages are one scroll-up away.
- **Focus:** focus inside the header removes the clip, so search suggestions and a keyboard user in
  the tab band are never cut off; the search row does not move. Focus in the hidden row removes the
  transform too.
- **City modal:** a transformed ancestor becomes the containing block for `position: fixed`, which
  would have trapped the modal inside the header; `LocationPicker` now portals it to `<body>`.
- **Listing aside (lg+):** keeps `top: 181px` and moves up with the header by the same transform, so it
  sits 17 px under the compact header (75 px from the top) instead of leaving a 107 px gap.
- Phones unchanged (header not sticky there; `MobileHeaderCollapse` as before). The home page's
  `scroll-mt-40` anchor is unchanged: it now leaves a gap under a compact header rather than an overlap.

Checked at 1440×900 on `/bengaluru` and a listing page: compact on scroll-down, full on scroll-up
and near the top; **no layout-shift entries** while scrolling either way; search suggestions show over
the compact header; city modal covers the viewport while compact; aside top 75 px compact / 181 px
full; 375×812 never compacts. Typecheck, lint, 401 unit tests. Not checked: signed-in account menu
while compact, Safari, dark mode, the US stack, production field CLS.

## Phase 5 results (2026-12-08, local against the live India API)

What changed (`FilterSection`, `BrowseListingsView`, `ListingGrid`, `lib/listingGrid.ts`, `Header`,
`Footer`, `app/page.tsx`, `globals.css`):
- **Filter rail, xl (≥ 1280) and up, browse pages.** `FilterProvider rail` makes `FilterPanel` always
  rendered: below xl it is hidden by CSS while closed (the Filters button opens it under the row,
  exactly as before); from xl it is a 260 px sticky left column, always open, with a "Filters (n)"
  heading and the Filters button hidden. CSS only, so the server HTML is right at every width and
  nothing moves on hydration. The filter dropdowns now render in the server HTML on browse pages.
- **Layout.** `BrowseListingsView` wraps the filters and results in
  `xl:grid-cols-[260px_minmax(0,1fr)]`: the rail spans both rows of column 1; the count/Sort row and
  the results (grid, pagination, requirement prompt) are column 2. Everything after (nearby, city
  and area overviews, links) stays full width.
- **Pills in the rail** stretch to full width, one per line, via structural selectors in the panel's
  list (`[&>*]`, `[&>div.flex]` for BrowseFilterBar's group), not a prop per filter. Apply/Reset sit
  at the bottom under a rule. Popovers stay `absolute` and open over the grid; the rail has no
  scroll of its own, so it never clips them (all filters fit: ~434 px tall for rent/apartment).
- **Sticky.** `top: 181px`; `[data-filter-rail]` moves up with the compact header by transform at
  ≥ 1280 (75 px from the top while compact), like the listing aside.
- **Not on the All tab:** there the rail would hold only the area filter; it keeps the Filters button
  and 4 columns. **Not on the home page:** its featured rail and intro sit between filters and grid.
- **Grid.** `LISTING_GRID_RAIL_CLASS`: 3 columns from lg through xl (288 px at 1280, 293 px at 1440),
  4 from 2xl. Pages without the rail keep `LISTING_GRID_CLASS` (4 from xl).
- **Container 1440 at 2xl (≥ 1536):** browse and home `main`, the header rows and the footer. Detail,
  static and form pages keep 1280/720 (header and footer are wider than their content there).
  1536: browse 4 × 254 px beside the rail (card 412 px tall; only the 2-line title clamps), home
  4 × 326 px.
- `PanelBox` now scrolls the panel into view when it *opens* (it used to be on mount, which was the
  same thing before the panel could be mounted closed), and never for the rail at xl.

Checked: 1280×800, 1440×900, 1536×864 (rail, columns, no horizontal scroll), 1024×768 (button and
in-flow panel as before), 375×812 (first card 296 px as before, panel opened from the pinned row
scrolls into view); BHK popover in the rail opens unclipped, Apply navigates
(`?bedrooms=2,3,4,5`) and the rail stays; no layout-shift entries while scrolling at 1440 (rail
75/181 px with the header) or on the phone load; typecheck, lint, 401 unit tests. Not checked:
Save search in the rail (needs login), a 1366×768 laptop with every rent filter showing (rail may be
taller than the space under the full header), dark mode, the US stack.

## Phase 6 results (2026-12-08, local against the live India API)

**Phone list view (shipped in this phase).**
- `ListViewToggle` (phones only, `sm:hidden`) beside Sort on browse pages and beside Filters on the
  home page. It writes the `bh_list_view` cookie (1 year), flips `data-view` on every
  `[data-listing-grid]` already on the page so the switch is instant, and sends a
  `listing_view_toggle` dataLayer event.
- The pages read the cookie on the server (`lib/listView.ts`) and pass `view` to `ListingGrid`, which
  sets `data-view`. So a reload or the next page is already in the chosen layout: no layout shift.
  Both pages were already per-request (they call `auth()`), so reading a cookie costs no caching.
- `globals.css` (below sm only) lays the same `ListingCard` markup out as a row via `data-card*`
  hooks: a 124 px thumbnail at full card height, price/title/place/facts/actions on the right; the
  badges and the view/like counts are hidden there (Featured cards keep the gold border). No second
  card component.
- In list view the card's `sizes` is `124px` on phones (`LIST_VIEW_IMAGE_SIZES`), so the photo is
  fetched at 256 w instead of a full-screen width.
- The Filters/count/Sort row had no room for the button: "Sort by" is now `sr-only` on phones and
  the Filters button and count do not wrap, so the row stays one line and the first card stays at
  296 px.
- Featured rail, nearby listings, favourites and the agent page keep cards (they don't use
  `ListingGrid`). From sm up the grid is unchanged whatever the cookie says.

Result at 375×812: card **184 px** tall (was ~420), 3–4 listings fully on screen mid-list (was ~1.6).
Checked: toggle both ways, cookie set, reload renders list from the server with no layout-shift
entries, home page grid follows it, desktop unaffected with the cookie set; typecheck, lint, unit
tests. Not checked: a revealed phone number in a list card (needs login; the action row wraps if it
is too wide), the US stack, dark mode.

**Desktop split map view: deployed to India and US on 2026-12-08 (`sha-5cb05660`, PR #262).** Google
Maps, behind a "Show map" toggle from 1280px; cards now carry a public `mapPoint`. See
[desktop-split-map-view.md](desktop-split-map-view.md).

## Phases

| Phase | Scope | Risk | Measure |
|---|---|---|---|
| 1 | Compact card + explicit grid columns + image `sizes` + SEO intro split (all widths) | Low; CSS + small markup | Listings fully visible in first screen at 1440×900 and 375×812; LCP, CLS |
| 2 | Phone header to one row, utility bar into drawer, sticky chip row, app strip timing | Medium; header fallback sizes | First card top ≤ 330 px at 375×812; CLS ≤ budget |
| 3 | Detail: sticky desktop aside, gallery mosaic, mobile sticky action bar, full-bleed swipe gallery | Medium | Contact/Message click rate per listing view (before/after, 14 days) |
| 4 | Desktop compact-on-scroll header | Medium; CLS | CLS lab ≤ 0.02 while scrolling (`LayoutShiftReporter`) |
| 5 | Filter rail ≥ 1280, container 1440 + 4 columns ≥ 1536 | Medium; FilterProvider layout | Filter-apply rate and saved-search creation per browse session |
| 6 (optional) | Phone list view; desktop split map view | Higher | Own plan each |

Phases 1–3 are where most of the gain is; each ships alone.

## Guardrails (per phase)

- Every page stays a Server Component; only leaf islands get `"use client"` (sentinel, swipe
  counter, view toggle). No new runtime dependencies (no carousel or map library for this work).
- Nothing crawlable moves into client fetches or out of the HTML: SEO intro text, drawer links,
  filter links and the grid are all in the server response. Re-run
  `apps/web/scripts/homepage-baseline.mjs` and diff the outline and link counts after each phase.
- No URL changes. Filter rail links are the same `/{city}/…` paths `buildBrowsePath` builds today.
- Reserved sizes for anything sticky or fixed (header, chip row, bottom bars) so CLS stays at 0;
  bottom bars add `padding-bottom` to `main` so they never cover the last card or the footer.
- Respect `prefers-reduced-motion` for the header slide and gallery snapping.
- India and US share the layout; copy via `marketCopy()`.

## Open questions

1. Filter rail at ≥ 1280 vs keeping the Filters button and going to 4 columns there: the rail is
   recommended (filters in view), but it is worth an A/B on filter-apply rate if traffic allows.
2. On listing detail, should **Contact** on phones be call/WhatsApp directly (the mobile app's
   behaviour) or the current reveal flow? Unchanged in this plan; the bar just hosts the existing
   buttons.
3. App strip timing: confirm the install-rate drop (if any) is acceptable before phase 2 ships.
