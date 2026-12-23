# Admin "Ads and sales" analytics: spend, sales and campaigns over time

## Status: all three phases live in India and the US (2026-12-23)

Phase 1 went live on 2026-12-22, phases 2 and 3 on 2026-12-23 (last deploy: `sha-f692b451`, `bff` and `admin`). After it, the live report, the CSV and the
month-end estimate worked on both servers and the CSV's sales and payments equalled the page's. Both live admin
sites were then checked signed in: the page loads and its CSV matches its totals. A real refund has not been tested.

**Razorpay:** both sites use one Razorpay account with a webhook each. `refund.processed` was switched on for both on 2026-12-23 (it was on neither), so refunds
are recorded from that day. Each server also hears of the other's refunds and ignores them, because it does not know the payment.

A new admin page with graphs of Google Ads spend, sales, and spend by campaign: by day, week, month, year to date and day of week.
It adds the time dimension that [`admin-campaign-analytics.md`](admin-campaign-analytics.md) lacks: that page totals one date range in a
table and stays as it is, for visits and drill-down to ad groups and ads.

## What exists already

| Need | Where | State |
|---|---|---|
| Ad spend | `apps/bff/src/ads/google-ads-spend.provider.ts` | Live, read-only, both markets. Totals for a range only, not by day. |
| Sales | `Payment` (`paidAt`, `amount` in paise/cents, `currency`, `purpose`, `platform`, `provider`) | Complete, except refunds (see below). |
| Which campaign brought the buyer | `User.acquisitionCampaignId` (first ad click) | Used by Campaign analytics. |
| Ads posted, sign-ups | `Listing.createdAt`, `User.createdAt` | Same counting rules as Campaign analytics' first-click mode. |
| Charts | Small hand-made bars on Page visits; no chart library | Theme colours `--series-1` and `--series-2` only. |

Checked in Google Ads on 2026-12-22 (India, read-only): spend starts **2026-08-26**; 15 campaigns; 825 campaign-day rows for the whole
history, read in 1.1 seconds; 12,723 rows by hour in 3.6 seconds.

| Month | Aug (from 26th) | Sep | Oct | Nov | Dec (to 21st) |
|---|---|---|---|---|---|
| Spend, before tax | ₹19,232 | ₹87,859 | ₹95,040 | ₹46,432 | ₹62,857 |

So "year to date" for ads means four months at present, and there is no last year to compare with until August 2027.

## The page

Admin → Analytics → **Ads and sales**, at `/analytics/ads-and-sales`. Controls at the top apply to everything below:

- **Period:** this month (default), last month, last 30 / 90 days, year to date, financial year to date (April, India only), all time, custom.
- **Show by:** day, week or month. The default follows the period's length.
- **Campaign:** all, or one or more. Narrows spend, and sales credited to those campaigns.
- **Compare with the previous period:** on by default, equal number of days.

| # | Section | Shows | Phase |
|---|---|---|---|
| 1 | Number cards | Spend, sales, sales ÷ spend, spend minus sales, number of payments, average payment, spend per ad posted; each with its change from the previous period | 1 |
| 2 | Spend and sales | Two bars per day, week or month on one axis (same currency) | 1 |
| 3 | Sales ÷ spend | Line, with a mark at 100% (break-even on ad spend) | 1 |
| 4 | Year to date | Running total of spend and of sales | 1 |
| 5 | Day of week | **Average** spend and sales for Monday to Sunday, not totals, so an extra Monday does not distort it. Today is left out. | 1 |
| 6 | Spend by campaign | Stacked bars, top 5 campaigns plus "Other" | 1 |
| 7 | Campaign table | Spend, share of spend, clicks, cost per click, sign-ups, ads posted, payments, sales, sales ÷ spend; sortable; links to Campaign analytics | 1 |
| 7a | Listings by category | Ads users posted, by property category: stacked bars by day, week or month; average by day of week; a table of every category with share, change and weekday averages. Asked 2026-12-22. | 1 |
| 8 | Sales by type | Platform fee, Featured, subscriptions, credits, alerts | 2 |
| 9 | Where sales came from | Google Ads, Meta ads, organic, direct; website / Android / iOS | 2 |
| 10 | Hour of day by day of week | Two heat maps: spend and sales | 2 |
| 11 | Click figures | Clicks, impressions, click rate, cost per click over time; spend by device | 2 |
| 12 | Google's conversions | By action, using **all conversions**, next to our own counts | 2 |
| 13 | New and repeat buyers | First payment or later payment, by month | 2 |
| 14 | Month-end forecast | Spend and sales at the current daily average, labelled as an estimate | 3 |
| 15 | CSV download | The day-by-campaign rows behind the page | 3 |

