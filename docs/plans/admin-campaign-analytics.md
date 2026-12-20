# Admin campaign analytics: where visitors come from, and what they did

Requested 2026-10-24. Plan only; nothing is built. An admin page that shows how many visits come from
each campaign, ad group and ad, whether they converted, whether the conversion was paid (an ad click,
and/or money received), plus whatever else the data we already hold can answer.

## What we already record (so most of this needs no new tracking)
| Fact | Where | Notes |
|---|---|---|
| A session's source, medium, campaign, `gclid`, `campaignId`, `adGroupId`, `adId`, landing path, device, OS, IP city, bot flag, JS-confirmed | `Visit` (one row per session) | `campaignId`/`adGroupId` have names in `apps/bff/src/ads/campaign-names.ts`. Landing path only, no query (see below). |
| Every page of the session, with its filters since 2026-10-24 | `PageView` (+ `query`) | Gives engagement, `/post` steps, the funnel. |
| Who the session became | `Visit.userId`, filled when that session logs in | Existing users who log in also set it. |
| First-ever touch of a person | `User.acquisition*` (source, medium, campaign, gclid, campaignId, adGroupId, adId) | A 30-day cookie, first touch across sessions. App installs fill it from the Play install referrer. |
| An ad posted, and from which session | `Listing.createSessionId` | Ties a listing to the exact `Visit`. |
| Money received | `Payment` (purpose, amount, `paidAt`, platform, provider) | Boosts, publish fees, subscriptions, credit packs, Apple purchases. Linked to a person, not a session. |
| Searches | `SearchEvent` | Demand by campaign if joined on session. |
| What Google was told | `GoogleAdsConversionProvider` uploads (registration, post-ad success, purchases) | Not stored: there is no record of what was uploaded or whether it worked. |

## Gaps that limit the analysis (fix as part of the work)
1. **No cost or click data** (cost: built 2026-12-19, read live instead of imported, see the last section). Spend, clicks and impressions live only in Google Ads. Without them there is no CPA, ROAS or "clicks that never became a visit". Fix: a nightly import from the Ads API into a daily stats table.
2. **Landing page has no filters.** `Visit.landingPath` is the path only. `PageView.query` now holds the filters for every page, including the first, so the landing page's filters can be read from the session's first `PageView`.
3. **No keyword.** The Final URL suffix carries campaign, ad group, ad and `gclid`, not the search term. Adding `keyword={keyword}`, `matchtype={matchtype}`, `network={network}` and `device={device}` to the suffix and capturing them would add keyword-level analysis. (Search terms themselves come from the Ads API, not the click.)
4. **No upload log.** A small `ConversionEvent` table (person, session, kind, value, sent at, result) would show which conversions reached Google, and stop double sends.
5. **Payments are not tied to a session.** Link a payment to the visit by person plus time (see attribution below).

## Definitions (decide these first)
- **Real visit:** not a bot (`isBot` is not true), and ideally JS-confirmed. Everything else is shown separately as bot or unconfirmed traffic, so the bot share per campaign is visible.
- **Converted** is a funnel, not one yes/no, so each step is its own column:
  1. real visit → 2. engaged (2+ pages, or a listing opened, or a search) → 3. reached `/post` → 4. signed up (a new account created in or after that session) → 5. posted an ad → 6. paid (any `Payment` paid) → revenue.
- **Paid conversion** has two meanings, both shown: (a) the visit came from a paid ad click (`gclid` present, or `medium = cpc`), and (b) money was received (a paid `Payment`). Revenue is summed per campaign.
- **Attribution model** (a selector, because each answers a different question):
  - *Same session:* the conversion happened in the visit that came from the campaign.
  - *First touch:* the person's `User.acquisition*`.
  - *Last paid click within N days:* the person's most recent visit with a `gclid` before the conversion (default 30 days).
- **Cohort view:** of the visits that arrived in a period, what share converted within 1 / 7 / 30 days.

