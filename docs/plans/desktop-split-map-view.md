# Desktop split map view on browse pages

Status: **deployed to India and US on 2026-12-08, image `sha-5cb05660`** (PR #262; see "What was built" below). Provider decided:
Google Maps (decision 3). Pin coverage measured (decision 1): 97 % of live India listings have their
own pin; the US has no listings yet. The second half of phase 6 in
[responsive-layout-space-use.md](responsive-layout-space-use.md); the first half, the phone list
view, shipped separately.

## What it would be

At ≥ 1280 px on browse pages, a "Map" toggle next to Sort. When on, the results take the left
part of the page (list or 2-column grid) and a sticky map fills the right (about 45 % of the
width, full height under the compact header). Pins for the listings on the current page; hover a
card to highlight its pin, click a pin to show a small card. Panning the map does **not** run a new
search at first ("Search this area" can come later): the page and its URL stay what the filters say.

## SEO and performance constraints (unchanged from the parent plan)

- The list stays server-rendered exactly as today. The map is a client-only island loaded **only
  when the toggle is on** (dynamic import + the Maps script on demand), so a crawler and a visitor
  who never opens it pay nothing: no extra JS, no map requests, no LCP change.
- No URL change for the map's existence. The toggle state is a cookie (like the phone list view),
  not a query param, so the map never creates new indexable URLs. If "Search this area" comes later,
  its bounds go in a query param on the existing route with the canonical pointing at the plain path.
- Reserved space: the map column has a fixed width and height from the first paint after the toggle,
  so turning it on is a user-initiated change (not counted as CLS) and nothing moves afterwards.

## What exists today

- `Listing.lat/lng` columns exist; the posting flow's pin picker fills them
  ([google-maps-location-picker.md](google-maps-location-picker.md)). The **detail** DTO exposes a
  jittered/snapped public point (never the exact pin). **`ListingCardDto` has no coordinates**, so
  browse results cannot be mapped without a BFF change.
- `Area.lat/lng` is optional and approximate for curated areas, null for user-submitted ones.
- `lib/googleMaps.ts` loads the Maps JavaScript API on demand with the existing browser key (used by
  the posting pin picker). The detail page uses the Static Maps API.

## Decisions needed

1. **Is it worth it now?** Unknown share of listings have a pin. Before building, run a read-only
   count on each stack: listings active with `lat IS NOT NULL`, and with an area that has a
   centroid. If most active listings have neither, the map would show a few pins and mislead more
   than it helps. (Needs approval to query the production databases.)
   - **Measured 2026-12-08** (read-only, with the user's OK; live = `status active`, `publishState live`,
     `moderationState approved`, the listings browse pages show):

     | Stack / city | Live | Own pin | Area centroid only | Neither |
     |---|---|---|---|---|
     | India total | 1,897 | 1,835 (97 %) | 16 | 46 |
     | Bengaluru | 471 | 459 | 4 | 8 |
     | Delhi NCR | 269 | 259 | 3 | 7 |
     | Hyderabad | 195 | 192 | 1 | 2 |
     | Chennai | 174 | 169 | 2 | 3 |
     | Mumbai | 130 | 129 | 0 | 1 |
     | US | 0 (the `Listing` table is empty) | — | — | — |

     So coverage is not a blocker in India: nearly every listing can be mapped from its own (jittered)
     pin. The US has nothing to map until listings exist there; build the toggle per market or hide it
     when a page has no mappable listings.
2. **Listings without a pin:** leave them off the map (with "12 of 30 shown on the map"), or place
   them at the area centroid as a translucent "approximate" marker. Recommendation: area centroid,
   visually distinct, never at a fake precise point. With 3 % of India listings unpinned (and under
   1 % with no area centroid either) this choice now matters little. **Built as recommended**
   (2026-12-08): a hollow pin at the area centre, "approximate" in its tooltip and popup, and the
   map's note says "n of N on the map" when some listing has neither.
3. **Map provider and cost:**
   - **Google Maps JavaScript API** with the existing key. No new dependency. Each map open is a
     billable dynamic map load (a monthly free allowance per SKU, then a per-1,000 charge). Check the
     current price list and set a quota/budget alert in Google Cloud before launch.
   - **MapLibre GL + an OSM-based tile host**: no per-load Google charge, but a new runtime
     dependency (~200 KB, loaded only when the map is on) and a tile host with its own pricing and
     terms. The parent plan's guardrail says no new runtime dependencies, so this needs an explicit OK.
   - Recommendation: Google, because the key, loader and billing account already exist, behind the
     toggle so loads stay proportional to real use; revisit if the bill grows.
   - **Decided 2026-12-08: Google Maps JavaScript API** with the existing key and `loadGoogleMaps()`.
     Still to do before launch: a quota or budget alert on the Maps JavaScript API SKU.
4. **Privacy:** cards must carry the same jittered/snapped public point the detail page uses, never
   the exact pin. The BFF already computes it for detail; reuse that function for cards.
   **Built:** one function, `publicLocation` (apps/bff/src/listings/public-location.ts), now serves
   both. The detail page's jitter used to be `Math.random()` per request; it is now fixed per listing
   (an HMAC of the listing id keyed with `AUTH_JWT_SECRET`), so the map and the listing page show the
   same point and repeated requests cannot be averaged back to the real pin. Keyed, not a plain hash:
   the code is public, so an unkeyed offset could be recomputed and subtracted. Rotating that secret
   moves every public pin once (harmless).
5. **Clustering:** at 12 listings a page none is needed. If page size grows or "Search this area"
   arrives, use the Maps marker clusterer (another dependency) or simple server-side grid clustering.

## Implementation sketch (once 1–3 are decided)

1. BFF: add `mapPoint?: { lat; lng; approximate: boolean }` to `ListingCardDto`, from the jittered
   public point, else the area centroid (`approximate: true`), else absent.
2. Web: `MapToggle` (client) next to Sort at ≥ 1280, cookie `bh_browse_map=1`; `BrowseListingsView`
   reads it and switches the results column to the narrower layout (server-rendered, so the first
   paint is right).
3. `BrowseMap` client island, `next/dynamic` with `ssr: false`, rendered only when the cookie is on:
   loads Maps via `loadGoogleMaps()`, fits bounds to the page's points, pins and card popover, and
   highlights from card hover via a small shared context or `data-listing-id` events.
4. Measure: map-toggle usage, contact/message rate per session with the map on vs off, Maps load
   count against the budget.

## What was built (2026-12-08, branch `browse-map-view`)

- **BFF:** `ListingCardDto.mapPoint?: { lat; lng; approximate }` from `publicLocation`; absent when a
  listing has neither a pin nor an area centroid. Unit tests in `public-location.spec.ts`.
- **Toggle:** `MapToggle` ("Show map" / "Hide map", `hidden xl:inline-flex`) next to Sort, rendered
  only when at least one listing on the page has a `mapPoint` (so never on US pages today). It sets
  the `bh_browse_map` cookie (`lib/browseMap.ts`), sends `browse_map_toggle` to the data layer and
  calls `router.refresh()`; the URL does not change.
- **Layout:** `BrowseListingsView` reads the cookie. With the map on (xl and up) the results take
  `minmax(0,11fr)` and the map `minmax(0,9fr)` (about 55/45), the filter rail is replaced by the
  Filters button, and the grid is 2 columns (`LISTING_GRID_MAP_CLASS`, ~316px cards at 1440, photo
  `sizes` to match). Below xl nothing changes: the map box is `hidden` and the grid is the usual one.
- **Map box:** `BrowseMapPanel` is server-rendered at a fixed size: `sticky top-[181px]`,
  `h-[calc(100vh-197px)]`, `data-browse-map`, which follows the compact header up (to 75px) by the
  same transform rule as the filter rail. When compact this leaves ~106px empty under the map; sizing
  it to the compact state would mean changing its height on scroll, not worth it.
- **Map:** `BrowseMap` via `next/dynamic` (`ssr: false`). It loads the Maps script only when the
  window is at least 1280px wide, so a phone with the cookie set never loads it. Circle markers in the
  brand green (hollow for approximate), `fitBounds` with zoom capped at 15, an InfoWindow with price,
  title and a "View listing" link (new tab, like the cards). Card hover highlights the pin in gold
  through event delegation on the cards' `data-listing-id`. A note in the corner: "n of N on the
  map", plus "hollow pins: area centre" when any are approximate.

Verified locally at 1440 (against the live India API, with a temporary stub supplying `mapPoint`s and
a fake `google.maps`, both removed before commit): toggle on/off, 2-column results beside a 536px map,
10 pins for 10 points, hover highlight and reset, popup content, marker cleanup on Hide map, no Maps
script with the map off or at 1024px, layout shift 0.00003 (the click only). **Not verified:** the real
Google map, because the browser key is referrer-restricted and refuses localhost.

**Live check after deploy (2026-12-08, 1440×900):** `/bengaluru/rent-lease/apartment` shows "Show
map"; with the map off no Maps script loads; on, the real Google map renders 12 pins over Bengaluru
("12 on the map"), no Maps errors in the console, layout shift 0.00003 (the click only). The India API
returns `mapPoint` on all 12 cards of that page and no raw `lat`/`lng`. US: `/us/atlanta-ga` renders
with no toggle (no listings) and no errors.

Still to do: the Maps quota or budget alert (decision 3), and the measurement in step 4 of the sketch.

## Not in scope

- Phones and tablets (a full-screen map toggle is a separate idea).
- Drawing areas, commute-time search, school overlays.
