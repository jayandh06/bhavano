# Organic traffic: what Analytics shows and what to do (2026-12-05)

## Status: actions 2 and 3 deployed to India 2026-12-05 (not US); action 1 done (key events and the `gtm.dom` tag); duplicate sending to Analytics fixed, see section 7; the rest is proposal. Search Console unchanged

What was built is in section 5.

India only. Follows [`traffic-and-paid-subscriptions-plan-2026-12.md`](traffic-and-paid-subscriptions-plan-2026-12.md) (Phase 3)
and [`semrush-snapshot-2026-11.md`](semrush-snapshot-2026-11.md).

Sources, read 2026-12-05: Google Analytics property `bhavano-23f72` (reports and Data API, including its linked Search Console
reports), Search Console (queries, pages, indexing, sitemaps) and a few live pages.

## 1. Where organic stands

Search Console figures inside Analytics, 28 days against the 28 before (both end 3 days before reading):

| | Last 28 days | Previous 28 days |
|---|---|---|
| Clicks | 292 | 159 |
| Impressions | 43,024 | 20,527 |

Growth is strong. Click-through is low (0.7%) and the average position is about 17. India is 94% of organic sessions, mobile 71%;
Bengaluru, Chennai and Hyderabad lead.

| Page type (last 28 days) | Clicks | Impressions | CTR | Avg position | Pages shown / clicked |
|---|---|---|---|---|---|
| Blog | 50 | 16,916 | 0.30% | 19.3 | 66 / 20 |
| PG ads | 42 | 6,189 | 0.68% | 8.7 | 217 / 26 |
| Locality pages | 32 | 5,491 | 0.58% | 23.3 | 1,135 / 29 |
| Coworking ads | 14 | 5,158 | 0.27% | 11.7 | 130 / 12 |
| City category pages | 16 | 2,596 | 0.62% | 32.7 | 217 / 14 |
| Other ads (flat, plot, house, commercial, villa, other) | 67 | 4,635 | 1.4% | 8 to 12 | |
| Home (mostly the brand name) | 56 | 455 | 12.3% | 2.8 | |

## 2. Analytics is misreporting (fix before judging anything)

- **`page_view`, `session_start`, `first_visit`, `user_engagement` and `scroll` are counted as key events** (for organic,
  `page_view` count and key events are both 7,518). Every session therefore counts as engaged: engagement rate reads 99 to 100% and
  key-event totals mean nothing.
- A `gtm.dom` event is being sent to Analytics (1,075 times from organic in 28 days), which looks like a GTM tag passing its trigger name.
- **"Organic Search" sessions (846) are far more than search clicks (about 290).** 324 of them start on `/post`, `/my-listings` or
  `/messages`, which robots.txt blocks, so they are not direct arrivals from a result. Returning signed-in users keeping an old
  organic attribution explains some; the 147 from new users are not explained (the delayed loading of GTM is a guess, untested).
  **Use Search Console clicks as the organic number.**
- Not organic, but distorting totals: a "Direct" spike with Singapore traffic around 20 Nov, and about 1,700 `facebook.com`
  referral sessions with about a second of engagement. Both look automated.

## 3. Actions, in order

| # | Action | Evidence | Effort |
|---|---|---|---|
| 1 | In Analytics, unmark the five automatic events as key events (first check that Google Ads imports none of them); fix the `gtm.dom` tag in GTM. | Section 2 | Under an hour, no deploy |
| 2 | **Ad page titles and descriptions.** Title is only the seller's text ("Mithra mens hostel"). Add type, locality and city; drop the leading "Contact for price". `apps/web/src/app/[city]/[[...rest]]/page.tsx`, `generateMetadata`. | PG and coworking ads: 11,347 impressions, 56 clicks, position 9 to 12 | Small code change |
| 3 | **Locality page titles.** "All Listings in Ghatlodiya, Ahmedabad" matches nothing people type. Say property, rent, sale, PG, with the count of ads, using only types that have inventory. | 1,135 pages shown, 29 clicked | Small code change |
| 4 | Improve locality pages already near page 1 (positions 8 to 20): more inventory, area text, links from the city page and from guides. | Same | Ongoing |
| 5 | Guides: link each to matching listing pages; write the next ones close to a transaction (area guides, deposits, rent agreements, selling) rather than definitions. | "What does BHK mean": 9,143 impressions in 3 months, 6 clicks. Searchers get the answer on the results page | Ongoing |
| 6 | **Indexing.** "Excluded by noindex" rose from 2,459 (23 Oct) to 6,963 (30 Nov). Not indexed 10.1K, indexed 8.5K, sitemap 2,665. Noindex on empty pages is by design ([`seo-indexing-cleanup.md`](seo-indexing-cleanup.md)), but find which links still lead Google to them. Examples not yet pulled. | Page indexing report | Investigate |
| 7 | Supply where demand is: a locality with one ad is noindex (`/bengaluru/iti-layout`, ranked 14th in November for a large search term). Claim campaign for imported PG and coworking ads; ask operators to link to their page. | Semrush snapshot, live page | Ongoing |

