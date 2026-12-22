# Why paid traffic to `/post` fell in November 2026

Status: findings (2026-11-14), read-only. Nothing in the Google Ads account or the app was changed. Companion to
[`post-ad-simpler-form.md`](post-ad-simpler-form.md) section 2c, which found that real (Indian) `/post` sessions fell from about 75 a day to about 30,
mostly paid. Account `4214066478`, account time zone Asia/Calcutta; the figures come from the Google Ads API (spend, clicks, impressions, change history),
run with read-only queries.

## The short answer
**The fall follows the account clean-up of 30 Oct to 1 Nov, not the site.** Poster-campaign spend dropped about 90% and clicks about 75% in the week of
2 Nov, then partly recovered. All the poster campaigns are losing most of their auctions on **rank** (64 to 83% of lost impression share), not budget (0 to
2%), so raising a budget will not bring the volume back.

## Daily account totals (all campaigns)
| Day | Spend Rs | Clicks | Impressions | Conversions | Rs per click |
|---|---|---|---|---|---|
| 24 to 29 Oct (average) | about 4,000 | about 230 | about 2,600 | about 20 | about 18 |
| 30 Oct | 5,108 | 136 | 1,234 | 15 | 37.6 |
| 31 Oct | 2,745 | 81 | 977 | 18 | 33.9 |
| 1 Nov | 1,683 | 130 | 1,296 | 11 | 12.9 |
| 2 to 9 Nov (average) | about 530 | about 100 | about 1,200 | about 5 | about 5 |
| 10 to 13 Nov (average) | about 1,100 | about 73 | about 830 | about 12 | about 15 |

## Poster campaigns only (the ones that send people to `/post`; the two seeker campaigns excluded)
| Week starting | Spend Rs | Clicks | Clicks a day |
|---|---|---|---|
| 12 Oct | 13,947 | 482 | 69 |
| 19 Oct | 15,834 | 566 | 81 |
| **26 Oct** | **24,498** | **706** | **101** |
| 2 Nov | 2,651 | 169 | 24 |
| 9 Nov (6 days) | 4,925 | 307 | 51 |

The two seeker campaigns (paused 10 Nov) were a large share of total clicks (346, 401 and 339 a week) but send visitors to search pages, not `/post`, so
they do not explain the `/post` fall.

## What changed in the account (change history, jayandh@finfolia.com unless noted)
- **27 Oct:** AI Max switched on for 8 campaigns; many keyword, ad and sitelink/callout changes; seeker campaigns reworked.
- **30 Oct 04:00** (r.jayandh@gmail.com): seeker campaign budgets and status changed.
- **30 Oct 16:00:** **39 keywords paused** (matches `ads_pause_free_keywords_backup.json`, the "free" keywords), 21 campaign-level negatives added, new ads.
  Clicks fell the same day (270 to 136) and cost per click rose to Rs 38 while the old keywords wound down.
- **1 Nov 09:00 to 10:00:** **139 new keywords** (owner and city terms) and 10 new ads; seeker CPC ceilings changed.
- **1 Nov 19:59:** **77 ad-schedule rules removed** across every campaign.
- **2 Nov onwards:** spend is about Rs 500 a day at Rs 3 to 7 a click, against about Rs 4,000 a day at Rs 16 to 18 before.
- **10 Nov:** both seeker campaigns paused.

## Why volume has not come back
- **Lost to rank, not budget.** Impression share lost to rank, 21 to 27 Oct versus 7 to 13 Nov: Rent Out 71% to 78%, Sell 64% to 83%, Lease 81% to
  80%, Generic 53% to 79%. Lost to budget is 0 to 2%. Daily budgets (Rent Out Rs 1,200, Sell Rs 1,100) are mostly unused (spend about Rs 400 a day).
- **Primary status "Limited: search volume"** on every poster campaign: the new keyword set is small and low volume.
- **Bidding is Target CPA** on all poster campaigns, with a CPC ceiling noted at Rs 25 (`seeker-intent-campaign.md`); that caps the auctions they can win.

## What this means for the form work
- The Details-onward numbers (Details to Preview about 51 to 53%, the blockers, the exits) do not depend on this.
- Fewer published ads per day is a **traffic** problem. A better form shows a smaller gain on about 30 Indian sessions a day than on about 75.
- The paused "free" keywords and the new owner and city keywords are deliberate clean-up (Apple's "free" wording finding, relevance), so this is a trade of
  volume for quality, not a fault. The question is whether to buy volume back.

## Options (not done; for the owner of the account to decide)
1. **Find out what the 39 paused keywords were worth.** Conversions and Rs per conversion by keyword for 15 to 29 Oct. If some converted at or below the
   Rs 100 to 107 target, bring those back (without "free" wording).
2. **Loosen the bidding on the poster campaigns** where rank is the limit: raise the Target CPA or the CPC ceiling in small steps, one campaign first
   (Metro Rent Out), and watch Rs per conversion for a week.
3. **Add volume with broader owner intent** (more cities and "post/list property" phrases) once the first two are understood.
4. **Judge it with the India filter on** in the admin Post-ad funnel, not the all-countries top row.

Check again in about a week: the 10 to 13 Nov days (12 conversions a day, Rs 15 a click) already look better than 2 to 9 Nov.
