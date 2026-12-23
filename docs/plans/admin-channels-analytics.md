# Admin "Channels" page: Google Ads against every other way people find Bhavano

## Status: live in India and the US since 2026-12-23 (PR 411, tag `sha-69408037`, `bff` and `admin`, no migration)

Asked by the owner: how much of the visitors, listings and payments comes through Google Ads and how much through organic channels, shown as graphs,
by month, week or custom dates. [Campaign analytics](admin-campaign-analytics.md) already had the figures, but as a table of raw sources (44 for India
in December) and with nothing over time.

## What it shows (`/analytics/channels`, Analytics menu)

- Filters as on [Ads and sales](admin-ads-and-sales-analytics.md): period or custom dates, by day, week or month, compared with the days before.
- Ads and sales links here from its intro, keeping the same dates, grouping and comparison. A campaign filter is not carried over.
- One bar each for visits, sign-ups, listings posted, payments and sales, split by channel.
- The same five over time, stacked by channel, and Google Ads' share of sign-ups as a line.
- A table with each channel's share, change and sign-ups per visit, and "All but ads" together.

## Definitions

- **Channels** (`channelOf` in `channels.report.ts`): Google Ads, Facebook and Instagram ads, app and app stores, free search, social and shares, AI
  assistants, direct or not known, other sites. An ad click wins over everything else. Coming back from Google's sign-in page is direct, not search.
- **A visit** belongs to the link it came from. **Sign-ups, listings, payments and sales** belong to whatever first brought the person, so they use the
  same rules as Ads and sales and the totals are the same. Sales are before refunds.
- **Visits are counted from 17 September 2026** (`VISITS_KNOWN_FROM`), when browsers began to be confirmed. Before that, automated visits cannot be told
  apart, so they show as unknown.
- **Visits from other countries are left out**, except ad clicks, and the page says how many. In India in December there were 4,944 of them against 6,983
  counted, mostly from the US, Singapore, China and Hong Kong and probably automated. Real visitors from abroad are left out with them.
- **App visits** are everyone who opens the app, whoever first brought them, so sign-ups per visit is not shown for the app.

## Checked 2026-12-23

- The new code run read-only on both live databases: sign-ups, listings, payments and sales add up, and the listings, payments and sales totals equal
  Ads and sales (India December: 660 listings, 185 payments, ₹38,113; all time ₹73,006). Under 0.6 seconds.
- India, 1 to 23 December, Google Ads' share: 67% of visits, 91% of sign-ups, 95% of listings, 94% of payments, 94% of sales.
- The page in a browser with those figures: dark and light, desktop and phone.
- The live page signed in on both sites. India: 187 payments and ₹38,311, the same as Ads and sales at that moment, and custom dates by week work. US,
  1 to 23 December: 273 visits (40% Google Ads), 11 sign-ups (27%), nothing posted or paid.
- **Not explained:** about 60 direct visits in the US on 22 December, against 20 or fewer on most days. They may be automated visits from US addresses,
  which the country rule cannot catch.