Not worth chasing now: city category head terms (position 33, large portals).

**SEO impact:** actions 2 and 3 change titles on indexed pages. URLs and canonicals stay the same. Positions can move for a few weeks,
so ship them once and do not keep rewording.

## 4. Measure

Monthly, from Search Console: clicks, impressions, and CTR for PG ads, coworking ads and locality pages. Rough aim, an estimate
rather than a forecast: 292 clicks per 28 days to 600 or more within 90 days.

## 5. Built: ad and locality page titles (actions 2 and 3)

**Ad pages (action 2)** were built in a separate change, merged first (PR 167): see
[`listing-meta-title-location.md`](listing-meta-title-location.md).

**Plain locality pages (action 3)**, `/{city}/{area}`: wording in `apps/web/src/lib/areaMetaTitle.ts` (tests beside it).
India only.

- `<title>` and description name up to three types the locality actually has, commonest first, and rent, sale or both:
  "Flats, PG & Plots for Rent and Sale in Ghatlodiya, Ahmedabad". The count of ads stays in the description, not the title,
  so the title does not change with every new ad. Inventory is the sitemap list, cached 10 minutes.
- Unchanged: URLs, canonicals, robots rules, H1, structured data, city and category pages.

Open: the locality H1 still reads "All Listings in …". Google may show the H1 instead of the title; check Search Console in a
few weeks and consider matching it.

Checked live after deploy (`sha-ecdbbe91`): Ghatlodiya, HSR Layout, Whitefield and New Town show the new titles; canonicals
and H1s are as before; ITI layout (one ad) is still noindex; the city page is unchanged. Compare locality-page CTR in Search
Console from early January 2027.

## 6. Done: automatic events are no longer key events (action 1, 2026-12-05)

`page_view`, `session_start`, `first_visit`, `user_engagement` and `scroll` were unmarked in Analytics (Admin, Data display,
Events). Checked first in Google Ads: the web imports of these are removed actions, no enabled campaign bids on an app-origin
goal, and they had only ever counted in "All conversions". Confirmed afterwards through the Admin API.

- **Not retroactive.** Compare engagement rate and key events only from 6 Dec 2026; both will read much lower, which is expected.
- Still open: the unused `Bhavano-GA4-Tag` key event.

## 7. Done: `gtm.dom` and duplicate sending to Analytics stopped (2026-12-05)

GTM version 14 removed the DOM Ready trigger from `FB_CONVERSIONS_API-1112805525054100-Web-Tag-GA4_Event`, which sent the event
name `{{Event}}` to Analytics. Checked on the live site: `gtm.dom` is gone, a custom event still arrives, and the Meta Pixel
sends the same events as before. Roll back with `python gtm_publish.py --rollback-to 13`. The check sent a test event,
`zz_gtm_check`, a few times; ignore it.

**Duplicates, fixed in GTM version 15.** The same tag forwarded every custom event to Analytics, including:

- Google's own `gtag.config` messages, which arrived as `page_view`: **four page views per page load**, one of them real.
- Events that already have their own GA4 tag, so these were counted twice (`signup_complete` was an even number on every one
  of the previous 35 days).

The tag now has an exception trigger, `Exception - already sent to GA4`: `gtag.*` and the 18 events with their own GA4 tag.
Checked on the live site: one `page_view` per load, a dedicated event once, an event with no tag of its own (such as
`post_step_view`, `ad_card_click`) still once, Meta receiving the same events as before. Roll back with
`python gtm_publish.py --rollback-to 14`. The check sent `zz_gtm_check` and one `open_in_app_dismiss`.

- **Not retroactive.** Before 2026-12-05 page views are inflated up to four times per full page load and the 18 events are about
  double. Do not compare across that date.