Every chart has a hover value and a table view of the same numbers, and works in the dark theme.

## Rules for the numbers

- **Sales** = `Payment` rows with status `paid` and an amount above 0, on the day of `paidAt` in the market's time zone. Free and
  referral orders (amount 0) are excluded. The "Total sales" card on Subscriptions counts the same payments but filters by the day the order
  was **created**, so the two can differ slightly when someone starts a checkout on one day and pays on another.
- **Currency:** never added across currencies. The page uses the market's currency; an Apple sale in another one is listed in a note.
- **Spend** is before tax, from the campaign level (Performance Max has no ad groups). It covers Google only; Meta spend is not read.
- **Total sales include all buyers**, from ads or not. "Sales ÷ spend" on the cards therefore shows whether the business covers its ad
  spend. In the campaign table, only sales by people whose first ad click was that campaign count.
- **A sale counts on the day it was paid**, not the day of the click, so a campaign's recent spend can look worse than it will turn out.
- **Today is incomplete:** shown lighter, and left out of averages, comparisons and the forecast.
- **If Google does not answer,** sales still show, with a message instead of spend. Spend is never shown as 0 for that reason.

### Refunds

- A sale stays on the day it was paid; its refund counts on the day the money was given back. **Net sales** are sales minus refunds, and are what is held
  against ad spend ("Sales ÷ spend", "Sales minus spend"). The splits, averages, year to date, forecast and Google comparison are before refunds.
- Every Razorpay refund is stored in `PaymentRefund` from the `refund.processed` webhook; before phase 3 only those of Android sales reported to
  Google Play were. An Apple refund is stored there too (`apple:<transaction id>`), as the full amount, and still marks the payment `refunded`.
- The Google Play retry job reads the same table, so it takes only refunds of payments with a `googleBillingToken`.
- **No import of past refunds was needed:** on 2026-12-23 both Razorpay accounts listed no refund at all, and neither database had a refunded payment.

## How it is built

1. **Spend by day:** add `dailySpend(from, to)` to `GoogleAdsSpendProvider`: one query for campaign × `segments.date` with cost, clicks and
   impressions. Weeks, months, weekdays and year to date are added up from those rows in memory, so one request serves the whole page.
   Reuse the 10-minute cache.
2. **Sales by day:** one grouped SQL query on `Payment` joined to `User` (day, campaign, purpose, currency). Sign-ups and posted ads get one each.
3. **No `Visit` scan in phase 1.** The visits query takes about 11 seconds for 30 days and shares the database pool; a year of it would slow
   the whole admin. Results go through `SharedQueryCache`.
4. **Endpoint:** `GET /admin/analytics/ads-and-sales` behind `AdminGuard`, in `apps/bff/src/campaign-analytics`; shared types in
   `packages/types/src/adsAndSales.ts`. The adding-up is pure functions with unit tests (week and month edges, US clock change, days with no data,
   averages with today left out).
5. **Admin page:** a Server Component reading the filters from the URL. `DateRangeFilter` gets an optional list of presets.
6. **Charts:** small SVG components in `apps/admin/src/components/charts/` (bars, stacked bars, line, heat map), with one small client
   component for the hover value. No chart library. Add `--series-3` to `--series-6` to `globals.css` for light and dark, checked for contrast
   and colour blindness.
7. **Campaign names** come from Google with the spend rows, so new campaigns never show as bare ids.

**Not storing spend in a table** is deliberate: the whole history is under 1,000 rows and reads in about a second, Google corrects past
days, and it avoids a nightly job. Revisit if Google's availability becomes a problem or Meta spend is added.

No database change in phases 1 and 2. No SEO impact (admin only). Same code for India and the US.