## The pages
1. **Overview** (`/analytics`): channel table (paid search, organic search, direct, referral, social, app), a daily trend, totals for the funnel.
2. **Campaigns** (`/analytics/campaigns`): campaign → ad group → ad drill-down, with names. Columns: visits, real visits, bot %, engaged %, reached `/post`, signed up, posted, paid, revenue, and later cost, CPC, CPA, ROAS.
3. **Landing pages** (`/analytics/landing`): conversion by landing path and filters (`/rent-lease`, `/buy`, area pages), best and worst, so the Ads final URLs can be tuned.
4. **Conversions** (`/analytics/conversions`): a list of people who converted, with campaign, ad group, landing page, time from click to conversion, value, and whether it was uploaded to Google.
5. **Visitor drill-down:** every row links to the existing Page visits session.

Slicers on all: date range, platform (web / app), device, city (from IP), new vs returning, attribution model, include or exclude bots.

## More the data can answer
- Time from first click to sign-up, and to first post or purchase.
- Clicks that never became a visit (page speed, ad blockers, wrong URL), once clicks are imported.
- Repeat clickers and existing users who clicked an ad again (the "paid clicks from existing users" problem, from `Visit.userId`).
- Which city and device convert; which landing page each ad group should point to.
- Organic and referral sources that bring posters, not only ad traffic.
- Search demand by campaign (`SearchEvent` joined on session).
- Daily anomaly flags: a campaign with spend and zero real visits, or a spike in bots.

## Build order
| Phase | What | Needs |
|---|---|---|
| 1 | BFF aggregation endpoint and the Campaigns page: visits through revenue by campaign / ad group / ad, same-session and first-touch, date range, platform | No schema change. SQL joins `Visit` to `User`, `Listing.createSessionId` and `Payment`. |
| 2 | Overview and Landing pages, cohorts, new vs returning, bot quality, last-paid-click model | Reads the first `PageView` of each session. |
| 3 | Ads cost import, CPA / ROAS, click-to-visit gap, `ConversionEvent` log and upload status | New tables and a nightly job. |
| 4 | Keyword and ValueTrack capture, daily alerts, CSV export | Ads URL suffix change and a small middleware change. |

## Scale and privacy
- Volume is small (about 165,000 page views a month), so plain SQL aggregation is fine; no summary tables are needed until it is a hundred times larger.
- Admin-only. It uses data we already hold (IP city, not the IP address). No new personal data is collected in phases 1 to 3.
- Phase 4's keyword capture adds search terms to the visit record; mention in the privacy text if kept.

## Decisions needed
1. Default attribution model: same session, first touch, or last paid click in 30 days?
2. Does "converted" mean sign-up, a posted ad, or a payment, or all three shown side by side (proposed)?
3. Is cost and ROAS wanted now (phase 3 early) or after the funnel page?
4. Should bots appear in the numbers by default, or be hidden with a toggle (proposed: hidden, with a toggle)?

## Built: phase 1 (2026-10-24)
Requirement added by the owner: the page works by **date range, with sorting and filtering**. Decisions
taken to ship it (all changeable): bots hidden by default with a Traffic filter; conversion steps shown
side by side; attribution by **same session** only (first touch and last paid click are phase 2).

- **Page:** Admin → Analytics → *Campaign analytics* (`/analytics/campaigns`).
- **Date range:** IST date pickers with 1 / 7 / 15 / 30 day presets, default 7 days.
- **Group by:** campaign, ad group, ad, source / medium, or landing page. Campaign and ad group rows
  are links that drill down (campaign to its ad groups, ad group to its ads); a banner shows the
  drill-down with a way back.
- **Filters:** traffic (humans, JS-confirmed, everything, crawlers, unclassified), platform (website /
  app), device, arrived from (paid ad clicks / not from an ad), conversions (rows with or without
  one), a name-or-id search, and a minimum number of visits.
- **Sorting:** every column, ascending or descending, including the three percentages (sign-up,
  posted, paid, each of visits). Default: visits, largest first.
- **Columns:** visits, bots, engaged (2+ pages), reached `/post`, sign-ups, ads posted, paid,
  revenue (rupees), and the three rates. A totals row covers every matching row, not only those shown.
