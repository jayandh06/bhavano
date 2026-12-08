# Listings near an area

Status: deployed to India (PR 163, backend and web) and the US 2026-12-05. Builds on [`area-page-indexing-and-name-cleanup.md`](area-page-indexing-and-name-cleanup.md)
and [`seo-locality-landing-content.md`](seo-locality-landing-content.md).

## Why

Of 1,271 areas with a live listing, 1,022 had only one (live sitemap, 2026-12-05). Those area pages are `noindex` and offer a visitor
one card. Listings already carry map pins, so what is around the area can be shown from our own data.

## What it does

- **`GET /listings/nearby?areaId=`** (`ListingsService.findNearby`, rules in `listings/nearby.ts`): live listings in *other* areas of the
  same city within 3 km, or 5 km when 3 km holds fewer than three. Returns counts (sale, rent, type, bedrooms), the six closest cards and
  up to eight nearby areas.
- **Where an area is:** the median of its listings' pins; with none, `Area.lat/lng`. Without either, the answer is empty. Few areas have
  stored coordinates (91 of 1,102 in the twelve largest cities), so the pins matter.
- **Privacy:** a seller's exact pin is never published, so pins are rounded to about 110 m before measuring and distances to the nearest
  half kilometre.
- **Block:** "Listings near {area}", below the area's own grid, on the plain area page only, page 1, when the area itself has fewer than
  `MIN_INDEXABLE_AREA_LISTINGS`. Each card says its area and distance (miles in the US).
- **Explore nearby:** on every area page, the closest areas with a page of their own (two or more listings) now come first. The footer
  is unchanged.

## SEO

Indexing, canonicals, sitemap and structured data are unchanged: thin pages stay `noindex, follow`. Neighbouring areas show much the same
nearby listings, so indexing them as they are would invite duplicate or doorway treatment. On indexable area pages only the order of the
"Explore nearby" links changes.

If a trial is wanted later: index a small batch with one listing of their own, several nearby and a reviewed area overview, and watch
Search Console for some weeks before widening. Pages with no listings stay `noindex`.

## Deploying

Deploy the BFF and web together. Web alone is safe (the block just does not appear). No migration.

## Verified, and not

- Unit tests for the rules and for `findNearby` against a fake database; web wording tests.
- Run locally on real Pune listings read from the public API: 73 of 77 areas had something nearby.
- After deploy: the endpoint answered on the production database in under 0.2 s (a Pune area and Koramangala). The Ambegaon Khurd page
  shows the block and is `noindex, follow`; Koramangala does not show it. The US server got it later the same day (sha-f22a1185), before it had any listings.

## Not done

- Asking-price medians within the radius; the mobile app; areas across a city boundary.
- Cost: each area page view makes one query of the city's live listings. The fetch is not shared between visitors (the forwarded client
  IP is part of Next's cache key). Add a cache in the BFF if it shows up in load.
