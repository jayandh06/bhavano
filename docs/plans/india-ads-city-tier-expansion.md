# Expand India owner ads to more cities, in tiers that can be switched off

Status: **T3A live since 2026-12-19 11:40 IST (day 0), ₹600/day in total.** T3B not built. Builds on
[google-ads-performance-analysis-2026-09.md](google-ads-performance-analysis-2026-09.md) (why the ads were
narrowed to 11 cities on 2026-09-28, and the "add a city back when it has depth" rule this plan replaces with
measured gates), [serve-only-ad-targeted-cities.md](serve-only-ad-targeted-cities.md) (the 37 served cities) and
[focus-on-ad-target-cities.md](focus-on-ad-target-cities.md) (`isPopular` = ad cities).

Ask: "expand the campaign to many more cities, tier-1, tier-2, tier-3, so if something goes wrong we can turn it
off; design based on what is working."

## 1. What the data says (owner campaigns, 19 Oct – 17 Dec 2026, read-only pulls)

**Account today:** 7 owner campaigns (4 intents x Metro, 3 x Other-Metro), all in one portfolio strategy
"Bhavano-TargetCPA" at **₹100**, presence-only targeting, ₹3,880/day. 11 cities.

**By intent (what to copy):**

| Campaign type | Spend | Posts | Cost/post | Purchases | Value per ₹1 |
|---|---|---|---|---|---|
| Metro Rent Out | ₹53.2k | 449 | ₹119 | 72 | 0.30 |
| Metro Sell | ₹28.9k | 209 | ₹138 | 40 | 0.36 |
| Other-Metro Rent Out | ₹14.8k | 119 | ₹125 | 27 | 0.49 |
| Other-Metro Sell | ₹13.3k | 107 | ₹125 | 16 | 0.38 |
| Metro Generic | ₹6.2k | 42 | ₹149 | 5 | 0.28 |
| Metro Lease | ₹6.1k | 47 | ₹130 | 7 | 0.47 |
| Other-Metro Lease (Max Conv, standalone) | ₹2.2k | 4 | **₹551** | 1 | 0.08 |

Best ad groups: Rent Out House/Apartment (₹113/post, 333 posts), Rent Out PG (₹106, best paid rate), Sell
House/Property Online (₹127–133), Rent Out Commercial (₹145–170 but high value). Weakest: Lease outside metros,
Sell Plot/Land (₹148–150), Sell Apartment in Other-Metro (1 purchase).

Best keywords by cost/post: rent my house (₹81), list your house for rent (₹95), post pg for rent (₹96), rent my
property (₹105), rent out property (₹111), post rental property (₹119). Expensive: lease out my house (₹210), sell
plot online (₹198), list commercial space for rent (₹182).

**By city (what tier each belongs in):**

| City | Spend | Posts | Cost/post | Value per ₹1 | Live listings now |
|---|---|---|---|---|---|
| Bengaluru | ₹29.9k | 267 | ₹112 | 0.48 | 536 |
| Delhi NCR (7 geos) | ₹25.1k | 162 | ₹155 | **0.11** | 311 |
| Hyderabad | ₹12.2k | 87 | ₹140 | 0.36 | 212 |
| Chennai | ₹11.6k | 81 | ₹144 | 0.29 | 191 |
| Kolkata | ₹9.8k | 79 | ₹124 | 0.54 | 155 |
| Pune | ₹7.8k | 79 | ₹99 | 0.45 | 138 |
| Mumbai (3 geos) | ₹7.6k | 69 | ₹110 | 0.27 | 145 |
| Jaipur | ₹6.8k | 52 | ₹131 | 0.27 | 69 |
| Ahmedabad | ₹6.3k | 53 | ₹118 | 0.43 | 103 |
| Lucknow | ₹5.9k | 40 | ₹150 | 0.30 | 67 |
| Coimbatore | ₹2.6k | 19 | ₹135 | 0.45 | 49 |

- The 11 cities hold **1,976 of 2,186** live listings. No other city has more than 9.
- **Metros are rank-limited, not budget-limited:** search impression share 16–22%, ~78% lost to rank, 0% to
  budget. More budget in the same cities buys little; growth has to come from new cities or better ad rank.
