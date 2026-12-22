# Homepage choice row: Buy / Rent / Post my property

Asked 2026-12-22: should the homepage ask visitors what they came for instead of showing listings straight away?

**Status:** live in India since 2026-12-22 about 15:38 IST (`web`, `admin`, `sha-d3a4385d`, PR 385). Checked live: row shown, H1 and
canonical unchanged, `/buy`, `/rent-lease` and `/post` return 200, no console errors.

India `bff` followed the same day about 15:45 IST (`sha-d3a4385d`), with the "Platform fee purchase" Ads conversion
(server-side-google-ads-conversion-upload.md).

**US not deployed**, by the owner's decision on 2026-12-22: its release would bring four database migrations and several other features.

**The row is nevertheless live on the US web** since 2026-12-22: the later web-only deploy for PR 387 (`sha-7331403e`) carried it.
The US `bff` and database were not upgraded. Whether to keep or remove it there is the owner's call.

## Decision

Ask, but keep the listings on the page. A row in the homepage hero reads "What would you like to do?" with **Buy**, **Rent** and
**Post my property**, above the search field and the listings.

Rejected:

- **A question-only homepage.** Takes the listings and their links out of the page Google reads, adds a step for buyers and renters
  (the side we are short of, see growth-and-monetization-analysis-2026-10.md), and hides that the site is active.
- **A full-screen popup over the listings.** Google demotes pages for this on mobile (same rule as listing-detail-login-nudge.md).

The case for asking at all is the ad landing card: paid visitors reaching a second page went from 38% to 67% after it shipped
(google-ads-performance-analysis-2026-09.md). That was a before/after comparison of people who had clicked an ad about posting, so
expect less from this row.

## What it does

- `components/home/HomeIntentRow.tsx`, rendered by `HomeHero` on the plain `/` only. Filtered views do not have it.
- **Ad visitors do not get it.** They have `AdLandingCard`, which asks the same thing.
- Links are ordinary server-rendered `<a>`s: `/buy`, `/rent-lease`, `/post?from=home_intent` (`lib/homeIntent.ts`). Buy and Rent carry
  no tracking param, so no second address is created for pages that rank.
- The US shows Rent first, matching its H1.

## Measuring it

- Each tap writes a synthetic page view, `/home-intent/buy|rent|post`, and the GTM event `home_intent_click`. Showing the row writes
  nothing. Admin's page trail reads it as "Homepage choice — tapped Rent".
- `home_intent` is a new post entry source, so Admin's post funnel can be filtered by it. Only that filter
  needs the new bff, which validates the list.
- Compare two weeks before and after deploy, non-ad sessions that landed on `/`: share reaching a second real page (exclude
  `/home-intent/*` rows from the count), and enquiries. If neither improves, remove the row.
- No baseline has been taken yet; the data is already in `Visit` / page views, so it can be queried afterwards.

## Checked (production build, live India API with writes blocked)

- 375 px: row is 69 px high, first Featured photo at 475–660 px, still the LCP element and fully on an 812 px screen. CLS 0. No
  sideways overflow at 375 or 320 px. Light and dark.
- As Googlebot against production: same H1, H2 count and JSON-LD count; HTML +0.3 KB gzip.
- `/?gclid=…`: card shown, row absent. All three links navigate, record the tap, and "back" returns home.
- US wording and order checked on a local US dev server, without the `/us` base path.
