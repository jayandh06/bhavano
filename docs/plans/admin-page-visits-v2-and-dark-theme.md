# Admin: Page visits enhancements + dark theme (plan, 2026-12-05)

**Status: Part A (dark theme) built 2026-12-05; Part B (Page visits) not started.** Asked for: "enhance the Page
visits in admin, make admin support dark theme". The owner chose dark theme first.
Admin is authenticated and `robots: noindex`, so neither part has SEO impact.

Related docs this builds on (read before changing these areas): `admin-page-visit-highlights.md` (row colours/badges),
`page-visits-one-row-per-user-per-day.md` (grouping), `page-visit-query-strings.md` (trail filters),
`admin-page-visits-campaign-adgroup-names.md`, `analytics-bot-filtering-and-attribution.md` (Traffic filter),
`admin-lazy-loaded-lists.md`, `admin-numbered-pagination.md`.

---

## Part A — Dark theme

### As built (2026-12-05)
- **Tokens** in `apps/admin/src/app/globals.css`: the dark set lives under `:root[data-theme="dark"]` and again
  under `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }`, because CSS can't share one block.
  New tokens: `--green-fill`, `--on-danger`, `--shadow`, and `--hl-{active,purchased,featured,featured-past,ad,requirement}-{tint,edge}`.
  Light values are unchanged, so light mode looks the same apart from the near-identical reds becoming one `--danger`.
- **`--green-fill`**: all 53 `background: var(--green)` uses were switched to it. Exceptions: the two unread dots and
  the feedback star bars stay `--green`, because they're accents, not fills behind text.
- **Row highlights**: `RowHighlights.tsx` reads the `--hl-*` tokens.
- **Sweep**: literal reds → `var(--danger)`, white on danger buttons → `var(--on-danger)`, popover shadows →
  `var(--shadow)`, `var(--gold, #b8860b)` → `var(--gold)` (the fallback never applied).
- **Choice**: `admin_theme` cookie (`system` | `light` | `dark`; missing means `system`). `src/lib/theme.ts` holds the
  helpers. `layout.tsx` (now `async`, reads `cookies()`) sets `<html data-theme>`, or leaves it off for system.
  `ThemeToggle.tsx` is a client leaf in `AdminNav` beside Logout and cycles System → Light → Dark without a reload.
  It isn't shown on `/login` (no nav there); login follows the cookie or the device.
- **Guard**: `src/lib/noHardcodedColours.test.ts` fails on any hex or coloured `rgb()/rgba()` in `src/**/*.ts(x)`.
  It allows translucent black (shadows and backdrops) and the allowlisted `GoogleIcon.tsx` and `RotatablePhotoGrid.tsx`.