- Other-Metro is cheaper per click (₹19 vs ₹22) with higher impression share (31–34%).
- When the 26 other served cities were last targeted (25 Aug – 28 Sep, older copy and goals), most cost more per
  post than the metros and several spent ₹300–1,300 for zero posts (Patna, Surat, Dehradun, Chandigarh, Kochi).
  Mysuru, Vadodara, Thiruvananthapuram and Ranchi were cheap but on tiny samples.
- Keyword Planner volumes per city were read in the browser on 2026-12-20 (the API refuses them):
  [keyword-planner-by-city-2026-12.md](keyword-planner-by-city-2026-12.md).

**Conclusion:** copy Rent Out (House, PG, Commercial) and Sell (House/Property Online) into new cities. Do not copy
Lease, Generic or Plot. Keep new cities in the shared ₹100 portfolio: the standalone Max Conv test is the one
clear failure in the account.

## 2. Tiers

| Tier | Cities | Campaigns | Status |
|---|---|---|---|
| **T1** | Bengaluru, Hyderabad, Chennai, Mumbai, Pune, Delhi NCR (off 2026-12-19, back on 2026-12-20, off again 2026-12-23, section 6) | existing 4 Metro campaigns | keep |
| **T2** | Kolkata, Ahmedabad, Jaipur, Lucknow, Coimbatore | existing 3 Other-Metro campaigns | keep, no change |
| **T3A** | Bhubaneswar, Mysuru, Vijayawada, Chandigarh (with Mohali, Panchkula), Panaji, Vadodara, Dehradun, Nashik, Visakhapatnam, Nagpur, Thiruvananthapuram, Ranchi | 2 new | launch first |
| **T3B** | Surat, Indore, Kochi, Bhopal, Guwahati, Patna, Raipur, Rajkot, Madurai, Mangaluru, Kozhikode, Ludhiana, Amritsar, Kanpur | 2 new | only after T3A passes its day-28 gate |
| **T4** | smaller cities that are not served today (Salem, Udaipur, Jamshedpur, Varanasi, Agra, Meerut…) | — | not now: needs the site to serve them first (`isServed`, city pages) |

Existing campaigns are not renamed or restructured, because that would restart learning on the part that works.

### How T3A was chosen (rule, not city size)

A served city goes into T3A if it has **4 or more live listings today** (organic supply without ads), **or** got
**2 or more posts at under ₹450 each** when it was last targeted (25 Aug – 28 Sep). ₹450 is roughly what a post
cost in the metros then (Bengaluru ₹429), when the copy and goals were older. The other served cities go to T3B.

| City | Live listings (18 Dec) | Sept spend | Sept posts | Sept cost/post | Qualifies by |
|---|---|---|---|---|---|
| Bhubaneswar | 9 | ₹684 | 2 | ₹342 | both |
| Mysuru | 8 | ₹436 | 4 | ₹109 | both |
| Vijayawada | 7 | ₹289 | 0 | — | listings |
| Chandigarh | 7 | ₹338 | 0 | — | listings |
| Panaji | 6 | under ₹150 | — | — | listings |
| Vadodara | 5 | ₹846 | 4 | ₹211 | both |
| Dehradun | 5 | ₹521 | 0 | — | listings |
| Nashik | 5 | ₹366 | 1 | ₹366 | listings |
| Visakhapatnam | 4 | ₹177 | 0 | — | listings |
| Nagpur | 4 | ₹1,042 | 2 | ₹521 | listings |
| Thiruvananthapuram | 4 | ₹595 | 3 | ₹199 | both |
| Ranchi | 2 | ₹466 | 2 | ₹233 | Sept posts |

Moved to T3B despite being large markets, because neither signal is there: Surat (1 listing, ₹455 for 0 posts),
Indore (2 listings, ₹1,130 for 1 post), Kochi (3 listings, ₹292 for 0 posts), Bhopal (3 listings, ₹602 for 1
post).