- **Rows without a campaign id** appear by source (`google / organic`, `direct / none`, `google-play /
  organic`) so non-ad traffic is visible next to the campaigns.
- **Code:** `GET /admin/analytics/campaigns` (`apps/bff/src/campaign-analytics`, one parameterised SQL
  query plus in-memory sort and filter), shared types in `@bhavano/types/campaignAnalytics`, the page
  in `apps/admin/src/app/analytics/campaigns`.
- **Counting rules:** a session counts as a sign-up when the person's account was created within 24
  hours of the session starting; as paid when that person had a paid `Payment` within 24 hours of it;
  as posted when a listing's `createSessionId` is the session. Engaged and reached-`/post` come from
  that session's `PageView` rows.
- **Checked:** unit tests for the query shape and the sort, filter and totals logic; the SQL was run
  against a throwaway Postgres with the real schema and sample rows (campaign, ad group, source,
  landing, platform and traffic splits all gave the expected counts).

Not yet: first-touch and last-paid-click models, cohorts, ad cost and clicks, the conversion upload
log, keywords (phases 2 to 4 above).

## Filter by ad network (2026-10-30)

The "Arrived from" filter now splits paid clicks by network: **All paid ad clicks**, **Google Ads only** (a gclid, a campaign id or `utm_medium=cpc`, never a `paid_social` visit) and **Facebook / Instagram ads only** (`utm_medium=paid_social`), next to **Not from an ad** and the default (all). Query value is `paid=any|paid|google|meta|organic`; the logic is in `visitFilters` (`apps/bff/src/campaign-analytics/campaign-analytics.service.ts`) with a test in the spec. Group by Source / medium still shows both networks side by side when the filter is on "All".

## Fix: one payment counted twice (2026-11-01)
Reported on the "direct / none" row: 2 paid where it was 1. Cause: paid, revenue and sign-ups were matched per visit (the user's payment, or account creation,
inside the 24 hours after that visit started), so a user with two visits in that window, such as the app opened twice in a day, had the same payment
counted for both visits, and its revenue added twice. Now each payment and each sign-up is counted once, for the user's **first** visit in the current view
that covers it (`NOT EXISTS` against an earlier visit of the same user in the `base` CTE). Run on a real Postgres with one user, two sessions 28 minutes
apart and one payment: before, paid 3 and revenue 46,900 paise for a scenario that holds 2 and 28,400; after, 2 and 28,400.
- Effect on the numbers: paid, revenue and sign-ups drop wherever one person had several visits inside a day (mostly direct and app traffic). Visits and
  posted ads are unchanged (an ad is matched to the exact session that created it).
- The credit goes to the first visit in the view, so with a filter such as "Google Ads only" a payment is credited to the ad click and not to a later direct
  visit; in the unfiltered view it is the user's earliest visit that day.
- Not changed: the 24-hour window itself, and users who bought more than once (each payment is counted, once).

## Google Ads spend on the page (deployed 2026-12-19)
Asked 2026-12-19: show the total spent in the filtered days, and the spend by campaign.

- **Page:** a card above the table with the range's Google Ads total and the average per day, and two sortable columns, **Ad spend** (next to the
  name) and **Spend per ad posted**, by campaign, ad group and ad. The card follows the dates and the drill-down; the other filters do not
  change it. Source and landing-page groupings show the card only. "Not from an ad" and "Facebook / Instagram ads only" hide it (Meta spend is not read).
- **How:** `GoogleAdsSpendProvider` (`apps/bff/src/ads/google-ads-spend.provider.ts`) asks the Google Ads API (v25, read-only) when the page
  opens and keeps the answer for 10 minutes. No table and no nightly job, unlike phase 3 above: the numbers are always Google's own, and a page
  view costs one or two requests of the account's daily allowance (2,880). If Google does not answer in 8 seconds the rest of the page still shows,
  with a message instead of a figure.
- **No new setting.** It uses the login the conversion upload already has. Google retired developer tokens on 2026-09-09, so none is sent. Checked
  read-only from both live servers on 2026-12-19: each reads its own account (12 to 18 Dec: India ₹24,712.18, US $17.83).