- **A new event that gets its own GA4 tag must be added to the exception trigger**, or it is counted twice again.

**Meta: `gtag.config` messages stopped, GTM version 16.** The Meta Pixel tag now has the exception
`Exception - Google gtag messages` (`gtag.*` only). Checked on the live site: one `PageView` per load, a custom event still
arrives, no `gtag.config`. Roll back with `python gtm_publish.py --rollback-to 15`.

**Meta Pixel: page views only, and disclosed (GTM version 17).** The pixel on the live site comes only from Tag Manager
(`NEXT_PUBLIC_META_PIXEL_ID` is not set, so the one in `layout.tsx` is off; leave it unset or page views are sent twice).
Its tag now fires on DOM Ready only, with the pixel's automatic configuration off, and the `gtag.*` exception from version
16 was removed as unused. Before this it also sent every custom event, and its template can pass the phone number in the
sign-up event's `user_data` to Meta. Checked on the live site: one `PageView` with no user details; a custom event reaches
Analytics but not Meta. Roll back with `python gtm_publish.py --rollback-to 16`.

`/privacy` (web, and its copy in the app) now says the pixel loads for every visitor. The web wording shows when the build
has a Tag Manager id. India only; the US container has no Meta pixel.
Web deployed to India 2026-12-05 (PR 178, `sha-9d271e79`, web only) and the wording checked on the live page. The app's copy
ships with the next app release.

Open:
- Whether the server-side Meta conversions are switched on in production was not checked, so the policy says "may send".
- In Meta Events Manager, check that automatic advanced matching is off for the dataset.
- The Tag Manager container also has an `ahrefs tag`, which the privacy page does not mention.

**2026-12-06: Meta ads stopped, Pixel to be removed.** [gtm-container-trim.md](gtm-container-trim.md) has the steps:
delete the Pixel_Template and GA4_Config tags, keep (and rename) `GA4_Event` and `Exception - already sent to GA4`, which
are the GA4 forwarding this section set up. `/privacy` drops the Meta paragraphs once that is published.

The second Google tag (`...GA4_Config`) is also still there; it was not seen to add hits.

## 8. Audience and reach, read 2026-12-21 (analysis only; nothing changed)

Analytics property `bhavano-23f72`, 6 to 20 Dec (after the duplicate-event fix), Data API; outcomes checked against production, read-only.

- **About a third of "users" are not our audience.** 5,470 users in all, 3,703 from India. Singapore "Direct" (624 sessions, 2 seconds) and
  about 920 `facebook.com` / `m.facebook.com` sessions from data-centre towns (Prineville, Lulea, Forest City, Boardman) look automated;
  none of the Facebook-referred visits in our database is from India. **Read every report with Country = India.**
- **India users by channel:** paid search 2,872 (78%), organic 418 (11%), direct 369, social 68 (nearly all WhatsApp and Facebook shares),
  AI assistants 33 (nearly all ChatGPT). 81% on phones. Returning users 509 (14%).
- **Search is growing, from a small base:** 552 clicks and 92,605 impressions (21 Nov to 18 Dec) against 215 and 29,039 in the 28 days before;
  average position 17 to 13. India organic users a week have been level since late November (197, 189, 216, 187).
- **One guide is a third of all impressions:** `/blog/karnataka-bhoomi-rtc-pahani-explained`, 32,469 impressions, 79 clicks (0.24%), position 7.9,
  visits of about 10 seconds. "What does BHK mean": 5,911 impressions, 3 clicks.
- **Single PG and plot ads do best:** position 2 to 8 and 2 to 6% click-through (for example a Bengaluru plot, 784 impressions, 29 clicks).
- **Shares are rare:** 237 visits to 37 links in 30 days, but uneven: the middle link got 2, the best 44. Plan: [`owner-sharing-2026-12.md`](owner-sharing-2026-12.md).
- **AI assistants:** 5 to 15 sessions a week in November, 23 and 19 in the last two; 6 sign-ups from ChatGPT since 6 Dec.
- **Analytics undercounts outcomes:** 257 users with `signup_complete` against about 640 ad sign-ups in the database. Use it for direction, the
  database for counts.

Order suggested: owner sharing; more PG and plot ads per area; links from the Karnataka RTC and Bhu Naksha guides to plots; bring visitors back
with saved-search alerts; keep ad facts complete for AI assistants.