Both signals are thin (₹150–1,100 of September spend per city, 4–9 listings), so this sets the starting order
only; the day-14 and day-28 gates decide which cities stay. An earlier draft of this doc picked T3A by city size;
it was replaced by this rule on 2026-12-18.

## 3. New campaign design (per T3 wave)

- **Two campaigns per wave:** `T3A-Rent Out Property (Owners)` and `T3A-Sell Property (Owners/Agents)`.
  Fewer, bigger campaigns, because a small city set gets few conversions.
  - Rent Out: ad groups House/Apartment, PG, Commercial.
  - Sell: House/Property Online only.
- **Keywords:** copy the T1/T2 phrase keywords from those ad groups, without those above ₹180/post. Attach the
  same shared negative lists.
- **Ads:** copy the current best RSAs unchanged (no city headline: nearly all already have the maximum 15 headlines).
  Landing page is the home page, as for India today.
- **Bidding:** join the "Bhavano-TargetCPA" portfolio (₹100), so the new campaigns learn from the account's
  history.
- **Targeting:** presence only, same ad schedule as T2.
- **Labels:** put a Google Ads label `Tier 1`, `Tier 2`, `Tier 3A`, `Tier 3B` on each campaign, so one filter
  shows and pauses a whole tier.
- **Budget:** T3A ₹600/day (Rent Out ₹350, Sell ₹250), about 15% on top of today's ₹3,880. T1/T2 budgets
  untouched, so the new tier cannot take money from them. T3B gets about ₹400/day when it opens.
- **Expected:** at ₹130–160 per post, about 4 posts/day, about 120 a month over 12 cities. That is roughly 30
  live listings per city after 2–3 months, the depth the September doc set as the bar.

## 4. Off switches and gates

**Switches, from coarse to fine:**

1. **Whole tier:** pause its campaigns (filter by label). T1/T2 are unaffected because budgets are separate.
2. **One city:** remove its location from the tier's campaigns. A script like `ads_narrow_other_metro_cities.py`
   with `--remove CITY` and `--restore`, dry-run by default.
3. **Automatic backstop:** a Google Ads automated rule on each T3 campaign: pause if cost over the last 7 days
   exceeds ₹1,500 with fewer than 4 "Post ad success" conversions. Email alert on firing.

**Daily report** (read-only script, can run as a scheduled task): spend, posts, purchases and value per tier and
per city. Use the ad numbers and also posts in our own database for those cities.

**Gates** (day 0 = launch; Smart Bidding needs about 2 weeks):

| When | Tier off if… | City removed if… |
|---|---|---|
| Day 7 | posts < 10 on ≥ ₹3,500 spend (backstop rule fires earlier) | — |
| Day 14 | cost/post > ₹250 | ≥ ₹1,500 spend with 0 posts |
| Day 28 | cost/post > ₹200, or value per ₹1 < 0.15 | ≥ ₹2,500 spend and cost/post > ₹300 |
| Day 28, marketplace | listings in the tier got almost no enquiries → add seeker ads there or slow the tier | — |

**Promotion:** a T3 city with 4 weeks at ≤ ₹140 per post, value per ₹1 ≥ 0.35 and ≥ 30 live listings moves into
the T2 campaigns (add its location there, remove it from T3). T3B opens only when T3A passes day 28.

## 5. Site changes that go with it