## Phases

| Phase | Delivers | Done when |
|---|---|---|
| 1 | Sections 1 to 7a | Monthly spend matches the table above (December up to the 21st), all-time sales match the all-time "Total sales" card on Subscriptions, checked on both admin sites |
| 2 | Sections 8 to 13 | Sales by type and by source each add up to total sales; hourly spend adds up to daily |
| 3 | Refunds and net sales, forecast, CSV | A test refund appears once and Google Play reporting is unchanged |

Each phase is its own PR and deploy (`bff` and `admin`, India then US).

## Decisions needed

1. **Which year for YTD?** Proposed: calendar year by default, with the April financial year as a second option for India.
2. **Which campaign gets a sale?** Proposed: the buyer's first ad click, the existing first-click rule. The alternative, a visit within 24 hours,
   needs the slow visits query and misses people who pay later.
3. **Is Meta spend needed?** Proposed: not now. It needs a Meta token with ads-read access.

The owner approved phase 1 without answering, so the proposed answers were used.

## Built: phase 1 (2026-12-22)

- **Code:** `ads-and-sales.report.ts` (all the arithmetic, pure), `ads-and-sales.service.ts` (three SQL queries), the page in
  `apps/admin/src/app/analytics/ads-and-sales`, charts in `apps/admin/src/components/charts`. No migration, no new setting.
- **Different from the plan above:**
  - `DateRangeFilter` was not changed. The page has its own Period list, saved by name, so "This month" stays this month when remembered.
  - The year-to-date chart always starts at the start of the year, whatever the period.
  - Charts start at 2026-07-01 at the earliest; nothing was sold or advertised before that. A period whose comparison would reach
    further back shows no comparison.
  - Weekday averages start on the first day ads ran, or the weeks before would pull them down.
  - Campaigns and categories use `--series-3` to `--series-7`, because 1 and 2 mean spend and sales on this page.
- **Counting:** "Ads posted" and the category section count ads (`source = direct`, not awaiting a claim, paid for or not), where
  Campaign analytics' first-click mode counts people who posted, so the two differ. The "Spend per ad posted" card uses only ads by people
  from a Google campaign. Facebook and Instagram buyers are in "Not from a Google campaign".
- **Checked:** unit tests; the real queries on a throwaway Postgres with made-up users, sales and listings (totals match direct counts; a
  payment at 00:15 IST is on the right day; free, refunded and other-currency payments stay out), with live Google spend, which matches the
  table of months above; the page in a browser, light and dark, desktop and phone, and with Google unavailable.

## Deployed: phase 1 (2026-12-22)

`bff` and `admin`, `sha-915299e1` (PR 390), India then the US. No migration for this page; the US `bff` was three days behind and also applied four
earlier ones (sponsored projects, builder leads, unpaid ad release settings). Health checks pass on both.

- **Real figures, read-only, against direct counts:** India ₹72,112 from 319 payments, first on 2026-09-14; US $5 from 1 payment. Both match.
  No payment is marked refunded in either database.
- **Speed:** all time takes 1.4 seconds in India and 0.8 in the US, Google included.
- **Not checked:** the page in a browser signed in to the live admin sites.

### Fixed after the deploy: bulk imports counted as user listings

Bulk imports are stored with `source = direct`, so the category section and the "Ads posted" column counted them as posted by users: 523 in India
(12 Sep to 24 Oct) and all 1,157 in the US. They are now left out by owner, the rule of the Listings screen's "Hide bulk imports". Sales, spend
and "Spend per ad posted" were not affected. Deployed 2026-12-22 (`bff`, `sha-be442fc9`, PR 391), India then the US; the live
counts are now 1,913 and 0. An import that a business has claimed belongs to a real user and is counted.

## Built: phase 2, first part (2026-12-23)

Sections 8, 9 and 13: "What makes up sales" on the page, four stacked charts and one table of the same sales split four ways. `salesSql` now also groups by
these, and `salesBy` in the DTO carries them. No migration, no new setting. Each split adds up to total sales.