- **Campaigns shown but not clicked yet** (2026-12-19) are listed at 0, so a new campaign is visible from its first day. Paused ones that did not run stay out.
- **An ad visit without a gclid is not organic** (2026-12-19). About 1% of ad visits (58 of 5,957 in 30 days) keep the campaign id but lose the gclid, and were
  listed under "Not from an ad" and missing from "Google Ads only". A campaign id now counts as an ad click, for visits and for first-click accounts.
- **Rows with spend and no visits** are added, so the rows add up to the total. Performance Max has no ad groups or ads, so the card's total
  comes from campaigns and can be higher than an ad group table.
- **Read it with care:** spend is before tax, today is still counting, and it covers all traffic, platforms and devices. Spend per ad posted uses the posts
  counted on this page (same session, or first click), so it differs from Google's cost per conversion.
- **Also:** Revenue now uses the market's currency; the US admin showed it with a ₹ sign.
- **Checked:** unit tests; the page in a browser with live Google spend and made-up visit rows (no local database that day): totals, drill-down, sorting,
  each grouping, and both "no figure" messages.
- **Deployed** 2026-12-19 to India and the US: `bff` and `admin`, `sha-504c03c8`, no migration (PR #336). Health checks pass. Checked on both live
  admin sites with real visits, 12 to 18 Dec: India ₹24,712 and ₹110 per ad posted, US $18.

- **New campaigns at 0 and no ad visits under organic: deployed** 2026-12-19 to India and the US, `bff` only, `sha-25ac5447`, no migration (PR #340). Checked on live
  admin: both T3A campaigns are listed at ₹0 today, and "Not from an ad" has no campaign rows for 12 to 19 Dec (JS-confirmed visits).

### Known problem: our own uptime checks are counted as human visits (found and fixed 2026-12-19)
The India page took over 45 seconds for 7 days. The visits query alone takes 74 seconds, so this is not the Google request (which runs beside it, 8 seconds
at most). `Visit` gets about 46,000 rows a day marked human and only about 550 of those are confirmed by a browser. Nearly all the rest land on `/`
from the United States, Singapore, Japan, Brazil, Ireland and Australia in steady numbers; Caddy's log shows `Amazon-Route53-Health-Check-Service`
from those addresses. They are the site-down checks in `ops-alerts.md`. They appear as "direct / none" (3.2 lakh visits in those 7 days) and drag
the Total row's percentages to about 0%. Campaign rows are not affected.

- **Fix:** `health-check` added to the crawler list (`packages/types/src/botUserAgent.ts`), which the website's middleware and the BFF share, so the checks are
  no longer stored. They still get the normal page, so the down alarms are unaffected.
- **Rows already stored:** India has 987,144 (2026-11-27 to 2026-12-19, 29 addresses, all inside Amazon's published `ROUTE53_HEALTHCHECKS` ranges; none has a
  confirmed browser, a user, an ad click, another landing page or another source). The US has none. **Done 2026-12-20:** all 987,407 set to
  `isBot = true`, nothing deleted (in 6-hour batches, with a free-space check before each, because the database disk is only 8 GB). Deleted later the same day, see below.
- **Deployed** 2026-12-19, 18:21 IST, to India and the US: `web` and `bff`, `sha-7dd612f4`, no migration (PR #339). None stored since.
- **Result:** the visits query for 12 to 18 Dec went from 74 seconds to about 4; for 30 days it takes about 19.
- **Deleted 2026-12-20, approved by the owner:** the 987,407 marked `Visit` rows and their home-page `PageView` rows (985,006 counted just before), in the same
  kind of batches, then `VACUUM FULL` on both tables (2.5 and 7 seconds). This cannot be undone from the database. The 02:30 dump of 2026-12-20, read end to end
  first, still holds the rows, as do the daily snapshots (kept 7 days).
- **After:** the India database went from 1,222 MB to 408 MB and its disk from about 1.1 GB to 1.9 GB free. The page loads 7 days in about 3 seconds and 30 days in
  about 11, with the same 12 to 18 Dec figures as before. The disk is still 8 GB; growing it is open in `ops-alerts.md`.