- No posting change: all T3 cities are already in the 37 served cities (post form, city pickers' "More
  cities", `/cities` and city pages such as `/nashik` already work, web and app).
- The home page needs no change: ad visitors land on "All cities" with the post card, which does not depend on
  the visitor's city.
- **Code update for the new ids: deployed to India 2026-12-19, `sha-6c93e112`** (web and bff, PR 325; the US does not need it; do it again for T3B):
  - `apps/web/src/lib/adLandingCard.ts` `AD_GROUP_INTENTS`: add the new ad group ids. Missing ids fall back to
    the generic card, so a PG or Commercial clicker would not land in the matching form.
  - `apps/bff/src/ads/campaign-names.ts`: add the new campaign and ad group names, or admin Page visits shows
    bare numbers.
- `isPopular` (header, footer and picker "Top cities"): **deviate from focus-on-ad-target-cities.md** and leave
  T3 cities out until each has 30+ live listings. Adding ten near-empty city hubs to every page's footer would
  link crawlers and users to thin pages. Promote a city to `isPopular` when it is promoted to T2. Flag this SEO
  point before changing it.

## 6. Inside T1, separate from expansion

Delhi NCR turns posts into payments at a third of Bengaluru's rate (value per ₹1 0.11 vs 0.48) on 25% of spend.
It is not a tier change, but it is the one city where moving it into its own campaign (own budget, still in the
portfolio) would give a separate off switch and budget control. Decide after T3A's first month.

**Stopped 2026-12-19, at the owner's request** (earlier than planned). 5 to 18 Dec, NCR took ₹7,900 of owner ad spend and its sellers paid ₹700.
- **Featured:** 0 of 62 NCR ads since the fee began, against 37 of 186 in Bengaluru, Pune and Kolkata. Before 5 Dec the rate was the
  same in both (8%), so the gap is recent and the sample small. All nine owners who opened a Featured checkout left it with no payment
  attempt recorded in Razorpay: no declines.
- **Demand:** 14 people showed interest across 323 live NCR ads in 30 days (6 interests per 100 ads, against 27 in those three cities).
- **Change** ([`ads_stop_delhi_ncr.py`](../../ads_stop_delhi_ncr.py)): the seven NCR locations removed from the four Metro owner campaigns;
  budgets cut so the money is saved, Metro-Rent Out ₹1,200 to ₹880 and Metro-Sell ₹1,100 to ₹550 a day. `--restore` undoes both, from a
  backup kept on the owner's PC. Metro-Seeker Intent still covers New Delhi, and NCR stays a served city on the site.
- **Budgets put back the same day, at the owner's request** (₹1,200 and ₹1,100; NCR stays off). The cut was sized on the 14-day average, but on
  15 to 18 Dec the two campaigns spent ₹1,637 and ₹1,146 a day, about ₹1,200 and ₹860 without NCR, so it would have held back the paying
  cities. `--restore` in the script would bring NCR back as well: do not use it for budgets alone.
- **Next checks** (value per ₹1 in these two campaigns, 5 to 18 Dec: Pune 1.39, Bengaluru 0.95, Hyderabad 0.83, Mumbai 0.57, Chennai 0.31; about
  0.84 together without NCR). 2026-12-26: under 0.70 together, go back to ₹880 and ₹550. 2027-01-02: Chennai under 0.40, stop its owner
  ads. Later: if Bengaluru and Pune stay above 1.00, give them their own campaign, perhaps with Kolkata (1.16). No higher bids or budgets until sales cover ad cost.
- **Not replaced by another city:** T3A (₹600/day) is about what NCR cost, the metros are limited by rank and not budget, and the large
  cities left (Surat, Indore, Bhopal, Kochi, Patna) did poorly in September. They wait for T3A's day-28 gate.
- **Put back 2026-12-20, about 15:09 IST, at the owner's request:** the seven NCR locations are in the four Metro owner campaigns again
  (`--restore`, read back). Budgets unchanged (₹1,200 and ₹1,100), so NCR now shares them with the other metros. The condition suggested
  for bringing it back, enquiries closer to the other metros, had not been checked. 20 Nov to 19 Dec: NCR cost about ₹15,200 and
  returned about ₹1,200 (₹8 per ₹100). The 26 December check covers 19 to 25 December, when NCR was off for about one day only, so it must
  split NCR from the other cities before applying the 0.70 rule. To stop it again, move the old backup file aside and run the script with
  `--apply`; that also cuts the two budgets.
- **Stopped again 2026-12-23, 12:47 IST, at the owner's request**, with `--apply --keep-budgets`: the 28 locations (seven in each of the four Metro owner
  campaigns) removed and read back; budgets unchanged (₹1,200 and ₹1,100). 5 to 22 Dec: NCR ₹9,959 spent, ₹997 back, 0 of 78 ads with Featured
  ([figures](google-ads-returns-by-campaign-and-city-2026-12.md)). For the 26 December check, NCR was on from 20 December, 15:09 to 23 December, 12:47.
  To bring it back: `--restore`, with `ads_stop_delhi_ncr_backup_2026_12_23.json` (on the owner's PC) beside the script.

## 7. Rollout

**Bidding decided 2026-12-18:** the T3 campaigns share the "Bhavano-TargetCPA" portfolio (₹100 target, ₹40 click cap); the
owner chose this over a separate T3 strategy at ₹130. **Keywords:** copied from T2, city-named ones rewritten for every
T3A city form (mysore, vizag, trivandrum, baroda, goa, mohali…), plus the T1 owner city patterns for Rent Out.

**Built 2026-12-19** with [`ads_create_t3a_campaigns.py`](../../ads_create_t3a_campaigns.py), read back from the account:

| Campaign | Campaign id | Ad group | Ad group id | Keywords |
|---|---|---|---|---|
| T3A-Rent Out Property (Owners), ₹350/day | 24655290394 | 2.1 House/Apartment | 202849940773 | 155 |
| | | 2.2 PG | 211402804748 | 54 |
| | | 2.4 Commercial | 206554643681 | 91 |
| T3A-Sell Property (Owners/Agents), ₹250/day | 24648796025 | 1.1 House/Property Online | 206554643721 | 139 |

- 14 locations each (12 cities, Mohali, Panchkula). Labels Tier 1, Tier 2 and Tier 3A are on all owner campaigns.
- Left out: "post shop for rent" (Google wrongly flags it as drug-related), "list commercial space for rent" (₹182/post),
  Google-generated assets, and the negative brand list (the API refused it on an earlier campaign).
- Two settings a new campaign does not inherit were matched to T2 after creation: audiences to observation only, and
  app conversion goals off. The script now does this itself; `--match-settings` re-checks it.
- The API token allows a limited number of changes a day (explorer access); one full validate or create uses ~780.

**Pause rule added 2026-12-19** (India account, Tools > Bulk actions > Rules, rule 63190688, on, not yet run): daily 11:00-12:00 IST,
last 7 days, pauses an enabled campaign whose name contains `T3A-` if cost > ₹1,500 and `Ad posts` < 4; emails only on changes or
errors. `Ad posts` is a custom column (Conversions, action "Post ad success" only), because Conversions also counts payments.
Google's preview: 0 campaigns would change. T3B will need its own rule, or a wider name filter.

The first limits (₹3,000, under 8 posts) were lowered the same day: ₹350 and ₹250 a day is about ₹2,450 and ₹1,750 a week, so
they would rarely or never have fired. The ratio is unchanged (₹375 a post). Revisit the limits if the budgets change.

**Enabled 2026-12-19 11:40 IST** at the owner's request, after Google approved all 7 ads. Read back: both campaigns, all 4 ad groups
and all 7 ads eligible. Gate dates: day 7 = 2026-12-26, day 14 = 2027-01-02, day 28 = 2027-01-16. The daily report is not built;
instead [`ads_t3a_checkpoint.py`](../../ads_t3a_checkpoint.py) (read-only) reports tier, campaign, ad group and city results against
the gates, and three one-time scheduled tasks in the owner's Claude app run it at 12:15 IST on those dates. They report only and change nothing.

1. Owner's OK on this plan (tiers, budgets, gates).
2. Script `ads_city_tiers.py` (dry-run default): creates the T3A campaigns paused, copies ad groups, keywords,
   negatives and RSAs, adds the labels, sets the locations. Owner reviews them in the UI and enables them.
3. Add the automated rule and the daily report, and the landing-card and campaign-name ids (section 5).
4. Day 7/14/28 checks against the gates; record each decision in this doc.
5. T3B only after T3A passes day 28.

## Changes after launch
- **2026-12-20:** campaign-level phrase negative `airbnb` added to both T3A campaigns. "how to rent out property on airbnb" took 2 of the first 7 clicks (₹40 of
  ₹176). No other India campaign had an airbnb search in the last 30 days, so it was not added elsewhere. No budget or bid change.
