# Homepage modernization (SEO- and performance-safe)

Status: **all phases shipped (2026-12-06); field checks (CrUX INP, Search Console) still open.** Phase 0 (baseline) done 2026-12-05. Phase 1 shipped 2026-12-05: INP fix (tracking
scripts load after page load), INP reporter, rail image sizes, no fade on first-screen cards and parallel fetches
(ListingCard split tried and reverted, content-visibility dropped: see Phase 1 results). LCP render delay fixed
(3.44 s → 20 ms; see "PageSpeed after Phases 1–2"). Desktop lab TBT 550 ms from GTM/Pixel open.
Phase 2 (design tokens and contrast fixes) done 2026-12-05: see Phase 2 results. Phase 3 (hero band: H1,
phone search, popular-city links) shipped 2026-12-05 (PR #207; `/us` checked live, 15 city links). Phase 4
(4:3 card photos, pill badges, hover zoom, focus ring, empty states) shipped 2026-12-05 (PR #209). Phase 5
(below-the-fold sections restyled, FAQ as `<details>`) shipped 2026-12-06 (PR #210, live on India and US): see Phase 5 results. Phase 6 (scroll-in fade on
those sections, CSS only; view transitions skipped) shipped 2026-12-06 (PR #212, live on India and US): see Phase 6 results.

Builds on, and must not contradict:
- [homepage-seo-aeo-structure.md](homepage-seo-aeo-structure.md): H1, `HomeSeoSections`, `WebSite` + `FAQPage` JSON-LD, "no numbers not computed from live data".
- [homepage-category-mix-and-boost-page-cap.md](homepage-category-mix-and-boost-page-cap.md): one `fetchListings` call returns grid + `featuredRail`; the two are disjoint by construction.
- [web-vitals-psi-2026-10-25.md](web-vitals-psi-2026-10-25.md): LCP element is the first Featured-rail photo, preloaded.
- [mobile-cls-header-streaming.md](mobile-cls-header-streaming.md) / [mobile-cls-collapsing-header.md](mobile-cls-collapsing-header.md): reserved-size Suspense fallbacks in `Header.tsx`; any size change must update those numbers.
- [css-performance-strategy.md](css-performance-strategy.md): Tailwind v4 + tokens in `globals.css`, Preflight on, no CSS-in-JS.

## Goal

Make `/` look and feel current (clearer hierarchy, search-first, richer browse entry points,
polished cards, better mobile) **without** losing rankings or Core Web Vitals. Every phase ships
behind a measured before/after; any regression against the budget below blocks the phase.

## Guardrails (non-negotiable)

### SEO
| Must stay | Where |
|---|---|
| `metadata` with `alternates.canonical: "/"`, title/description from `layout.tsx` | `app/page.tsx`, `app/layout.tsx` |
| `page.tsx` stays a Server Component; `"use client"` only on leaf islands | everywhere |
| One H1 (`COPY.homeHeading` on plain `/`, `buildHeading` otherwise) as the first heading | `page.tsx` |
| Grid, Featured rail, `HomeSeoSections` rendered in the initial HTML (no `useEffect` fetch) | — |
| `WebSite`/`SearchAction`, `FAQPage`, `Organization` JSON-LD, FAQ text identical to visible FAQ | `HomeSeoSections`, `packages/types/src/homeContent.ts` |
| Every existing query param still resolves (`?city=<slug>` and legacy `?city=<id>`, `?category`, `?areas`, `?page`, …); no new URLs except real crawlable `<a href>` links to existing routes | `page.tsx` |
| Pagination past last page still 404s | `page.tsx` |
| `robots.ts`, `sitemap.ts` untouched | — |
| India and US copy via `marketCopy()`; nothing market-specific hardcoded | `lib/marketCopy.ts` |

Any new browse entry point (category tiles, city chips) must be a plain `<Link>` to an existing
`/{city}/…` path built by `buildBrowsePath` / `toCitySlug` — never a `?city=<id>` and never a
JS-only click handler, so they also add internal links to the pages that are meant to rank.

### Performance budget (mobile, measured on `https://www.bhavano.com/`, not the apex redirect)
| Metric | Baseline (2026-12-05, see Phase 0) | Budget |
|---|---|---|
| LCP field / lab | 1.9 s / 4.0 s | field ≤ 1.9 s; lab target ≤ 2.5 s |
| CLS field / lab | 0.01 / 0.001 | ≤ 0.02 lab, < 0.1 field |
| INP field | **242 ms (fails CWV)** | must get back under 200 ms; never worse |
| First-party JS on `/` | 16 scripts, 301 KB gzip (998 KB raw) | no increase; target −20 % |
| HTML of plain `/` | 370 KB raw, 48.8 KB gzip | ≤ +5 % |
| CSS | 1 file, 15.3 KB gzip | ≤ 18 KB gzip |

No new runtime dependencies (no animation libraries, carousel libraries, icon packs, or
web fonts beyond the self-hosted Lora + Manrope). Motion is CSS only and respects
`prefers-reduced-motion`.

## Phase 0 — baseline (half a day, no UI change)

1. Production build locally: record `next build` route table for `/` (first-load JS), HTML bytes of
   plain `/`, `/?city=bengaluru`, `/?category=rentLease`.
2. Lighthouse mobile ×3 on a local production server and PSI on `www` (lab + field) — save numbers here.
3. Snapshot what crawlers get: `curl` plain `/` with a Googlebot UA, save the H1/H2/H3 outline, link
   count, JSON-LD blocks. Re-run after every phase and diff — the diff must be intentional.
4. Search Console: export homepage impressions/clicks/avg position (last 28 days) as the SEO baseline.
5. Run `LayoutShiftReporter` / `layout-shift` entries on a phone viewport (Android UA) to confirm 0.

### Phase 0 results (2026-12-05, production `https://www.bhavano.com`)

Measured against production, not a local build: local `/` reads a local BFF/DB, so its HTML and
content would not match what users and Google get. JS bundles are identical either way. The script
(`apps/web/scripts/homepage-baseline.mjs`, Node, no dependencies) fetches each URL with a phone UA and a Googlebot UA and records HTML size,
the H1–H3 outline, canonical, robots, JSON-LD types, link counts and the size of every first-party
script and stylesheet. Re-run the same script after each phase.

**Core Web Vitals, mobile, PageSpeed Insights (Lighthouse 13.6, Moto G Power, slow 4G):**

| | LCP | INP | CLS | FCP | TTFB |
|---|---|---|---|---|---|
| Field (CrUX, 28 days) | 1.9 s | **242 ms — fails CWV** | 0.01 | 1.6 s | 0.9 s |
| Lab (1 run) | 4.0 s | TBT 40 ms | 0.001 | 1.1 s | — |

Lab scores: Performance 87, Accessibility 96 (colour contrast failures), Best Practices 100, SEO 100.
Only one lab run: the keyless PageSpeed API was out of daily quota, so the run went through the
pagespeed.web.dev UI. Do three runs per phase from here on.

- **INP regressed from 159 ms (Oct) to 242 ms**, which is why the page now fails Core Web Vitals.
  The modernization must not add interaction cost, and Phase 1 should fix this before anything visual ships.
- **LCP render delay: 3.44 s of the lab's 4.0 s.** The LCP element is still the first Featured-rail
  photo (`fetchpriority="high"`, preloaded): TTFB 290 ms, load delay 580 ms, download 150 ms, then
  3.44 s before it paints. No fade-in or post-hydration reveal in `ListingCard`/`FeaturedRail*`, and
  fonts use `display: swap`, so the cause needs a DevTools performance trace (likely main-thread
  work from the 300 KB of JS). Phase 1 item.
- PageSpeed insights: unused JS ~370 KiB (mostly GTM/gtag, per the Oct notes), image delivery
  ~64 KiB, render-blocking CSS ~80 ms, legacy JS 14 KiB (Next polyfills), 2 long tasks.
- Own check on a 375×812 Android-UA view (`data-android="1"` set): CLS 0, no layout-shift entries,
  FCP 1.5 s, 1,804 DOM nodes, 529 KB transferred. Third-party hosts at load: GTM, doubleclick,
  google.co.in, Facebook pixel, Ahrefs analytics, jsdelivr, and a `*.a.run.app` host.

**HTML and assets** (phone UA and Googlebot get identical bytes):

| URL | Status | HTML raw / gzip | H1 | Canonical | JSON-LD | Internal links (unique) | `<img>` | Preloaded images |
|---|---|---|---|---|---|---|---|---|
| `/` | 200 | 370 KB / 48.8 KB | 1 | `https://www.bhavano.com` | Organization, WebSite, FAQPage | 151 (95) | 32 | 6 |
| `/?city=bengaluru` | 200 | 375 KB / 56.2 KB | 1 | `https://www.bhavano.com` | Organization | 142 (81) | 28 | 6 |
| `/?category=rentLease` | 200 | 336 KB / 42.7 KB | 1 | `https://www.bhavano.com` | Organization | 104 (62) | 32 | 6 |
| `/us` (after the fix below) | 200 | 172 KB / 27.5 KB | 1 | `https://www.bhavano.com/us/` | Organization, WebSite, FAQPage | 105 (65) | 10 | 2 |

US: title "Bhavano — Homes for Rent and Sale", H1 "Rent, buy and list homes across the United
States", `robots: index, follow`, same 16 scripts / 301 KB gzip and 15.1 KB gzip CSS as India.

Same on all India variants: 16 first-party scripts, 301 KB gzip (998 KB raw); 1 stylesheet
15.3 KB gzip; 21–25 remaining inline `style=` attributes; `robots: index, follow`. Largest chunks
(gzip): 72, 40, 39, 37, 32 KB, then three of ~13 KB.

**Crawler outline of plain `/`** (title, description, H1 must not change; H2s may move but not disappear):
- Title: "Bhavano — Buy, Rent, Plots, Coworking, PG & More"
- Description: "India's home for Buy, Rent, Villas, Plots, Commercial Spaces, Coworking and PG listings —
  browse without login. Every listing is checked before it goes live."
- H1 "Buy, rent and list property across India"; H2 Browse properties by category (H3 Buy, Rent and
  lease) · Browse listings by city · Popular areas · How Bhavano works · Own or manage a property? ·
  Free tools and guides · Frequently asked questions.

**Found along the way:**
- **`https://www.bhavano.com/us` returned HTTP 500 every time — fixed 2026-12-05.** The US API answered
  the homepage's `GET /listings` with 503 "Database schema is out of date" (Prisma P2021/P2022) while
  every other call was 200, so only the homepage broke (`/us/about` was fine). The US `bff` image
  `20261205143336_2ccd383f` had been deployed about 30 minutes earlier without its migration, and
  `20261205090000_add_listing_preview_only` (adds `Listing.previewOnly BOOLEAN NOT NULL DEFAULT
  false`) was pending. Ran `prisma migrate deploy` in the US `bff` container (the same step
  `scripts/deploy-from-registry.ps1` runs unless `-SkipMigrate`); `/us` and `/us?category=rentLease`
  are 200 since. The 500 page carried `noindex`, but the working page is `index, follow`, so the
  outage was on an indexable URL. Lesson: when a deploy includes a new migration, don't pass
  `-SkipMigrate`, and check `/us` (not only `/us/about`) after a US deploy.
- **Category tabs (All, Buy, Rent & Lease, PG, Coworking) are `<button>`s, not links**, so crawlers
  don't follow them. The homepage SEO sections already link the browse pages, so this is not a loss,
  but Phase 3 can turn them into `<Link>`s to the `/{transaction}` browse pages for extra internal
  links (check with the `city-first-seo-url-hierarchy` decisions first).
- **Not done:** Search Console baseline (homepage impressions, clicks, position for the last 28
  days) needs the account owner's export; add it here before Phase 3 ships.

## Phase 1 — performance headroom first (pays for the visual work)

Do this before adding anything visible, so the redesign spends budget it has earned.

0. **First, the two baseline problems:** find out why field INP rose to 242 ms (DevTools
   performance trace of tapping a tab, Filters, a card's favourite and Search on a throttled phone
   profile, plus GTM's own handlers) and why the LCP image waits 3.4 s to paint after it has loaded.
   Both block Core Web Vitals today, independent of any redesign.

   **Done 2026-12-05 (INP):** the likely cause is the 1 Nov tracking deferral, which loaded GTM + Meta
   Pixel (~780 KiB) on the visitor's first tap/scroll, so that work landed on their first
   interactions; the INP rise covers exactly the window after it. GTM/Pixel now load after the
   page's `load` event when the browser is idle (see `defer-tracking-scripts.md`, 2026-12-05
   update). `InteractionReporter` + `/api/web-vitals/inp` log the slowest real interaction and the
   scripts running during it, to confirm (see `layout-shift-reporter.md`). A desktop browser can't
   reproduce it (16 cores, no slow frames), so field data is the only proof: re-check PageSpeed field
   INP about 28 days after deploy, and the `[inp]` log lines within days.

   **LCP render delay: still open.** Not reproducible in the browser pane (it doesn't report LCP while
   hidden). The lab LCP (4.0 s) sits next to the old 3.5 s GTM timer, so re-run PageSpeed after the
   tracking change ships before tracing further.
1. **Split `ListingCard` into a server shell + client islands.** Today the whole card is
   `"use client"` (401 lines: image, title, price, badges, links all hydrate). Make the card a Server
   Component; keep only `FavouriteButton`, `RevealContactButton`, `ShareButton` as small client
   islands that receive the listing id/state as props. Biggest single cut to hydration cost and INP
   on the grid (12 cards + up to 10 rail cards). Same treatment for `FeaturedRail` (scroller stays the
   only client piece — `FeaturedRailScroller`).
2. **`content-visibility: auto`** with a measured `contain-intrinsic-size` on `HomeSeoSections` and
   `Footer` (below the fold, long). Content stays in the DOM, so crawlers and Ctrl-F still see it.
3. **Image sizing:** check `sizes` on card images matches the real grid tracks (`min(340px,100%)`),
   so phones don't download desktop widths; keep the first rail image `preload`, next two `eager`.
4. **Parallelize server fetches** in `page.tsx`: `resolvePopularSearches`,
   `fetchPublishedAreaOverviewLinks`, `fetchPlanPricing` currently run after `fetchListings`
   sequentially; start them in the same `Promise.all` where inputs allow (TTFB is 1.0 s).
5. Optionally try `experimental.inlineCss` only if FCP is still the weak metric after the above
   (trade-off already noted in the PSI doc).

Exit: first-load JS down, LCP/INP no worse, crawler snapshot identical.

### Phase 1 results (2026-12-05)

Measured with `apps/web/scripts/homepage-baseline.mjs` against production and a local production
build pointed at the production API (same data), back to back.

- **Item 1, `ListingCard` split: tried and reverted.** Card made server-renderable (no
  `"use client"`, still usable from `GuestFavourites`) with the photo cycle, favourite, like count
  and Message/Contact as client islands sharing a context. Result on plain `/`: HTML 373 → 531 KB
  raw, **48.9 → 58.6 KB gzip (+20 %)**, first-party JS −1 KB. Server-rendered children passed through
  a client wrapper go to the browser twice (HTML + the RSC element tree), which is far more verbose
  than the compact `ListingCardDto` the client card is built from; and the favourite button needs the
  full DTO anyway (a guest save stores it), so the DTO stays in the payload too. Fails the +5 % HTML
  budget for no JS gain. Don't retry this shape; a real win would need cards whose interactive parts
  don't need the whole DTO, or a different guest-save design.
- **Item 2, `content-visibility`: dropped.** On a 375 px view the SEO sections are 130 of ~1,800 DOM
  nodes (the Featured rail is 588, the grid 621), so there is little rendering to skip, and a
  placeholder height risks layout shift on a page with a CLS history.
- **Item 3, image sizing: done.** Rail cards are 250 px (phone) / 290 px wide but used
  `sizes="(max-width: 768px) 100vw, 400px"`, so phones fetched a full-screen-wide photo, LCP image
  included. `FeaturedRail` now passes `(max-width: 639px) 250px, 290px` (new `imageSizes` prop on
  `ListingCard`). At 2× DPR: 750w → 640w (photos here are small, ~13–14 KB either way); at 3× DPR
  1200w → 828w.
- **Fade-in on first-screen cards: removed.** Every card animated from `opacity: 0`
  (`animate-[fadein_0.4s]`), including the LCP card; an image at opacity 0 doesn't count as painted
  for LCP until it shows. Cards with `imageLoading` (the first three rail cards) no longer fade; the
  rest still do.
- **Item 4, parallel fetches: done.** Listings, areas + area counts, popular searches, ad-landing
  pricing and the popular-areas lookup now run in one `Promise.all` after cities/session, instead of
  four sequential rounds. Server timing locally is too noisy to quote; judge by field TTFB.
- **Checks:** gzip HTML 49.0 → 49.1 KB (+0.2 %), JS unchanged, title/description/headings/JSON-LD/
  robots/links identical to production on `/`, `/?city=bengaluru`, `/?category=rentLease`; CLS 0 at
  375 px; logged-out favourite still saves on the device.
- **Still open:** LCP render delay (re-run PageSpeed now that tracking loads after page load) and
  item 5. *Render delay since fixed: see "PageSpeed after Phases 1–2" below.*

## Phase 2 — design foundation (tokens, not components)

- Refresh tokens in `globals.css` (light + `data-theme="dark"`): a slightly larger type scale,
  spacing scale, radius (cards 12–16 px), elevation (2–3 shadow levels), one accent for CTAs, and
  surface tints for section bands. Map through `@theme inline` so existing utilities pick them up.
- Keep Lora for headings and Manrope for body — no new font files (font changes shift layout and
  cost LCP).
- Check contrast (WCAG AA) for every token pair in both themes.
- Ship as its own PR: it restyles the whole app at once, so review `/`, a browse page, a listing
  detail and `/post` in both themes before merging.

### Phase 2 results (2026-12-05)

Tokens only, no component restructuring. All in `globals.css`, mapped through `@theme inline`:

- **Contrast fixes (WCAG AA):**

  | Pair | Before | After |
  | --- | --- | --- |
  | Light `--muted` (`#8a8478` → `#6b665b`) on bg and surfaces | 3.1–3.7:1 | 4.8–5.7:1 |
  | Gold used as text (new `--gold-ink`: `#80622a` light, `#d9b36b` dark) | 2.3:1 | 4.8–5.7:1 |
  | Dark-theme danger text (was the light `#b3413a`; now `#e8867c`) | 3.0:1 | 5.9–7.2:1 |
  | `--on-gold` on gold (light / dark) | n/a | 5.5 / 6.7:1 |
  | Danger on `--danger-soft` (light / dark) | n/a | 5.1 / 6.4:1 |

  Gold stays as is for icons, borders and fills (3:1 is enough there). Only gold *words* moved to
  `text-gold-ink`.
- **New colour tokens:** `gold-ink`, `on-gold`, `danger`, `danger-soft`, `on-danger`, each with a
  dark value. Replaced every hard-coded `#b3413a` (92 class uses plus 2 inline styles),
  `#fdf1f0` (3) and `#3a2e0f` (3) across 48 components, so danger states now theme correctly in dark mode.
- **Type scale:** `text-2xs` 11, `text-meta` 13, `text-body` 15, `text-title` 19, `text-display`
  26 (px, with line heights). Defined only: the app uses ~20 distinct arbitrary sizes (13 px is the
  most common), and mass-replacing them would restyle every page at once. Components adopt the scale
  as they are reworked in Phases 3–5.
- **Elevation:** `shadow-card`, `shadow-raised`, `shadow-overlay`, `shadow-featured` replace the
  arbitrary shadows they matched (19 uses swapped; identical values, no visual change).
- Fonts unchanged (Lora / Manrope). Spacing and radius scales were not changed: the existing
  Tailwind defaults already cover them.
- **Reviewed:** `/` (light and dark), `/bengaluru`, a listing detail and `/post` against the
  production API. Only visible change is the darker muted text and readable dark-theme error states.
- **Measured (prod build vs production):** CSS +55 B gzip (15 278 → 15 333), HTML marginally
  smaller, JS unchanged. Title, description, canonical, headings, JSON-LD and links identical.
  Typecheck clean, 396 tests pass; `lint` shows the same 4 react-hooks errors that already exist
  on master.
- Shipped in PR #203, deployed to India and US 2026-12-05 (`sha-2e11ffbb`).

### PageSpeed after Phases 1–2 (2026-12-05, `/`, Lighthouse 13.6)

Keyless API still out of quota, so via pagespeed.web.dev. A second mobile run a minute later
returned the cached report (identical to the millisecond), so this is effectively one run.

| | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | SI |
|---|---|---|---|---|---|---|---|---|---|
| Mobile, Phase 0 | 87 | 96 | 100 | 100 | 1.1 s | 4.0 s | 40 ms | 0.001 | — |
| Mobile, now | 90 | **100** | 100 | 100 | 1.1 s | **3.4 s** | 130 ms | 0.001 | 2.5 s |
| Desktop, now (no Phase 0 run) | 77 | 100 | 100 | 100 | 0.3 s | 0.4 s | **550 ms** | 0 | 0.9 s |

- **LCP render delay fixed: 3.44 s → 20 ms.** Mobile LCP breakdown is now TTFB 280 ms, load delay
  540 ms, load 1,090 ms, render delay 20 ms. The phone no longer waits on main-thread work to paint
  the first Featured photo; what is left is the photo download itself (Phase 3/4 territory: smaller
  first image, or a server-rendered hero).
- **Accessibility 96 → 100:** the colour-contrast failures are gone.
- **Desktop TBT 550 ms (score 77) is third-party:** of 1.3 s JS CPU, GTM/gtag 642 ms and the Meta
  Pixel 278 ms; first-party 815 ms (main chunk 425 ms). On a fast desktop the page reaches `load`
  almost at once, so the after-idle tracking scripts still run inside Lighthouse's blocking window.
  Mobile TBT rose 40 → 130 ms for the same reason. Lab-only so far: real users are judged by INP,
  which the Phase 1 reporter now logs (`[inp]` lines in Loki). Options if field INP doesn't recover:
  delay tracking until first interaction or a longer idle, or trim GTM tags (two gtag configs plus
  `gtm.js`). 2026-12-06: trim steps written in
  [gtm-container-trim.md](gtm-container-trim.md) (first-interaction loading ruled out: it is what
  raised field INP to 242 ms).
- Field data (CrUX, 28 days) unchanged so far: LCP 1.9 s, INP 242 ms, CLS 0.01. Re-check from
  about 2026-12-19, when half the window postdates the fixes.

## Phase 3 — above-the-fold redesign (highest risk, smallest scope)

Target layout on plain `/` (filtered views keep today's compact layout and their own H1):

```
[Header (unchanged height) + CategoryTabs]
[Hero band: H1 · one-line intro · prominent search (existing SearchBar) · city chips]
[Featured rail]            ← stays the LCP element
[Filters button] [Grid]
```

- **Hero band** is server-rendered text plus the existing `SearchBar` island; it must have a fixed
  height at each breakpoint so the rail below it never moves. No background image or video (it
  would become the LCP element and add bytes); use a CSS gradient/tint from the new tokens.
- **City chips:** the popular cities as `<Link href="/{citySlug}">` — real links, server-rendered,
  horizontally scrollable on phones with CSS scroll-snap.
- Do not push the Featured rail's first image below the fold on a 375×812 phone; verify LCP element
  and its preload are unchanged.
- If `Header` or `CategoryTabs` sizes change at all, update the reserved fallback sizes in
  `Header.tsx` (see the CLS doc) in the same PR.
- The ad-landing card (`AdLandingCard`) and Diwali banner keep their positions and behaviour.

### Phase 3 results (2026-12-05)

New server component `components/home/HomeHero.tsx`, rendered by `app/page.tsx` on the plain `/`
only (`isPlainRoot`); filtered views keep the old H1 + intro unchanged.

- **Band:** token tint (`--trellis-body` over a `surface → surface-alt` gradient), no image. Edge to
  edge on phones directly under the header (`main` drops its top padding there), a rounded card
  from `sm` up. H1 text is unchanged (`COPY.homeHeading`); 26 px on phones, 32 px from `sm`.
- **Search: phones only.** From `sm` up the header already shows the full `SearchBar`, so a second
  field would just repeat it. On phones the header only has a search icon, so the hero adds a
  full-width `SearchBar` (same component, same props as the header's). Its `Suspense` fallback
  reserves the measured 50 px. No new JS: `SearchBar` was already in the page bundle.
- **City chips:** the popular cities (`isPopular`, 11 in India) as `<Link>`s to
  `buildBrowsePath({ cityName })` (e.g. `/bengaluru`), server-rendered in a `<nav aria-label="Popular
  cities">`. One fixed-height row at every width, scrolling sideways with scroll-snap on phones;
  `scroll-px-4` is needed or snapping pulls the first chip flush to the screen edge.
- **Ad landings** (`gclid` / `utm_medium=cpc`): no search field and no chips, only H1 + intro, so
  the ad card sits where it did (146 px below the header vs 156 px before). Crawlers never carry
  the ad params, so they always get the full hero.
- `Header` and `CategoryTabs` are untouched, so the reserved fallback sizes in `Header.tsx` stand.
  The Diwali banner keeps its slot right after the H1 block.
- **Measured** (production build against the production API, 375 × 812):
  - LCP element unchanged (first Featured photo, `fetchpriority="high"`, preloaded); it moves from
    378 px to 481 px from the top, still fully above the fold (bottom at 681 px). Desktop
    1280 × 800: top at 487 px.
  - CLS 0 on `/` and on the ad-landing view.
  - `/`: title, description, robots, canonical, headings and JSON-LD identical to production;
    +11 internal links (the chips). HTML gzip 49.6 → 49.0 KB (listings differ between runs; no
    growth), CSS +180 B gzip, first-party JS +168 B gzip.
  - `/?city=bengaluru`, `/?category=rentLease`: unchanged apart from the shared CSS/JS.
  - Hero search on a phone: "2bhk in bengaluru" → `/bengaluru/buy/apartment/2bhk`.
  - Light and dark checked at 375 px and 1280 px. Typecheck clean, 396 unit tests pass.
- `/us` could not be checked locally (the local build is the India market); checked live after the
  deploy: US heading and phone search, 15 city links (`/us/atlanta-ga` … `/us/washington-dc`), CLS 0.

## Phase 4 — cards and grid polish

- Card: larger image with consistent aspect ratio (fixed `aspect-[4/3]` box so images never shift),
  price as the primary line, location + key facts (BHK, area, furnishing) as a compact row,
  "Featured"/"Owner" badges as pills, favourite on the image corner.
- Hover/focus: CSS transforms only (`transform`, `box-shadow`), no layout properties; focus-visible
  rings for keyboard users.
- Skeletons only for client-side transitions (e.g. `loading.tsx` on filter navigations) — the
  first load is server-rendered and never shows a skeleton.
- Empty and "pick an area" states restyled with the same tokens.

### Phase 4 results (2026-12-05)

Most of the card list was already true before this phase: price is the first line (Lora, green),
location and posted-by share a row, specs (BHK, area, furnishing) are a compact row, and
favourite/share sit on the photo's corner. What changed, all in `ListingCard`, `ListingGrid` and
`PickAnAreaNotice` (so favourites, agent pages and nearby listings get it too):

- **Photo box `aspect-[4/3]`** instead of a fixed 200 px. The height is reserved from the width
  before the photo arrives, so no shift. Phone grid card 341 × 256 (was 341 × 200, a letterbox);
  desktop grid ~382 × 286; rail card 247 × 186 (was 250 × 200). `sizes` is width-based and
  unchanged, so the same photo file is downloaded. The rail's first photo is still the LCP element,
  preloaded, at the same position (481 px on 375 × 812).
- **Badges as pills** (`rounded-full`, `text-2xs`): category tag, Featured, Quick responder, and the
  price qualifier.
- **Hover:** photo zooms 3 % inside its clipped box (`transform` only, `motion-safe`, `sm` and up,
  hover-capable devices only). The card itself still does not lift or scale: the existing decision
  in `ListingCard` stands (a moving card jostles its neighbours in a tight grid).
- **Keyboard focus:** `has-[:focus-visible]:ring-2 ring-green ring-offset-2` on the card. Needed
  because the photo link is an overlay clipped by `overflow-hidden`, so its own outline was cut
  off. `:focus-visible` rather than `focus-within`, so mouse clicks leave no ring. Checked with a
  real Tab key press.
- **Empty and pick-an-area states:** same card treatment (rounded-2xl, `shadow-card`, `text-title`
  heading, `text-text-soft` body). The plain "no listings" line is now a heading plus a hint. The
  requirement prompt (the usual zero-results state on the home page) is unchanged.
- **Skeletons: not added.** The home page is the root segment, so a `loading.tsx` would sit at
  `app/loading.tsx`, wrap every route, and be streamed as the first paint of a normal page load
  (Next sends the fallback in the shell before the dynamic page resolves). That breaks the "first
  load never shows a skeleton" rule above and risks LCP/CLS. A pending state for filter
  navigations would need `useTransition` threaded through `FilterProvider`; left for later if
  filter changes feel slow in field data.
- **Measured** (production build vs production, `/`, `/?city=bengaluru`, `/?category=rentLease`):
  titles, descriptions, headings, JSON-LD, links, images and image preloads identical; CSS +230 B
  gzip, first-party JS +250 B gzip (class strings), HTML gzip not larger. CLS 0 on a phone
  including after scrolling the whole grid. Light and dark checked at 375 px and 1280 px.
  396 unit tests pass.

## Phase 5 — below-the-fold SEO sections, restyled not removed

- `HomeSeoSections` gets a modern layout: category tiles with icons (inline SVG via existing `Icon`,
  no icon library), city grid, "How it works" as numbered cards, tools/guides as cards.
- FAQ becomes a native `<details>/<summary>` accordion: no JS, answers stay in the HTML, and the
  text stays identical to the `FAQPage` JSON-LD (both read `homeFaqs`).
- Heading levels kept (H2 per section, H3 per item); no section dropped; links stay `<a href>`.
- Any trust/stat strip uses only numbers computed from live data (existing rule).

### Phase 5 results (2026-12-05)

`HomeSeoSections` restyled in place; nothing added, dropped or reordered. Same H2s and the two H3s,
the same 47 links in the same order with the same anchor text, the same visible text.

- **Categories:** each link is a tile (48 px tap target) with a category icon from the existing
  set (`catApartment`, `catHouse`, … ; US-only categories map to the nearest shape). One column
  below 420 px, two, then three from `lg`.
- **Cities:** a grid of tiles, no icon (eleven identical pins would only add bytes). "See all
  cities" is a dashed tile at the end.
- **How it works:** numbered cards. The digit in the green circle is CSS generated content
  (`before:content-[attr(data-n)]`), so the page text stays "STEP 1 …" rather than "1STEP 1".
- **Owner call to action:** a tinted band (same token treatment as the hero), bigger button.
- **Tools** as tiles, **guides** as a stacked list card (long titles read better as rows).
- **FAQ:** native `<details>`/`<summary>`, first item open, no JS. Answers stay in the HTML, and
  the visible questions and answers were checked string-for-string against the `FAQPage` JSON-LD
  (both from `homeFaqs`). The open/closed arrow is a CSS border chevron, not an SVG per row.
- No trust/stat strip added (none existed; nothing to compute it from yet).
- **Bytes, and what it took to stay in budget.** As first written with utility classes and an
  icon on every tile, the plain `/` HTML grew 4 KB gzip (+8 %, over the +5 % budget): the markup
  ships twice (HTML and RSC payload) and long class strings repeated ~45 times. Fixes: the repeated
  styles became named classes in `globals.css` (`.home-tile`, `.home-tile-icon`, `.home-row`,
  `.home-faq`), icons kept only on the category tiles (the plan's ask), the icon badge styled on
  the `<svg>` itself instead of a wrapper. Result, measured side by side with production:
  HTML gzip 49.7 → 51.4 KB (+1.64 KB, +3.3 %), CSS 15.7 → 16.6 KB gzip (budget ≤ 18), first-party
  JS +0.16 KB gzip. Note for the budget table: production's own HTML has drifted from the 48.8 KB
  baseline to 49.7 KB with listing data, so 51.4 KB is 0.15 KB above "48.8 + 5 %" in absolute
  terms; the code-attributable growth across Phases 1–5 is about +3.5 % (Phase 1 +0.2 %, Phases
  3–4 none measurable, Phase 5 +3.3 %). Re-baseline before Phase 6 adds anything.
- **Checked:** headings, JSON-LD, links and visible text identical to production as Googlebot;
  FAQ text equals the JSON-LD; CLS 0 and no horizontal overflow on a 375 px phone after scrolling
  to the bottom; light and dark at 375 and 1280 px; filtered views (`/?city=…`, `/?category=…`)
  unaffected since the sections render on plain `/` only. 396 unit tests pass.

## Phase 6 — motion and finish

- Subtle entrance on below-fold sections via CSS scroll-driven animation or `@starting-style`,
  disabled under `prefers-reduced-motion`; nothing animates above the fold on first paint.
- Consider React/Next view transitions between `/` and `/{city}` only if it adds no JS to the
  first load; otherwise skip.

### Phase 6 results (2026-12-06)

- **Re-baseline first** (production, 2026-12-06, mobile UA): plain `/` HTML 425.8 KB raw,
  **52.0 KB gzip** (listing data keeps drifting it up: 48.8 → 49.7 → 52.0 KB with no code change
  between the last two), CSS 16.6 KB gzip, first-party JS 301.9 KB gzip, 16 scripts. Phase 6 is
  measured against these numbers.
- **Built:** the seven sections in `HomeSeoSections` fade and rise 16 px as they scroll in. One
  class on the wrapper (`home-sections`) and one rule in `globals.css`:
  `animation: home-rise` on `.home-sections > section` with `animation-timeline: view()`. Only
  `opacity` and `transform` animate, so nothing shifts layout. Gated three ways: `@supports
  (animation-timeline: view())` (Safari and Firefox without view timelines get the static page,
  no fallback JS), `prefers-reduced-motion: no-preference`, and `screen` (print is static).
  `@starting-style` was not needed: it animates on insertion, which here would be first paint.
- **Range is a fixed distance:** first tried `entry 0% entry 70%`, but entry lasts until a
  section's bottom edge is on screen, so the 986 px category section was still at 92 % opacity
  with its top 289 px into a 375×812 viewport. Now `entry 0% entry 160px`: fully opaque once a
  section's top is 160 px into the viewport, whatever its height.
- **Nothing animates above the fold:** the first animated section starts 3255 px down at
  1280×800 and about 7000 px down on a phone. A section already on screen when the page loads (or
  restored mid-page) sits past its range and is fully opaque, measured. Googlebot renders with a
  tall viewport, so its snapshot shows the sections at full opacity, and the text is in the HTML
  either way.
- **View transitions: skipped.** Cross-document `@view-transition` only applies to full page
  loads, while `/` → `/{city}` is a client-side Next navigation; React's `<ViewTransition>` with
  Next's `experimental.viewTransition` changes the client router, so it adds JS to every route.
  Both fail the "no JS on the first load" condition.
- **Measured against production** (local build vs `www.bhavano.com`): titles, headings, JSON-LD
  and links identical as mobile and Googlebot on `/`, `/?city=bengaluru`, `/?category=rentLease`
  (canonical differs only by the local site URL). CSS 16.6 → 16.7 KB gzip (+85 B), HTML +14 B per
  copy of the class, JS +0.16 KB gzip (the same build-to-build difference seen in Phase 5, no
  code change). CLS 0 scrolling the whole page on a 375 px phone, no horizontal overflow; 396 unit
  tests pass.

### Field check (2026-12-19)

PageSpeed Insights (web UI, Lighthouse 13.8), `https://www.bhavano.com/`, URL-level CrUX data,
28 days. Fewer than half of those days are after the 2026-12-05 INP fix.

| Field, mobile | Baseline (2026-12-05) | Now | Budget | Result |
|---|---|---|---|---|
| INP | 242 ms | **225 ms** | < 200 ms | **fail** (improved) |
| LCP | 1.9 s | 1.8 s | ≤ 1.9 s | pass |
| CLS | 0.01 | 0.01 | < 0.1 | pass |
| FCP / TTFB | 1.6 s / 0.9 s | 1.6 s / 0.8 s | — | — |

- Mobile origin-wide: INP 214 ms, LCP 1.9 s, CLS 0, FCP 1.6 s, TTFB 0.9 s (also fails on INP).
- Desktop passes: URL LCP 1.5 s, INP 94 ms, CLS 0.02, FCP 1.4 s, TTFB 0.6 s; origin 1.6 s, 103 ms,
  0.02, 1.3 s, 0.8 s.
- Lab (one run): mobile 96, LCP 1.3 s, TBT 210 ms; desktop 97, LCP 0.3 s, TBT 50 ms (550 ms before
  the [GTM trim](gtm-container-trim.md)).
- INP is falling (242 → 240 on 12-06 → 225 ms) but is not yet under 200 ms. Next: read the `[inp]`
  lines in Loki to find which interaction and script is slow on phones, and re-check field data
  from about 2027-01-03, when the whole window is after the fix. Delaying tracking to first
  interaction stays ruled out.

## Verification per phase (definition of done)

1. Lighthouse mobile ×3 + PSI lab within budget; `next build` first-load JS for `/` within budget.
2. CLS 0 on phone viewport with Android UA (layout-shift entries), light and dark theme.
3. Crawler snapshot diff: same H1, canonical, JSON-LD blocks, FAQ text; heading outline and internal
   links only changed where the phase says so.
4. Rich Results Test passes for `FAQPage` and `WebSite` on the deployed page.
5. Both markets render (India and US copy), plain `/` and a filtered view, logged in and logged out.
6. After deploy: watch Search Console homepage clicks/position and CrUX for 28 days (field data
   lags); keep each phase in its own PR so a regression can be reverted alone.

## Rollout

One PR per phase, in order 0 → 1 → 2 → 3 → 4 → 5 → 6. Phases 4 and 5 are independent of each other
and can run in parallel once Phase 2 lands. Phase 3 is the only one that changes the first screen
and goes last among the visible changes if the team wants lower risk first (2 → 4 → 5 → 3).

## Open questions

- Hero band on filtered views too, or plain `/` only? (Proposed: plain `/` only — filtered views are
  task-focused and their H1 already describes the result.)
- Does the mobile app's home (`HomeExploreFooter`) adopt the same tokens/visual language now or later?
- Is there a design reference (Figma, competitor screenshots) the visual direction should follow?