- **Defaults chosen** (the open question wasn't answered): follow the system. Contrast values weren't measured with a
  tool; they were picked by eye.
- **Checked**: tests, typecheck and lint pass. In the browser: the login page in light and dark, the server-sent
  attribute for each cookie value, Light overriding a dark device, and (signed in, dark) Page visits with an expanded
  trail, all six highlight colours (previewed on real rows, since local data had none), Listings, Users, a settings
  form, and the toggle cycling live. The dark "Purchased" tint was raised from 0.08 to 0.12 after that pass, because it
  barely stood out from a plain row.

### Plan as proposed

### What's there today (checked)
- No Tailwind or CSS framework: `apps/admin/src/app/globals.css` (333 lines) defines 11 tokens on `:root`
  (`--bg`, `--surface`, `--surface-alt`, `--border`, `--text`, `--text-soft`, `--muted`, `--green`, `--on-green`,
  `--gold`, `--danger`), and nearly all styling is inline `style={{…}}` reading those tokens
  (~430 `color: var(--muted)`, ~190 `background: var(--surface)`, etc.).
- About 20 files still hardcode colours (~60 occurrences). The biggest: `RowHighlights.tsx` (row tints and edges),
  `OutreachContactsList.tsx`, `RotatablePhotoGrid.tsx`, plus ~10 places with a literal `#b3413a` (that's `--danger`)
  and `#fff` text on coloured buttons. `GoogleIcon.tsx` brand colours stay as they are.
- `--green` does two jobs: link/accent **text** (`color: var(--green)`, ~60 uses) and a **filled** background
  under `--on-green` (~47 uses). The dark green that reads well on cream won't read on a dark background, so in
  dark mode these two jobs need different values.

### Approach
1. **Tokens.** Keep the token names (so the ~1,000 inline uses don't change) and add a dark set:
   ```css
   :root { color-scheme: light; /* current values */ }
   :root[data-theme="dark"] {
     color-scheme: dark;
     --bg: #121412; --surface: #1b1e1b; --surface-alt: #232723; --border: #343a34;
     --text: #ece8df; --text-soft: #c9c4b8; --muted: #8f8a7f;
     --green: #7fc4a6;      /* accent as text/links: light enough on dark */
     --green-fill: #1f5a45; /* accent as a background */
     --on-green: #eef4ef;
     --gold: #d8b46c; --danger: #e0776f;
     --shadow: rgba(0,0,0,.5);
   }
   ```
   Add `--green-fill` (light value = today's `#0b3d2e`), then change the ~47 `background: var(--green)` uses to
   `var(--green-fill)`. It's a mechanical change, and the codemod just has to match `background: "var(--green)"`.
   `color-scheme` makes native controls (date inputs, selects, scrollbars) follow the theme without extra work.
   Final values get a contrast check (WCAG AA 4.5:1 for `--muted` on `--surface` and `--surface-alt`).
2. **Highlight colours.** Move `RowHighlights.tsx`'s tint/edge values to tokens
   (`--hl-active-tint`, `--hl-active-edge`, …) with dark variants. On dark, tints need higher alpha and lighter edges.
   This matters most for Page visits, since the row colours are the screen's main signal.
3. **Sweep the leftovers.** Replace the literal `#b3413a`, `#c0392b` and `#c0554b` with `var(--danger)`, and `#fff`
   on filled buttons with `var(--on-green)` or a new `--on-danger`. Change the `rgba(0,0,0,.14)` popover shadows in
   globals.css to `var(--shadow)`. Then add a lint guard: a small vitest that greps `src/**/*.tsx` for hex/rgba literals
   outside an allowlist (`GoogleIcon.tsx`), so new hardcoded colours fail CI.
4. **Choosing the theme: System / Light / Dark.**
   - Store the choice in an `admin_theme` cookie (no DB field needed, since this is per browser).
   - Read the cookie in `layout.tsx` with `cookies()` and render `<html data-theme=…>` on the server. If it's
     `system`, render no attribute. A `prefers-color-scheme: dark` media block applies the dark tokens to
     `:root:not([data-theme="light"])`, so there's no flash and no inline script.
   - Put a toggle at the bottom of `AdminNav` as a tiny client leaf: it sets the cookie and flips the attribute
     without a reload. Only that leaf is `"use client"`.
   - Note: `cookies()` in the root layout makes every admin route dynamic. They're all authenticated, so they're
     already dynamic in practice. Confirm `next build` output shows no change in static/dynamic.
5. **Check each screen** in both themes in the browser pane: dashboard, Page visits (with highlights and an open
   trail), Listings, a listing detail page with photos, Users, Outreach, Settings, and the login page.

**Size:** about 1 day. The token work is small; most of the time goes to the sweep and the visual pass.

---

## Part B — Page visits enhancements

Today `/page-visits` is a 17-column table (`page.tsx` 517 lines + `PageVisitsTable.tsx` 388) with a filter bar,
per-column header filters, highlights, grouping modes, an expandable trail and pagination. It's capable but dense.
What's missing is **the summary**: you can only read it row by row. The proposed items are ordered by value per effort.
**Pick which ones to build.**

### As built (2026-12-05): B4, B3, B5, B1

Built in the suggested order. B2 and B6 followed in a second batch, B8 in a third and B7 in a fourth (below).

- **B3 column chooser:** this uses `?cols=` in the URL, the same shape as the Listings table, **not**
  localStorage or CSS as proposed below. That way the choice is shareable, is remembered with the other filters,
  and needs no client JS.
  - The registry lives in `apps/admin/src/lib/pageVisitColumns.ts` (`PAGE_VISIT_COLUMNS`). Its keys are a public
    URL shape: renaming one drops it from saved links.
  - **Shown by default:** Last active (locked), User, Email, Mobile, Pages, Device, Source, Medium, Campaign, Ad group,
    Landing path and City. Email, Mobile and Ad group were hidden at first and made default on 2026-12-05 at the owner's
    request: hidden, they read as "the US admin doesn't show email or phone".
  - **Hidden by default:** UTM campaign, gclid, IP, Region and Country.
  - An unknown or empty `cols` falls back to the defaults. No `cols` param is written when the choice equals the
    defaults.
  - A hidden column's filter still applies. It is carried as a hidden input so Apply keeps it, and it appears as a chip.
  - The UI is `ColumnChooser` in `PageVisitsControls.tsx`: a `<details>` dropdown of links.
- **B4 sticky header and column:** the table sits in a scroll box (`.pv-table-scroll`, `max-height: calc(100vh - 90px)`).
  - The whole `thead` is sticky, so both header rows stick, including the filter row.
  - The "Last active" column is sticky on the left (`.pv-sticky-col`, in `globals.css`).
  - The sticky cell paints `--row-tint` over `--surface`, so highlighted rows keep their tint, and the highlight edge
    is drawn with an inset shadow. `RowHighlights.tsx` gains `rowHighlightVars()` for this.
  - `border-collapse` stays `collapse`, because the row dividers are drawn on the `tr`.
- **B5 filter chips:** `activeFilterChips()` builds one chip per filter that is on, each with a remove link.
  - Removing a chip also drops the params that depend on it: Campaign drops `adGroupId`, Device drops `os`, and User
    drops `userLabel`.
  - Traffic shows as a chip only when it differs from the screen's default. The date range and the sort are never chips.
  - A link left with no params at all gets `__clearFilters=1`. A bare `/page-visits` would otherwise restore the
    remembered filters.
- **B1 summary strip:** `GET /admin/page-visits/summary` (`AdminService.pageVisitSummary`) takes the same
  `ListPageVisitsDto` filters as the list.
  - The where-building was extracted from `listPageVisits` into `pageVisitWhere(query, { withHighlight })`, so the
    list and the summary can't drift apart.
  - The highlight counts use the filters *without* the `highlight` param, so all five stay visible while one of them
    is applied.
  - These are exact `count` and `groupBy` queries rather than a row scan, so no scan cap or "capped" note is needed.
  - Avg pages/session was dropped: it would need a PageView join over the whole range.
  - Admin fetches the list and the summary with `Promise.all`. A summary failure hides the strip but leaves the table up.
  - Each figure that can narrow the table links to that narrowing:
    - a highlight count sets `highlight=`;
    - a top source or landing page sets an exact `{value}` text filter, so `/pune` doesn't also match `/pune-east`;
    - a top campaign sets `campaignId=`.
  - The types are `PageVisitSummaryDto` and `PageVisitTopEntry` in `@bhavano/types`.

### As built (2026-12-05, second batch): B2, B6

B7 and B8 are still **not built**.

- **B2 daily trend:** the summary endpoint returns `daily` (one point per market-local day: `sessions` and
  `loggedIn`) and `dailyCapped`. The strip draws them as a full-width card of stacked bars, logged in below and
  anonymous above.
  - Bucketing is by market-local day (`MARKET_TIME_ZONE`, through `Intl`), which Prisma's `groupBy` can't do. So the
    summary reads three small columns (`lastActivityAt`, `createdAt`, `userId`) per matching session, newest first, up
    to `PAGE_VISIT_DAILY_SCAN_CAP` (50,000).
    - Past the cap, the oldest day seen is partial, so the trend starts the day after it and says so ("busiest
      range: oldest days left out").
    - A day counts by last activity, the same instant the date filter tests.
    - Every day of the range is present, with zero on quiet days.
    - At most `PAGE_VISIT_DAILY_MAX_DAYS` (180), the most recent ones.
    - Logic: `apps/bff/src/admin/page-visit-daily.ts`, with tests.
  - Bars are flex `div`s, not an SVG. A stretched SVG `viewBox` would distort the 4px corners and the 2px segment gap.
    There is no client JS: each day's full-height column carries a native `title` tooltip.
  - Colours are new tokens `--series-1` (blue) and `--series-2` (orange), slots 1–2 of the dataviz skill's validated
    palette, stepped per mode in `globals.css`.
    - They pass the validator on both admin surfaces.
    - Orange is below 3:1 on the light surface. That is why the legend, the peak label and a "Show as table" view are
      always there.
  - The admin reads `summary.daily` defensively (`daily?.length`). An admin deployed before its BFF gets a summary
    without it and must not crash.
- **B6 trail:** `trailRows()` in `lib/pageTrail.ts` (tested in `pageTrailRows.test.ts`) and a shared `TrailList`
  component. Both the inline panel and `/page-visits/[sessionId]` now use them, so the two can't drift apart. The old
  "Xs later" gap is replaced by:
  - **Time on page:** "2m 10s on this page", measured from the page's first view to the next *page*. Event markers
    (`trailEntryHref` returns null) are skipped for this and get no time of their own. They are shaded `--surface-alt`.
  - **Entry / Exit tags:** on the first and last page.
    - A gap of more than 30 minutes (`TRAIL_BREAK_MS`) counts as leaving and coming back. The pages either side get
      Exit and Entry, and no time on page is claimed across the gap. This also splits a grouped (several-session)
      trail, whose page views don't carry their session.
    - When the trail was cut short (fewer views sent than `pageViewCount`), the last page isn't called the exit.
  - **Folding:** consecutive views of the same path, with no event between them, fold into one row.
    - The row shows the filters they *ended* on, with "+N filter changes" (or "+N repeat views" when the query never
      changed).
    - The row number is the run's first position in the raw trail, so the numbers still match the page count.

### Who caused each trail entry (2026-12-12)

Asked for: it wasn't clear which trail entries were the user's actions, which were information, and which came from staff.
Deployed 2026-12-12 to India, then the US: `bff` and `admin`, `sha-f142e57a` (PR 293), no migration. Every entry now says who caused it, in words and by colour, and the trail can be filtered by it.

- **Kinds** (`trailKind()` and `TRAIL_KINDS` in `lib/pageTrail.ts`), worked out from the path, so old visits get them too:
  Visitor opened (pages and post-form steps), Visitor action, Shown to visitor (prompts nobody asked for), Problem,
  Automatic (our system wrote it), Staff.
- **Page names:** known pages show a name beside the path ("My listings", "Listing"). Unknown ones show the path alone.
- **"Ad went live"** (`/post/success`) and "Requirement posted" used to read as pages the visitor opened. Our server writes
  them, so they are now events: no link, no time on page, and never the entry or exit.
- **Who published the ad:** the row's `query` now holds `by=seller|payment|schedule|staff` (`PUBLISHED_BY` in
  `@bhavano/types/pageViewQuery`). The path stays bare, because the post funnel matches it exactly. No migration.
  - Rows from before the BFF deploy read "who published it wasn't recorded". They could be staff.
- **Not in the trail:** staff's other work in admin (flagging, editing, messages) and notifications sent to the user. Staff
  using View as user have never been recorded.
- **Known gap:** a staff or scheduled publish still updates the session's last activity, so that visit moves to the day the
  ad went live.

### As built (2026-12-05, fourth batch): B7

Every Part B item is now built.

- **Owner's decision, 2026-12-05:** the export has **no email, phone or IP**. Names are left out too, by the same
  reasoning: the file leaves the system, so it identifies an account only by its opaque id (`account_id`). To change
  that, edit `PAGE_VISIT_CSV_HEADER` and `pageVisitCsvRow` in `apps/bff/src/admin/page-visit-csv.ts` together; the
  spec asserts none of those values reach the file.
- **Columns:** session id; started and last active, in the market's time zone (`YYYY-MM-DD HH:MM:SS`); logged in;
  account id; accounts in session; pages; device; OS; source; medium; UTM campaign; campaign; ad group; gclid; landing
  path; the IP's city, region and country (not the address); JS confirmed; and highlights as words ("paid in this visit;
  ad live").
- **BFF:** `GET /admin/page-visits/export` takes the same `ListPageVisitsDto` and `pageVisitWhere()` as the list, behind
  the same admin guard.
  - It streams the rows (`StreamableFile` over an async generator), reading 1,000 sessions per query in the chosen sort,
    and stops at **50,000**.
  - The file is named `page-visits-<market>-<from>-to-<to>.csv`, with `-newest-50000` added when the cap cut it short.
  - It is always one row per session, whatever the screen's grouping.
  - A UTF-8 byte-order mark goes first, so Excel reads non-ASCII text.
  - A cell starting with `=`, `+`, `-`, `@`, tab or carriage return gets a leading `'`. Paths and UTM values come from
    visitors' URLs, and would otherwise run as spreadsheet formulas.
- **Admin:**
  - An **Export CSV** link next to Columns goes to `/page-visits/export` (a route handler). That handler rebuilds the
    query with `pageVisitsFilters()` in `lib/pageVisitsQuery.ts`, the builder `page.tsx` now uses too, so the file
    always matches the screen's filters.
  - It proxies the BFF stream and its file name, without buffering.
  - It is a plain `<a download>`, so hovering doesn't prefetch it.
  - `isExcludedPath()` in `rememberedFilters.ts` now skips any path ending in `/export`, so the remembered-filters
    middleware never rewrites or redirects a download.
- **Not checked end to end:** the local database was down. Paging, the cap, the file name and the absence of personal
  data are covered by `page-visit-export.spec.ts`, which stubs the database.

### As built (2026-12-05, third batch): B8

B7 is the only item still **not built**.

- **B8 previous period:** the summary returns `previous` with the same headline figures for the same-length window
  just before the range, plus that window's `from` and `to`. Every other filter stays unchanged.
  - The window comes from `previousPeriod()` in `apps/bff/src/admin/page-visit-period.ts`, which is tested. Both bounds
    are inclusive instants, so 7 IST days compare with the 7 IST days before them. An open-ended range gets `null`.
  - The headline counts were extracted into `pageVisitCounts()`, and the summary runs it twice in parallel.
  - Top lists and the daily trend aren't compared.
- **What the strip shows:**
  - Sessions get ▲/▼ with a percentage, and logged-in accounts and each highlight count get a compact one.
  - Below the sessions figure: "vs 22 Nov – 28 Nov", in the market's time zone.
  - A figure that was 0 shows "+N" instead of a percentage.
  - The deltas use text inks, not green/red: more of something isn't good for every figure, and the arrow carries the
    direction.
  - The previous figure is in each delta's tooltip.
  - `previous` is optional in the type, for a BFF older than the admin.
- The same batch also split **Purchased** into paid *in this visit* vs *in another visit*. See
  `admin-page-visit-highlights.md`, "Paid in this visit vs another visit".

### B1. Summary strip above the table *(high value, ~1 day)*
A row of figures for the current filters and date range:
sessions · unique logged-in users · anonymous share · avg pages/session (already computed) ·
counts for each highlight (Ad posted / Featured / Requirement / Purchased / Active), where clicking a figure applies
that `highlight` filter. Also a small "top 5" list each for source/medium, landing path and campaign, where clicking
one applies that filter.
- BFF: new `GET /admin/page-visits/summary` taking the same `ListPageVisitsDto` filters, so it reuses `buildWhere`
  and `highlightWhere`. Use `groupBy` and count queries. Don't add to the list endpoint, so paging stays cheap.
- Server-rendered in `page.tsx` (`Promise.all` with the list fetch). No client JS.
- Watch for: the highlight counts use the same four queries as `highlightWhere`. Over a wide date range they need
  the same scan cap the grouped view has (`groupedScanCapped`), and they should say so when capped.

### B2. Daily trend sparkline *(medium, ~0.5 day, depends on B1)*
Sessions per IST day across the range, split humans vs logged-in, as inline SVG with no chart library
(follow the dataviz skill's palette and use theme tokens, so it works in dark mode). Comes from the same summary endpoint.

### B3. Column chooser *(high value for daily use, ~0.5 day)*
17 columns forces horizontal scrolling. Add a "Columns" menu (checkboxes) that hides gclid, IP, Region, UTM campaign,
Email/Mobile, and so on. Remember the choice in `localStorage` (or the `rememberedFilters` pattern if it should follow
the URL). Defaults: Time, User, Pages, Device, Source/Medium, Campaign, Landing path, City.
Hiding is done with CSS (`data-hide-col` attributes + `:nth-child` rules), so the server-rendered table and its
header filters stay as they are.

### B4. Sticky header and first column *(~2 hours)*
`position: sticky` on `thead` and on the Time column, so the column labels and the row's time stay visible while
scrolling either way. Check this against the `overflow-x: clip` note in globals.css. The scroll container is the
table wrapper, so sticky needs `max-height` on that wrapper or it won't stick.

### B5. Active-filter chips *(~0.5 day)*
Under the filter bar, one chip per active filter ("Source: google ✕", "Campaign: Sell Villa ✕"), where ✕ links to the
same URL without that param. Header-filter values are currently only visible inside small inputs in a scrolled table,
so it's easy to forget a filter is on. Plain links, server-rendered.

### B6. Trail panel improvements *(~0.5 day)*
In the expanded trail: time spent on each page (already have `formatGap` between views, so show it as "2m 10s on
this page"), mark entry and exit pages, and collapse identical consecutive filter-only views ("+3 filter changes").

### B7. CSV export of the current filter *(~0.5 day)*
An "Export CSV" link to a BFF route that streams the same query (capped, e.g. 50k rows). Admin-only, same guard as the
list. Note: the export includes email/phone/IP, so it's personal data leaving the system. Confirm this is wanted.

### B8. Compare to the previous period *(optional, ~0.5 day on top of B1)*
Show each summary figure with a ▲/▼ against the same-length window just before it.

### Not proposed
- Live auto-refresh: it breaks the URL-driven form flow and polls the BFF.
- Moving the table to client-side fetching: the page is deliberately a server component with a client leaf for the
  trail (see `PageVisitsTable.tsx` header comment).

---

## Suggested order
1. Dark theme A1–A4 first. It touches the shared tokens that any new Page visits UI should be built on.
2. B4 + B3 + B5 (layout, no BFF change).
3. B1 → B2 (new BFF endpoint + tests in `apps/bff/src/admin/`).
4. B6, then B7/B8 only if wanted.

## Open questions
- Which B items to build.
- Theme default: follow the system (proposed) or always light unless changed?
- CSV export (B7): OK for it to include email, phone and IP? **Answered 2026-12-05: no.** It is built without them (and
  without names).