| Split | Groups | Rule |
|---|---|---|
| What was bought | Posting fee with Featured; Featured on its own; Posting fee only; Plans; Contact credits and alerts | A `listing_publish` payment with `boostDays` includes Featured. One payment is not divided between the two. |
| Where buyers came from | Google Ads; Facebook and Instagram ads; App stores; Search and other sites; Direct or not known | The buyer's first landing, saved at sign-up. Ad clicks are judged as in Campaign analytics. |
| Where they paid | Website, or an old Android version; Android app; iPhone app | Apple payments are iPhone, other app payments Android. |
| New and repeat buyers | First payment; Repeat payment | First ever, in any currency, not first in the period. |

- **Website payments cannot be told apart from old Android versions:** neither records `Payment.platform`. The website's checkout would have to send
  `x-client: web`, which also changes what is reported to Google Ads, so it was left out of this change.
- "Google Ads" here can be slightly more than the campaign table's rows: a buyer with an ad click but no saved campaign id counts here, while the table
  puts them under "Not from a Google campaign" (1 payment so far).
- **Checked:** the exact query, read-only, on both live databases: every split gives 73,006 from 324 payments in India and $5 from 1 in the US, in 5 ms.
  The page in a browser with made-up sales in every group: light, dark, desktop, phone, campaign filter, comparison, empty period.
- **What it showed (India, all time):** Google Ads 94% of sales; the posting fee with Featured 46%, Featured on its own 43%, the fee alone 10%; 12 of 324
  payments were repeat.
- **Deployed 2026-12-23:** `bff` and `admin`, `sha-0043eb42` (PR 398), India then the US. On both live sites every split adds up to total sales (India
  73,006 from 324 payments, US $5 from 1); all time takes 1.5 and 0.8 seconds. Not checked: the page in a browser signed in to the live admin sites.

## Built: phase 2, second part (2026-12-23)

Sections 10 to 12: "Clicks", "Time of day" and "What Google Ads recorded". No migration, no new setting.

- **Google requests:** three more per period (hour, device, conversions), each per campaign so the filter works, cached for 10 minutes like the daily one.
  Each fails on its own: the rest of the page still shows.
- **Clicks:** clicks, click rate and cost per click over time, and a table by device. Sales by device are not possible: a payment does not record one.
- **Time of day:** a chart of the 24 hours was added to the two planned heat maps, because sales are too few to read by weekday and hour (324 payments
  over 168 cells). Averages use the same days as the weekday averages. Spend is at the hour of the click, sales at the hour of payment.
- **Google's conversions** are read by the day they **happened** (`all_conversions_by_conversion_date`), as our own counts are; Google's default is the day of
  the click. Sign-ups, ads posted and payments are matched by Google's category (`SIGNUP`, `SUBMIT_LEAD_FORM`, `PURCHASE`). Actions Google copies from
  Analytics, named "<property> (web) <event>", repeat the others and are left out of that comparison, but listed.
- **Checked:** spend by device and by hour each equal the daily total for the live India account (62,856.78 for 1 to 21 December); sales by hour equal
  a direct count on made-up sales, and the live query still totals 73,006 from 324 payments; the queries work on the US account; the page in a browser, light and dark,
  desktop and phone, and for today only.
- **What it showed (India, all time):** Google recorded 296 payments worth 65,228, against 303 worth 68,405 here from people whose first click was a campaign.

## Built: phase 3 (2026-12-23)

Refunds and net sales, the month-end estimate, and the CSV. No migration (`PaymentRefund` existed).

- **Refunds** appear on the page (two cards, a table column, the main chart's hover) only when the period or the one before it has any.
- **Estimate:** the month's daily average over its whole days, times the days in the month. Shown when the period ends today and at least three whole days
  have passed. It follows the campaign filter, not the period.
- **CSV:** `GET /admin/analytics/ads-and-sales/export`, one row per day and campaign with the page's period and campaigns. No personal details. Refused when
  Google does not answer, because a saved file without spend would mislead later.
- **Checked:** five made-up refunds, each sent twice through the real recording code, were stored once each and not sent to Google Play; page, CSV and
  a direct count agree on sales, payments and refunds; the live queries still give 73,006 from 324 payments (India) and 5 from 1 (US), with no refunds; the
  page in a browser with and without refunds, light and dark, desktop and phone. **Not checked:** a real refund end to end.
