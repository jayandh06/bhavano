-- Page visits' "Pages" filter (AdminService.listPageVisits, pagePath) matches any page view in a session with
-- `path ILIKE '%text%'`. Without this, every use scanned all of PageView (752k rows on India, ~0.8-1.6 s); with it, a
-- bitmap index scan (EXPLAIN 22.5k -> 0.6k). Same pattern as Listing_title_trgm_idx. Not declared in schema.prisma,
-- like that one: Prisma's schema can't express a gin_trgm_ops index.
--
-- On India and US production this index was built by hand first with CREATE INDEX CONCURRENTLY (2026-12-06), so live
-- page tracking was never blocked; there, IF NOT EXISTS makes this a no-op. A fresh database builds it here.
-- See docs/plans/admin-slow-load-investigation.md.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "PageView_path_trgm_idx" ON "PageView" USING gin (path gin_trgm_ops);
