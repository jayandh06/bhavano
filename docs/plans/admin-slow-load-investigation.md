# Why admin pages load slowly and filters are slow (investigation, 2026-12-06)

Status: fixes 1-3 shipped 2026-12-06 (PR #219, India and US). Fix 4 (measure) done the same day, and it
changed the plan: fixes 5-6 were dropped and Page visits was fixed instead (below). Fix 7 not started.

## Fix 4 result: what the real timings showed (Loki, 2026-11-29 .. 12-06)

Raw `responseTime` per request, pulled from Loki on the app host with a line filter (a 7-day
`quantile_over_time ... | json` pegged Loki at 100% CPU, so don't run that on prod):

| Endpoint | n | p50 | p90 | p99 | max |
|---|---|---|---|---|---|
| `/admin/listings` | 169 | 21 ms | 39 ms | 11.9 s | 22.7 s |
| `/admin/test-ads` | 169 | 10 ms | 20 ms | 11.1 s | 21.3 s |
| `/admin/users` | 4 | 21 ms | | | 24 ms |
| `/admin/listings/performance` | 76 | 22 ms | 30 ms | 46 ms | 46 ms |
| `/locations/cities?all=true` | 3000 | 9 ms | 14 ms | 41 ms | 260 ms |
| `/admin/page-visits` | 270 | **293 ms** | **1.1 s** | **72 s** | **75 s** |

The Listings and Users queries are fast, so fixes 5-6 (indexes, Users default window) would gain
almost nothing and were dropped. Every Listings/test-ads spike happened in the same seconds as a
burst of `/admin/page-visits` requests taking 53-75 s (5 within 4 s at 06:28 IST on 6 Dec).

**Why Page visits:** read-only `EXPLAIN` on India prod (user approved). `Visit` is ~704k rows / 337 MB and
`PageView` ~752k / 223 MB, most of the database. Every load runs (a) the "avg pages per session"
query, a hash join over a **sequential scan of all of PageView**, and (b) `visit.count` over the whole
window. A 2-day window holds ~65k visits, all `isBot = false`. Rewriting (a) to use the indexes doesn't
help: a per-visit index lookup plans at 535k vs 42k, so the scan is the right plan for that volume. Those two queries,
alongside the page query, take ~3 pooled connections per request (`pg` pool max 10, via `@prisma/adapter-pg`).
Repeated clicks (an abandoned request keeps running) stacked them up, the pool ran out, and the
21 ms Listings query queued for 11-22 s. Paging also recomputed both totals on every page.

**Shipped:** PR #221, deployed to India and US bff 2026-12-06 (`sha-04b702f2`).

### The bigger one: `/admin/page-visits/summary` (found after #221)

My first Loki pull filtered `/admin/page-visits?` and missed `/admin/page-visits/summary`, which the
Page visits page also awaits (`apps/admin/src/app/page-visits/page.tsx`). It took **19-20 s per call**.
One summary fires ~22 queries at once (counts for this period and the previous one, each with 6
highlight counts, plus 3 group-bys and the daily scan), more than the whole `pg` pool (10) by itself.
Two of the highlight sets cost almost all of it. `requirement` and `purchased_here` joined
Requirement/Payment to Visit on a time range plus `OR EXISTS (LoginEvent ...)`, so Postgres
probed **all 712k visits** (EXPLAIN cost 90M and 264M, vs ~40k for the rest), and the summary
built each set twice.

**Fix (PR after #221):** both queries now drive from the small table (131 requirements, 132 paid
payments) to that account's visits via `Visit.userId` or a LoginEvent session, with the same time
window (EXPLAIN cost ~6k each, the same rows by construction). Every highlight set (they don't
depend on the date window) now goes through `SharedQueryCache` (`pageVisitHighlightSets`, 60 s, 3 at
a time), so a summary builds each once instead of twice, and repeat loads reuse them. Only plan-only
EXPLAIN was run on prod for this; the rewritten SQL was not executed there before deploy.

**Shipped:** PR #222, India and US bff `sha-09c6369e`, 2026-12-06 ~09:30 IST. **Measured after** (first
Page visits load on the new build, 1-day window, nothing cached, from the bff log file):
`/admin/page-visits/summary` **239 ms** (was 19,044-19,592 ms the same morning), `/admin/page-visits`
**428 ms** (was 817-846 ms). One sample. Loki had not ingested those lines ~10 min later, so read
`/app/apps/bff/logs/bff.*.log` in the bff container when Loki looks empty.

### Page path filter (2026-12-06)

The "Pages" column filter (`pagePath`, "any page view anywhere in the session") is `path ILIKE '%text%'` over
all of PageView, with no date bound: ~0.8 s for a 1-day window, ~1.6 s for 16 days (every real use in Loki
was the same `/post/field?event=details_exit&field=location` link). A date bound was rejected because it
would change the meaning. Instead there's a trigram GIN index, `PageView_path_trgm_idx` (migration
`20261206100000_page_view_path_trgm`), the same pattern as `Listing_title_trgm_idx`; `pg_trgm` was
already installed.

On prod it was built **by hand first with `CREATE INDEX CONCURRENTLY`** (via `pg` in the bff container),
so live page tracking was never blocked. Prisma runs a migration file as one script, where a plain
`CREATE INDEX` would lock PageView writes during the build. The migration's `IF NOT EXISTS` is then a
no-op there. India: 6.7 s to build, valid, 27 MB, DB host disk 68% (2.2 GB free) before. The filter's
plan went from a parallel seq scan (~22.5k) to a bitmap index scan (~0.6k). US: built (160 kB); its table
is still too small for the planner to use it. No application code changed: Prisma's insensitive
`contains` is `ILIKE`, which the index serves. Not covered: a negated filter (`!text`), and fragments
under 3 characters, still scan.

**Shipped and measured:** PR #224, India and US bff `sha-c0a65027` (the migration is recorded as applied; one valid
index). Timed once on India with `EXPLAIN (ANALYZE)` (user approved; no admin load had carried a Pages
filter yet): the filter's query runs in **17 ms** (bitmap index scan, 415 page views / 376 sessions). Before,
whole `/admin/page-visits` requests with this filter took 1.57-1.70 s (16-day window), most of it the PageView
seq scan. The end-to-end request with the filter is still untimed.

**Fix (bff, #221):** `src/admin/shared-query-cache.ts` (`SharedQueryCache`). `listPageVisits` now gets its
average (keyed on from/to/traffic) and total (keyed on every filter, minus offset/limit/sort/groupBy)
through it. Identical in-flight requests share one query, results are reused for 60 s, and at most
2 such queries run at once; the rest queue in Node instead of holding DB connections. Cost: the
average and total can be up to a minute old. Not done: the `pagePath` filter still scans PageView
(`ILIKE`, no date bound; ~1.6 s for a 16-day window); a stored per-visit page-view count would make
the average cheap, but needs a migration and a backfill of 704k rows on the small DB disk.

## What landed (fixes 1-3)

- **`apps/admin/src/app/loading.tsx` (new)**: a server-rendered skeleton for every admin route. The
  nav (root layout) and skeleton now reach the browser right away, and the page streams in when its
  BFF calls finish. CSS is `.admin-skeleton` in `globals.css` (it respects `prefers-reduced-motion`).
  **Side effect:** a logged-out or expired-session request now gets **200 + skeleton + a client-side
  redirect** to `/login?error=unauthorized` instead of an HTTP 307, because `requireAdmin()`'s
  `redirect()` runs after the shell has been sent. Checked in a browser: it still lands on login.
  Harmless for an internal, `noindex` app. If a real 307 is ever needed, move the session check into
  middleware.
- **Cities**: `fetchAllCitiesCached()` in `lib/bff.ts` keeps the full list in the admin server
  process for 10 minutes (a failed fetch isn't cached). Used by `/` and `/listing-performance`.
  `/` also passes only `{id, name}` to `AdminListingsTable`, whose `cities` prop is now
  `Pick<City, "id" | "name">[]`. The edit-listing form (`fetchCitiesAction`), outreach and user
  pages still call `fetchCities` uncached, so a city created moments ago always appears there.
- **Test-ad count**: no longer in the Listings `Promise.all`. `TestAdsBanner` (in `app/page.tsx`)
  fetches it inside its own `<Suspense fallback={null}>`, so the queue never waits for it. It is
  still counted on every load (not cached), so the banner is never stale after a delete.

Not verified against real data: there's no local DB or BFF and no admin token here, so the logged-in
pages were not loaded end to end. Typecheck, lint and the admin vitest suite pass.

## How a filter change works today (the shape of the problem)

Every filter change is a full page load. Nothing on these screens fetches data in the browser.

1. **Apply filters** submits `<form method="get">` (`apps/admin/src/app/page.tsx:150`). Date presets,
   sort headers and pagination are links to the new URL. Nav tabs are plain `<a>`
   (`docs/plans/admin-remembered-filters.md`: deliberate, to work around a middleware-redirect bug).
2. Middleware (`apps/admin/src/middleware.ts:39`) runs on every request. A bare visit to a screen with a
   remembered filter gets a **307 and a second round trip** before anything renders.
3. The page is a server component. It waits for **every** BFF call in `Promise.all`
   (`page.tsx:89-122`) before it sends any HTML. There is no `loading.tsx` and no `<Suspense>` anywhere in
   `apps/admin/src/app`, so the old page just sits there until the slowest call finishes.
4. The browser then parses the HTML, the RSC payload and the ~1,080-line client `AdminListingsTable`,
   and hydrates it from scratch.

So "Apply is slow" = network round trip(s) + the slowest of 4 BFF calls + the DB queries behind them +
a full re-render. Each part is covered below.

## Measurements (from this machine to production, unauthenticated, 2-3 samples each)

| Request | TTFB | Notes |
|---|---|---|
| `admin.bhavano.com/` (307 to login) | 0.77-0.86 s | Middleware + `requireAdmin` only, no data |
| `admin.bhavano.com/login` | 0.56-1.13 s | Near-static page, 10 KB |
| `api.bhavano.com/health` | 0.10-0.87 s | Very noisy: TCP connect alone ranged 30-270 ms |
| `api.bhavano.com/locations/cities?all=true` | 0.23-1.01 s | **106 KB, 758 cities**, loaded on every Listings render |
| `bhavano.com/robots.txt` (comparison) | 0.12-0.14 s | |

The admin host's baseline is already ~0.5 s+ before any query runs. Part of that is the network path from
here (connect/TLS times vary a lot), so it is not all code.

The authenticated endpoints (`/admin/listings`, `/admin/users`, `/admin/test-ads`) could not be timed:
no admin token here, no local Postgres (Docker Desktop not running), and no BFF running locally. Their
real latency is already in Loki (`responseTime` is logged per request,
`docs/plans/bff-loki-grafana-logging.md`). In Grafana → Explore:

```
quantile_over_time(0.95, {service="bff"} | json | url=~"/admin/(listings|users|test-ads).*" | unwrap responseTime [1h]) by (url)
```

or, per request: `{service="bff"} | json | url=~"/admin/.*" | responseTime > 1000`.

## Causes, ranked by likely impact

### 1. No streaming: the page shows nothing until the slowest call finishes
`page.tsx:89-122` awaits listings + cities + areas + test-ad count together. With no `loading.tsx` or
`<Suspense>`, the admin sees a frozen page for the whole time. Only the date presets show a pending
state (`DateRangeFilter` with `useLinkStatus`); "Apply filters", sort and page links show nothing.
This is probably most of what "feels slow".

### 2. The full city list is fetched and shipped on every Listings load
`fetchCities(undefined, true)` (`page.tsx:119`, `lib/bff.ts:340-345`) is `cache: "no-store"` and returns
all 758 cities with `state/lat/lng/isPopular/isServed`, **106 KB**. That list is then a prop of the
client component `AdminListingsTable` (`page.tsx:241`), so it is serialized into the RSC payload for
every render. The table only uses `id` and `name` (`AdminListingsTable.tsx:297, 706`). Measured
0.23-1.0 s for this call alone, and it is in the critical path of the `Promise.all`.

### 3. The "test ads" count scans `Listing` on every Listings load
`fetchTestAdCount` (`page.tsx:121`) → `AdminService.countTestAds` (`apps/bff/src/admin/admin.service.ts:529-535`):
`title startsWith '[TEST]' AND owner.role = 'admin'`. `Listing.title` has no index. Prisma turns the
owner filter into `ownerId IN (SELECT id FROM "User" WHERE role = 'admin')`, so Postgres can use the
`ownerId` index when admins own few listings. If an admin account owns many (bulk imports, say),
it's close to a full scan. Either way it ran on every page load and every filter change, in the
critical path, to show one banner. (Fixed: now streamed separately, see above.)

### 4. Listings query: two scans, and some filters/sorts can't use an index
`ListingsService.listForAdmin` (`apps/bff/src/listings/listings.service.ts:989-1125`):
- `findMany` and `count({ where })` run the same filter twice (`:1077-1104`). Fine for the default 1-day
  window; grows with 30-day / custom ranges, and with **Awaiting claim / Going live, which have no date
  window at all** (`page.tsx:69-72`).
- **Title search** is `contains … mode: 'insensitive'` (`:1012`) = `ILIKE '%x%'`: always a seq scan (no
  trigram index).
- **Needs review** (the default tab) filters `adminReviewed = false`, which has no index; it rides on the
  `createdAt` index only while a date window is set.
- Default **"Hide bulk imports"** adds a 3-way `OR` through the `owner` relation (`:1043-1051`) on both
  the page query and the count.
- Sorting by relation counts (messages, `adminOrderBy({ conversations: { _count } })`) computes the count
  for every matching row before paging.
- Prisma's default relation loading issues separate queries for `city`, `area`, `owner` and
  `notificationLogs` after the main query: ~5 sequential DB round trips per page.

### 5. Users page: no default window, per-user subqueries, 3 sequential DB stages
`AdminService.listUsers` (`admin.service.ts:1852-2066`):
- Unlike Listings, `/users` has **no default date window**; every load covers the whole user table.
- Text filters use `POSITION(LOWER(..))` (`:1876-1881, 1912-1928`): always seq scans (small table, so
  probably OK).
- Every user row gets 4 correlated subqueries (live listings, free reveals used, credits, optional
  all-listings) in a CTE (`:1945-1980`). It is run **twice**, once for `COUNT(*)` and once for the page
  (`:1991-2009`). Sorting or filtering by Live ads / Contact reveals left forces all 4 subqueries for
  every user.
- Then a Prisma `findMany` with 4 includes (`:2013-2027`), then two more purchase queries (`:2031-2034`):
  3 sequential stages, roughly 7-8 DB round trips.

### 6. Everything is a full document load, plus a middleware 307 on bare visits
Tabs are `<a>` and filters are GET forms, so every change re-downloads HTML, re-parses the RSC payload
(including the 106 KB of cities) and re-hydrates the big table. The 307 on a bare visit with a remembered
filter costs one extra round trip (~0.3-0.8 s from here). This was a deliberate trade-off
(`admin-remembered-filters.md`), so it is listed last.

Not a cause: `requireAdmin` only decodes the NextAuth JWT (no network call). The client bundle is
moderate. The single big client component is `AdminListingsTable`, and its imports are all local.

## Ranked fixes

| # | Fix | Effort / risk | Expected win |
|---|---|---|---|
| 1 | Add `loading.tsx` (skeleton) for `/`, `/users` and the other list routes, or wrap the table in `<Suspense>` so the header and filters paint at once | Small, safe | Perceived wait drops to near zero; real time unchanged |
| 2 | Cities: have the BFF (or the admin fetcher) return `{id,name}` only, and cache it (`next: { revalidate: 3600 }` instead of `no-store`) | Small, safe | Removes a 0.2-1 s call from the critical path and ~100 KB per render |
| 3 | Test-ad count: cache it for ~60 s, load it lazily outside the critical path, or add a partial index on `title` with `'[TEST]%'` | Small | Removes a full-table scan per load |
| 4 | Pull the Loki p95 for `/admin/listings` and `/admin/users` (query above) to confirm which query dominates before touching indexes | No code | Decides 5-6 |
| ~~5~~ | Dropped (see Fix 4 result). Listings DB: index `(adminReviewed, createdAt)`; a `pg_trgm` GIN index on `title` for search; consider skipping or approximating `count` when no window is set | Medium (migration on the prod DB: ask first, mind the India DB disk) | Large on wide windows and search |
| ~~6~~ | Dropped (see Fix 4 result). Users: add the same 1-day/7-day default window as Listings; compute the subqueries only for the page rows unless sorting/filtering by them; merge the trailing queries | Medium | Large once the user table grows |
| 7 | Switch filters/sort/pagination to client-side `router.push` (soft navigation, keeps hydrated state) | Larger; collides with the remembered-filters middleware workarounds | Avoids full reloads, but past attempts here were rejected for good reasons |
