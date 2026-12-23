# Google Ads keyword ↔ ad group audit (2026-10)

Read-only review: does every enabled ad group carry keywords that match its intent, and what are
those keywords actually matching? Window **2026-09-28 → 2026-10-04** (after the 09-28 changes in
[`google-ads-performance-analysis-2026-09.md`](google-ads-performance-analysis-2026-09.md)).
Data: `ads_keyword_audit.py` (writes `ads_keyword_audit.out.txt`).

## Applied 2026-10-05 (proposals 1–7, via `ads_apply_keyword_audit.py`)

Approved by the owner; bidding untouched. Differences from the proposals as written:
- PG: `pg listing site` became **`list pg online`** — "pg listing site" also reads as a seeker
  looking for a site that lists PGs.
- The Lease 3.1 owner keywords went into **both** Metro and Other-Metro 3.1 (Metro 3.1 only had two
  keywords).
- Seeker exact negatives were added at **campaign** level (both Metro and Other-Metro Sell / Rent
  Out), not per ad group.

New keywords were `UNDER_REVIEW` at read-back; a few show `RARELY_SERVED` (low volume, as
expected for the long-tail ones). The PG ads were already owner copy ("PG Owner? Post Ad Free",
"Fill Vacant PG Rooms"), so no ad change was needed.

**Follow-up ~2026-10-12:** compare the new Lease 3.2 owner keywords with `lease house online`;
pause it if they carry the conversions (proposal 3), and drop the conflicting `lease house`
ad-group negative only if it is kept. Re-run `ads_keyword_audit.py` for leakage.

## Verdict

Most ad groups are right: Generic, Sell 1.1 / 1.2 / 1.4, Rent Out 2.1 and Metro Lease 3.1 carry
genuine poster (owner/agent) keywords and convert. Three keywords are the wrong side of the
marketplace — what a *seeker* types — and they are where most of the waste sits.

| Ad group | Keyword(s) | Why wrong | Spend / post-ad conv |
|---|---|---|---|
| Rent Out 2.2 PG (both campaigns) | `coliving pg`, `colive pgs` | People looking for a PG, not PG owners. Every search term is a seeker ("pg in madhapur hyderabad", "best pg in bangalore", "gents pg near me"). | ₹3,181 / 0 (1 registration) |
| Other-Metro Lease 3.1 Commercial | `lease office space` | Someone wanting to *take* an office ("coworking space lucknow", "office on rent noida", "furnished offices for rent"). | ₹840 / 0 |
| Lease 3.2 Residential (both) | `lease house online` | Tenant phrasing (already noted in the 09 analysis). Terms: "house for lease in adambakkam", "lease 2bhk near me", "house for rent". It also *conflicts* with the ad group's own phrase negative `lease house`, which blocks the keyword's exact query. | ₹2,178 / some — the owner phrase `lease my house` beside it converts far cheaper (6 conv for ₹588) |

## Proposals (need approval)

1. **Rent Out 2.2 PG:** pause `coliving pg` + `colive pgs`; add owner keywords — "list my pg",
   "advertise pg for free", "pg listing site", "get tenants for my pg", "post pg ad", "pg owner app".
2. **Other-Metro Lease 3.1:** pause `lease office space`; add "lease my office space",
   "list office space for lease", "give my shop on lease".
3. **Lease 3.2:** add "lease out my house", "give house on lease", "post house for lease",
   "lease my flat"; pause `lease house online` once those have a week of data. Remove the
   conflicting ad-group negative `lease house` only if `lease house online` is kept.
4. **"near me" negative (phrase)** on Metro + Other-Metro Rent Out and Other-Metro Lease (Metro
   Lease already has it). Owners don't search "near me"; ~₹250 of "1rk near me", "2bhk on rent near
   me", "house rent near me" leaked through 2.1 this week despite the 09-30 bycatch pauses.
5. **Seeker exact negatives** in the poster campaigns: "property for sale in bangalore by owners",
   "plot for sale", "property buy", "free house searching app" (Sell 1.1); "good house renting
   apps", "best rental sites in hyderabad", "house rent app" (Rent Out 2.1); "shop on rent jaipur",
   "commercial warehouse for rent", "warehouse in pune for rent" (Rent Out 2.4).
6. **Generic Ad group 1 (both):** pause `coworking space`, `coworking rental` — seeker words, no
   spend this week but nothing poster about them.
7. **Dormant groups** — Sell 1.3 Villa, Sell 1.5 Commercial, Rent Out 2.3 Villa: right intent,
   ~0 impressions; keywords are too long-tail. Either broaden ("sell my villa", "sell independent
   house", "sell my shop", "sell office space", "rent out my independent house") or leave dormant.

## Outside keywords, but affects every ad group

- **Shared tCPA portfolio.** On 2026-10-04 all 9 campaigns, *including Metro-Seeker Intent*, were
  moved to one portfolio `Bhavano-TargetCPA` at **₹75**. This week's poster CPAs were ₹150–400, so
  expect delivery to drop sharply; and pooling the seeker campaign with poster campaigns is what
  [`seeker-intent-campaign.md`](seeker-intent-campaign.md) set out to avoid.
- **`property ad posting sites` paused in Metro-Generic (2026-10-04).** It was that campaign's
  biggest keyword (₹2,798, 8 conv, CPA ₹350 vs campaign ₹268). Still enabled in Other-Metro.
- **Overlap.** "free property listing site(s)" style queries are matched by Generic, Sell 1.1 and
  Rent Out 2.1 at once. Not wrong — they all convert — but Sell 1.1's top keyword
  (`free property listing site`, ₹2,175, 12 conv) is generic, not sell-specific.

## Seeker campaign keywords

Correct for seekers, but: Buy ad groups get ~0 impressions (portals outbid us); Bengaluru Rent
spent ₹1,083 with 0 saved searches; its only conversion is a "Post ad success" from Kolkata Rent.

## Poster keyword cleanup, 2026-10-27
Audit of the owner/poster campaigns (Metro-* and Other-Metro-*, not the seeker ones), last 30 days: 284 live keywords, 139 with no impressions; 5 keywords spent
₹150 or more with no conversion (₹1,231 of about ₹66k); no live keyword with quality score 4 or below; no duplicate within a campaign and only 4 across campaigns.
- **Junk keywords removed (not paused) by the owner in the Ads UI** while the script was being prepared: 34 criteria, all with zero impressions. Competitor names
  (99 acres, 99acres rent house, property 24, olx rent for house, justco coworking space, home4rent), unrelated phrases (apna ... kaise beche, digital products
  selling websites free, noida property rates, corporate leasing companies), tenant-side phrases (house for rent, house rent, rent house, lease house), plus
  "i want to rent my property to brands / zepto" and "vj indiworks kothrud". `ads_clean_poster_keywords.py` would have done the same removal, with a JSON backup and
  `--restore`; it found nothing left to remove.
- **Competitor negatives added by `ads_clean_poster_keywords.py`:** 23 phrase-match negatives on all 9 poster campaigns (189 operations, validated first): olx, 99acres,
  99 acres, magicbricks, magic bricks, quikr, quicker home(s), nestaway, commonfloor, sulekha, squareyards, square yards, makaan, proptiger, home4rent, justco, zolo,
  colive, stanza living, housing.com, housing com, property24. Competitor-name search terms had cost ₹219 for 5 clicks and 0 conversions in 30 days.
  **"nobroker" was first skipped** because the live keyword "nobroker post free ad" would be blocked by it; the script checks each negative against the keywords we keep.
  Later the same day the owner asked to remove that keyword (Metro-Generic and Other-Metro-Generic Post Ad Intent, Ad group 1; 0 impressions in 30 days) and add "nobroker":
  both done by the script (11 operations), so the negatives are now 24 phrases on 9 campaigns. The two removed keywords are in `ads_removed_keywords_2026-10-27.json` and can be
  re-created with `--restore` (which also removes the 9 negatives recorded there).
- Left alone on purpose: "lease property online" (₹273, 0 conversions: a real owner phrase with a small sample), the 100 or so zero-impression city and category
  long-tail keywords in Metro-Rent Out (no cost), and the five 0-conversion keywords above ₹150 other than that (3 to 14 clicks each).
- Rollback of the negatives: remove them in the Ads UI (Negative keywords list of each poster campaign). `--restore` only re-creates keywords the script itself removed,
  from `ads_removed_keywords_2026-10-27.json`; no such file exists because the owner had already removed the junk keywords.

## Adding proven converters, 2026-10-27
In the last 30 days 126 search terms led to a "post ad" conversion in the owner campaigns, and only 9 were keywords (the rest came through phrase matches of other keywords).
`ads_add_owner_converting_keywords.py` (dry run, Google-validated, applied: 19 operations) added **19 phrase-match keywords**, each in the ad group where the term already converts:
- Metro-Rent Out, Ad Group 2.1: rent my property, post property for rent in bangalore, post property for rent, rent out property, free listing of property for rent, post property for rent free.
- Metro-Generic Post Ad, Ad group 1: free property ads posting sites in india, free property listing sites, post your property for rent, post property ad.
- Metro-Sell, Ad Group 1.1: post free property ads, free posting property ads, property sell, free real estate ads, free property sale sites.
- Other-Metro: Rent Out 2.1 "property post for rent"; Generic "free property listing"; Sell 1.1 "property selling websites"; Sell 1.2 "sell your flat".
About 50 conversions in 30 days came from these terms. **Left out on purpose:** "property sale" (phrase match also catches buyers: "property sale in <city>"), tenant-side terms ("house for rent",
"best app for room rent", "free app to search house for rent", "how to rent a house in bangalore"), "freeperty" (₹338, one conversion) and "renting sites" (₹146 for 2 clicks).
Why this is safe for quality score and ad rank: new keywords have their own quality score and do not change the existing keywords'; no broad match, no new ad groups, ads untouched.
**Check after about 14 days:** pause any of the 19 with quality score 4 or lower, or CPC above about ₹60 with no conversion. Rollback: `python ads_add_owner_converting_keywords.py --remove`.
Not done: category-gap keywords (PG, coworking, agents); check search volume before adding them.

## Free keywords and ad relevance, 2026-10-27
Landing page experience is average or above on every scored owner keyword; the weak score is **ad relevance** (31 of 79 below average). Much of it comes from keywords that say "free"
while the ads do not: the owner ads deliberately stopped saying "free" on 2026-09-30 and 2026-10-12 so it would not prime resistance to the paid Featured upsell, although posting is free
today (every listing fee is 0). Options considered: put "free" back into the ads of the free-keyword ad groups, split Generic "Ad group 1" into themed ad groups, or take the "free"
keywords out. The owner chose to take them out of the keyword list, and keep "free" out of the ad copy (`ads_free_ads_relevance.py`, which drafted the ad and ad group version, was
never run).
- **Numbers (30 days, live owner keywords):** 62 contain "free": 32% of spend (₹21.2k of ₹66.5k), 118 of 412 conversions (29%), CPA ₹180 against ₹154 for the rest. Removing all of
  them would lose about 118 conversions a month, so only the ones with no conversions went.
- **Removed (not paused) by `ads_remove_free_keywords.py`, validated first, 30 operations:** the 30 live "free" keywords with no conversion in 30 days (30-day spend ₹1,269; 10 of them were
  below average on ad relevance), mostly Metro-Generic and Other-Metro-Generic "Ad group 1" (for example "free ad posting for house rent", "free ad posting for property sale",
  "post free rental ads online", "post free ad for flat on rent", "free ad posting for rental property" in Other-Metro, ₹353 with no conversion). Backup:
  `ads_removed_free_keywords_2026-10-27.json`; `python ads_remove_free_keywords.py --restore` re-creates them.
- **Kept:** the 23 "free" keywords that earned conversions (for example "free property listing site" 33 conversions, "post rental property for free" 14, "free property ads posting sites" 13,
  "post free ad for rent" 6) and the 9 added the same day by `ads_add_owner_converting_keywords.py` (no data yet; the script protects them).
- **Expect:** a small gain at most. The keywords left are the ones that earn, and several still score below average on ad relevance (for example "post rental property for free",
  "post free ad for rent", both quality score 8). Their price is the relevance gap; the remaining way to close it without "free" in the ads is a decision to allow "free" in the Generic
  ad group's ads again, or to accept it.
- **Check in about 14 days:** quality score and ad relevance for the kept "free" keywords, total post-ad conversions against the 118 baseline.

### Do "free" keywords hurt Featured purchases? Re-measured 2026-10-27
`python ads_free_keyword_performance.py` (read-only, ad-group level, since 2026-09-20, the day purchase conversions started uploading): 8 ad groups have an enabled "free" keyword (Generic Ad group 1 in both
city groups, Rent Out 2.1 in both, Sell 1.1 in both, and the Sell 1.5 junk group).
| | clicks | posts | posts per click | Featured purchases | per click | per post |
|---|---|---|---|---|---|---|
| Ad groups with a "free" keyword (8) | 1,766 | 339 | 19.2% | 48 | 2.72% | 14.2% |
| All other ad groups (48) | 2,118 | 170 | 8.0% | 26 | 1.23% | 15.3% |
So the September finding ("post at about twice the rate but only half as many go on to boost") **no longer holds**: the share of posters who buy Featured is the same (14% against 15%),
and the "free" ad groups produce 65% of all Featured purchases (48 of 74). Caveats: ad-group level, so a group counts as "free" even if only some of its keywords say it (Rent Out 2.1 has 6 of
about 135); "all conversions" counted; small numbers. Consequence: do **not** remove the 23 earning "free" keywords; the earlier reason for keeping "free" out of the ad copy (priming resistance to the
upsell) is not supported by this data and can be revisited with an ad test (see `ads_free_ads_relevance.py`, not run).

### A second ad with "free" in six ad groups, 2026-10-27
Chosen over splitting the Generic ad group or removing more "free" keywords: keep the existing ad (no "free") as the control and add a second responsive ad that mirrors the "free" keywords,
so Google rotates the two and the "free" keywords finally have an ad that says "free". `ads_free_ads_relevance.py` (dry run, Google-validated, then applied) created **6 ads**, nothing paused or removed:
| Ad groups | New ad | Path |
|---|---|---|
| Metro-Generic and Other-Metro-Generic, Ad group 1 | "Post Free Property Ads", "Free Property Ads Posting Site", "Free Real Estate Ads Posting", "Advertise Property For Free" ... | /post/free-ads |
| Metro-Rent Out and Other-Metro-Rent Out, Ad Group 2.1 | "Free Rental Listing Site", "Post Rental Property Free", "List Your Property For Rent" ... | /post/rent-free |
| Metro-Sell and Other-Metro-Sell, Ad Group 1.1 | "Free Property Listing Site", "Post Free Property Ads", "Free Property Sale Ads", "Free Real Estate Ads" ... | /post/sale-free |
Descriptions say "Zero platform fees to post", "no broker" and "Upgrade to Featured later", which are true today (all listing fees are 0). Final URL is the home page, as for the existing ads (the posting card follows the ad group,
which did not change).
- **Not done:** the ad group split from the earlier draft (no new ad groups, no web change).
- **Judge it in 14 to 21 days:** per ad (Ads UI > Ads, segment by ad), compare "Post ad success" and "Boost purchase" conversions per click for the two ads in each group; pause the loser. Also check ad relevance
  for the "free" keywords (Keywords tab, quality score columns). Google rotates for clicks, so an uneven split is normal.
- **Rollback:** `python ads_free_ads_relevance.py --rollback` pauses the six new ads (found by their /post/free-ads, /post/rent-free, /post/sale-free paths); the old ads are untouched.

## Ad rank quick fixes, 2026-10-27
Checked first: landing page experience is average or above everywhere, expected CTR is mostly above average, and 23 of 40 enabled ads were rated Excellent. The gaps were extensions and one weak campaign.
`ads_relevance_assets.py` (dry run, Google-validated, applied as 83 operations; backup `ads_relevance_assets_backup.json`, `--rollback` undoes it):
- **Other-Metro-Seeker Intent ads:** its four Rent ads were a plain city swap of the Bengaluru ad and rated Poor (Ahmedabad, Lucknow) or Average (Coimbatore, Jaipur). Each city now has a new ad with 15 headlines and
  4 descriptions (city plus house / 2BHK / PG / apartments / rental homes variants, no "verified"); the old ads are **paused, not removed**. New ads show strength PENDING until Google rates them.
- **Sitelinks:** the same 4 sitelinks Metro-Seeker uses are now linked to Other-Metro-Seeker (it had none).
- **Images:** the 6 image assets of Metro-Generic are now also linked to Metro-Rent Out, Other-Metro-Rent Out and Metro-Lease (they had none).
- **Callouts:** 7 owner campaigns (Generic, Rent Out, Sell in both city groups, and Metro-Lease) got a campaign-level set of 7: Zero Brokerage, Free to Post Ads, Direct Owner Contact (the accurate account callouts)
  plus Photos & Video Uploads, Post In 2 Minutes, Message Tenants Directly, Reach Buyers & Tenants. A campaign-level set replaces the account-level one for that campaign, so the account callout
  "Verified Listings" no longer shows on the owner campaigns.
- **Open issue, not changed:** "verified" claims remain on the seeker side: the account callout "Verified Listings" (still on the seeker campaigns) and the Metro-Seeker ads ("Verified Rental Listings", "Browse verified flats...").
  `docs/plans/metro-seeker-sitelinks.md` records that the product has no verified-only listings, so these can be disapproved as misleading or are simply untrue. Recommend replacing them (for example
  "Owner-Posted Rental Listings"). Needs a decision, because it touches the seeker campaigns that are running.
- **Still to decide (cost money):** a modest Target CPA increase (owner campaigns lose 51 to 67% of impressions to rank, none to budget), keyword insertion in headlines for the big mixed ad groups, and bids by city and hour once
  conversions per city and hour are measured.

### Removing the "free to post" claims, 2026-12-19

Property, PG, coworking and storage ads have carried a platform fee since 2026-12-05 (₹50; raised to ₹99 in admin by the owner on
2026-12-19), but the India ads still said posting was free. Removed, approved by the owner:
- **Callout "Free to Post Ads"** (asset 416702112248): from the 9 enabled owner campaigns (T3A included) and from the account level.
- **Sitelink "Post Property Free"** (asset 414440133494, 414472575872, 414633887316, 414648346086): from the same 9 campaigns and the 2 paused Other-Metro-Lease campaigns.

Only the links were removed; the assets stay in the library, so they can be linked again. Checked afterwards: no enabled ad, sitelink or
callout says posting is free (the seeker ads' "Search Rentals Free" is true and stays). The owner campaigns now have 5 sitelinks and 6
callouts each. `ads_relevance_assets.py` no longer adds the callout.

**Replacement sitelink, same day, approved by the owner:** "Post Your Property" (asset 449899693102, same `/post` page, descriptions and
tracking suffix as the old one) linked to the 9 enabled owner campaigns, so 6 sitelinks each. In Google review when added.

### Removing the "verified" claims, 2026-10-27
Scan: 110 ads in the account mention "verified" ("Reach Verified Tenants" 31 times, "Verified Rental Listings", "Verified Sale Listings", "Browse verified flats...", "...verified buyer inquiries", lease ads), plus 4 "Buy Property"
sitelinks ("Browse verified listings online") and the account callout "Verified Listings". The product has no verified-only listings, so these are claims we cannot back (misleading-ad risk). Only what is serving now was touched:
27 ads (Metro-Seeker 7, Metro-Rent Out 4, Metro-Sell 5, Metro-Lease 2, Other-Metro-Rent Out 4, Other-Metro-Sell 5), 7 sitelink links, the callout. Ads that are paused, or in paused ad groups or campaigns, still contain the word and are left as they are.
`ads_remove_verified_claims.py` works in two phases because Google cannot edit ad or sitelink text and a gap while new text is reviewed would cost impressions:
1. **Phase 1 (done, 40 operations, validated first):** created the replacement ads ("Reach Tenants In Your City", "Owner-Posted Rental Listings", "Owner-Posted Sale Listings", "Get Tenant Enquiries Directly", "Reach PG Seekers In Your City"...; the word is simply
   dropped from descriptions), a callout "Owner-Posted Listings" and 4 sitelinks "Browse listings online". The old ones are untouched and still serve. Backup: `ads_remove_verified_claims_backup.json`.
2. **Phase 2 (pending):** `python ads_remove_verified_claims.py --status`, and once the new ads show APPROVED, `python ads_remove_verified_claims.py --finish` pauses the old ads (never removes) and unlinks the old callout and sitelinks.
   `--finish` only touches items whose replacement is approved. At the time of writing the new callout and sitelinks were APPROVED and the 27 ads still under review.
`--rollback` pauses the replacement ads and unlinks the replacement assets.

### Keyword words missing from headlines, 2026-10-27
Ad relevance compares the ad with the keyword, so a keyword word that appears in no headline of the ad group hurts. Live keywords weighted by 30-day spend, words missing from every headline:
- Rent Out 2.1: "best" and "place" ("best place to list apartment for rent": cost 3,486, 25 conversions), "advertisement" (436); Generic Ad group 1: "rental" (4 keywords, 1,375, 11 conversions), "apartment", "house", "advertising";
  Sell 1.1: "advertise"; Sell 1.2: "classified" (490); Lease 3.2 and Bengaluru seekers: "apartment" (583 and 1,490); Rent Out 2.4: "property" (10 keywords, 966).
`ads_keyword_headlines.py` adds one new ad per ad group (path /post/kw-match), a copy of the group's main ad with the "verified" wording stripped and its last generic headlines swapped for ones carrying the missing words
("Advertise Rental Property", "Apartment Rental Ads", "Apartment Classified Ads", "Rent Out Your Property"...). Nothing paused or removed.
- **Created now (6, validated first):** Generic Ad group 1 and Sell 1.2 and Rent Out 2.4 in both city groups.
- **Waiting (5 groups at the 3-ads-per-group limit):** Rent Out 2.1 (Metro and Other-Metro, the 3,486 keyword), Sell 1.1 (both) and Lease 3.2. They free up when `ads_remove_verified_claims.py --finish` pauses the old versions; then rerun
  `python ads_keyword_headlines.py` (it skips groups that already have the ad). Metro-Seeker "apartment" headlines are deferred until the replacement seeker ads are final.
- Rollback: `python ads_keyword_headlines.py --rollback` pauses these ads. Re-measure ad relevance (Keywords tab) in about 14 days, together with the free-ads test and the verified-claims fix.

### Star keyword ad groups, 2026-10-27
One ad group per keyword is a poor idea for a whole account (close variants make the "perfect" match leak, and about 370 conversions a month spread over hundreds of groups gives bidding and ad tests almost no data), but it is worth it for the few
keywords that carry the conversions and whose ad relevance lags. `ads_star_keyword_groups.py` (dry run, Google-validated, applied: 24 operations) created **8 star ad groups**, each in the same campaign as the original, with one keyword
(same text and match type) and one ad written for exactly that keyword (12 headlines, 4 descriptions):
| Keyword | Campaigns |
|---|---|
| best place to list apartment for rent (25 conversions, ₹3,486) | Metro-Rent Out |
| free property listing site (33 + 14 conversions) | Metro-Sell, Other-Metro-Sell |
| post rental property for free (14 + 3) | Metro-Rent Out, Other-Metro-Rent Out |
| free property ads posting sites (13 + 4) | Metro-Generic, Other-Metro-Generic |
| post free ad for rent (6) | Metro-Generic |
The **original keywords stay enabled** in their old ad groups: Google serves one ad per search, so old and star compete for 14 days and the better one wins. Nothing was paused or removed.
Home page card: the posting card follows the ad group id, so the new ids were added to `AD_GROUP_INTENTS` in `apps/web/src/lib/adLandingCard.ts` (rent_home for rent ones, sell_property for the two Sell stars; "free property ads posting sites" keeps the generic card)
and to `apps/bff/src/ads/campaign-names.ts` for the admin names. Needs a web and BFF deploy.
**Judge in 14 days** (Ads UI > Keywords, same keyword text, two rows): impressions, conversions and cost per conversion for the star against the original, plus quality score and ad relevance. Pause the loser (the original if the star wins).
Rollback: `python ads_star_keyword_groups.py --rollback` pauses the star ad groups.

### Empty Rent Out Villa ad groups, 2026-10-27
Google's recommendation "1 ad group does not have any keywords" (+11.3%) points at "Ad Group 2.3 - Rent Out Villa/Independent House". It exists in Metro-Rent Out and Other-Metro-Rent Out with enabled ads, but all four of its keywords
("rent out villa online", "list bungalow for rent", "post independent house for rent", "rent out my independent house") were paused on purpose: zero impressions in 30 days, "a demand problem, not a wording one"
(`ads_keyword_cleanup_2026_10_08.py`). The +11.3% is Google's generic estimate and is most likely 0 here, because there is little search volume.
`ads_add_villa_rent_keywords.py` (dry run, Google-validated, 8 operations) added four different, owner-voice phrases from `owner-keywords-by-category-and-transaction.md` to both groups, PHRASE match: rent out my villa,
put my villa on rent, list my villa for rent, find tenants for my villa. A keyword with no search volume costs nothing, so this is a free test and clears the flag. **If both groups still have zero impressions after 30 days (about 27 November), pause the
ad groups instead.** Rollback: `python ads_add_villa_rent_keywords.py --remove`.

### AI Max for Search, 2026-10-27
Found while reading Google's "Turn on Final URL expansion" card: `campaign.ai_max_setting.enable_ai_max` is **True on 11 campaigns** (all enabled owner campaigns, Metro-Lease, Metro-Seeker, and the paused ones); off only on Other-Metro-Seeker (created through the API) and the paused Performance Max.
It was not set by us on purpose. Its contribution, from the search term report split by `segments.search_term_match_source` (last 30 days):
| | impressions | clicks | cost | conversions |
|---|---|---|---|---|
| Owner campaigns, matched by our keyword | 8,065 | 743 | ₹25,815 | 156 (CPA ₹165) |
| Owner campaigns, AI Max (keywordless + broad) | 33 | 2 | ₹23 | 0 |
| Owner campaigns, source "unknown" | 955 | 101 | ₹3,567 | 5 (CPA ₹717) |
| Seeker campaigns, AI Max broad | 96 | 8 | ₹247 | 0 |
So AI Max-matched traffic is negligible and has not converted. Its other parts carry risk: automatic headline rewriting (could reintroduce claims such as "verified") and final URL expansion (breaks the per-ad-group landing card and tracking).
Decision (owner, 2026-10-27): turn it off if it proves not useful; the numbers say so. `ads_turn_off_ai_max.py` (dry run lists 8 enabled campaigns; `--rollback` turns it back on) was written, but **Google's validation rejected the change
("This feature is only available for campaigns with AI Max enabled") and then rate-limited the API (retry in about 23 minutes).** Not applied yet. If the API cannot disable it, do it in the Ads UI: Campaign > Settings > AI Max for Search > turn off.

### Six sitelinks on the seeker campaigns, 2026-10-27
Google: "add at least six sitelinks to your campaigns" (ads serve in the most prominent formats). The owner campaigns already have 7 each; Metro-Seeker and Other-Metro-Seeker had 4. `ads_seeker_six_sitelinks.py` (validated first, 4 operations) linked two
existing assets to both: "Rent a Home" (/rent-lease, "no brokerage fee") and "Contact Us" (/contact), so each now has 6. No new assets, nothing removed; `--rollback` unlinks them.
Note: the ad preview in that recommendation still shows "Browse verified flats..." because the old seeker ads keep serving until `ads_remove_verified_claims.py --finish` runs after Google approves the replacements (status could not be read: the API
is rate-limited, "Retry in about 15 minutes").
**Operational note:** the Google Ads developer token has *explorer access*, so the API rejects requests after a limited number of operations per period (HTTP 429 "Number of operations for explorer access"). Large read-only audits trigger it. Applying
for basic access removes the limit.


## "Verified" clean-up, phase 2 done (2026-10-28)
`ads_new_ads_report.py` (new, read-only) showed all 27 replacement ads, the new callout and the 4 new sitelinks APPROVED, so `ads_remove_verified_claims.py --finish` was run: **27 old ads paused (not removed), old sitelinks and the "Verified Listings" callout unlinked** (35 operations). Checked afterwards: old 27 PAUSED, new 27 ENABLED.
Before this the old ads carried almost all traffic (30 days: 20,875 impressions, 2,021 clicks, Rs 43,167, 227 conversions, about Rs 190 per conversion) and the replacements had 322 impressions (they were a day old). Replacement ad strength is a little lower (9 Excellent, 6 Good, 11 Average, 1 Pending, against 10 Excellent and 12 Good), because the headline without "verified" is weaker; expect a small dip for a week or two.
**Check on about 4 Nov:** cost per conversion of the replacements against Rs 190, click-through rate against 9.7%. Roll back with `--rollback` (pauses the replacements) and re-enable the old ads in the UI if it is clearly worse. Also worth rewriting: the 4 ads rated POOR (Jaipur, Lucknow and Coimbatore buy-seeker groups, generic Star group).
**Next:** rerun `ads_keyword_headlines.py` for the 5 groups that were waiting on this (Rent Out 2.1 x2, Sell 1.1 x2, Lease 3.2).

## Conversion value, 2026-10-28
**Why "Conv. value" looked empty** (`ads_conversion_value_report.py`, `ads_conversion_goals_report.py`, last 30 days): "Post ad success" (429), "New registration" (700) and "Save a search" (2) are set to *always use the default value* with a default of Rs 0, so they carry no value by design; this also means the expected value the server sends for each posted ad (`apps/bff/src/ads/post-ad-value.ts`, e.g. Rs 1,113 for an apartment sale) is ignored by Google. "Boost purchase" is the only action with a real value (64 purchases, Rs 11,479), but the owner campaigns override the account goals and counted only SIGN-UP and SUBMIT_LEAD_FORM, with PURCHASE / WEBSITE off, so almost all of it landed in "All conv. value" and only Rs 1,457 in "Conv. value". No Subscription or Contact-reveal-credit purchase conversions were recorded in the period.
**Decision (owner, 2026-10-28):** Conv. value should be real sales made on bhavano.com, not estimates. So the posted-ad value is left at Rs 0 (the estimate setting was *not* changed).
**Done:** `ads_purchase_goal_biddable.py` switched the PURCHASE / WEBSITE goal on for the 7 enabled owner campaigns (Metro and Other-Metro Rent Out, Sell, Generic Post Ad Intent; Metro-Lease; Other-Metro-Rent Out), after Google validated it. Seeker campaigns untouched (Other-Metro-Seeker already had it on). Backup in `ads_purchase_goal_biddable_backup.json`; `--rollback` switches the same goals back off. Bidding strategy unchanged (target CPA): the only effect on bidding is that a purchase now also counts as a conversion.
**Expect:** from now on Conv. value = Boost purchase sales for those campaigns; it is not back-filled, and the figures lag by the usual conversion upload delay.
**Next (only after 2 to 3 weeks of data):** to attract more advertisers willing to go Featured, move the best owner campaigns from target CPA to value-based bidding (maximise conversion value, then target ROAS). Purchases are about 64 a month, enough to try on the two or three biggest campaigns; it would change how every one of them bids, so test on one first.

## Coworking ad group, 2026-10-29
There was no coworking ad group: the only coworking keyword in the account was a paused "Coworking space for rent" in the old Leads-Search-1 campaign, and "justco coworking space" / "coworking space lucknow" sit as negatives. Created **"Ad Group 2.6 - Rent Out Coworking"** (id `202031070856`) in Metro-Rent Out Property (Owners) with `ads_create_coworking_rent_out_group.py` (validated by Google first; backup of the id in `ads_coworking_group_backup.json`; `--rollback` pauses it).
- **Modelled on Ad Group 2.2 Rent Out PG** (Metro 30 days: 22 keywords, 1,136 impressions, 17.5 conversions). In that group the owner-voice pattern "<verb> <product> <plain word>" earned the Quality Score and traffic: "post pg ad" QS 10 with above-average CTR, ad relevance and landing page; "post pg for rent" 537 impressions; "list my pg" 129. City variants ("list my pg in mumbai") got none, and "pg owner app" had QS 5 with below-average ad relevance, so neither pattern was copied.
- **8 PHRASE keywords:** post coworking space ad, post coworking space for rent, list my coworking space, list coworking space online, advertise my coworking space, rent out my coworking space, get members for my coworking space, fill my coworking space. A seeker's "coworking space for rent" contains none of these phrases, so it does not trigger the group.
- **One responsive ad:** 15 headlines and 4 descriptions that repeat the keyword words (ad relevance), final URL the home page, paths rent/Coworking. Claims limited to what the product does ("No brokerage", "direct enquiries"); no "verified" and no fee promises.
- **Landing card:** `apps/web/src/lib/adLandingCard.ts` maps the new ad group id to a new `rent_coworking` card (headline "Fill your coworking seats", opens the posting form on category coworking / rent), so its clicks do not get the generic card.
- **Check on about 12 Nov:** impressions, clicks, Quality Score per keyword and posted ads. Search volume is the unknown: the owner-keyword plan expects only "a handful of impressions each". Remove keywords with no impressions; if the group works, add it to Other-Metro-Rent Out as well. 

## "Free" keywords paused (2026-10-30)

On request, all 39 enabled positive keywords containing the word "free" were paused (not removed) across the Metro and Other-Metro Generic, Rent Out and Sell campaigns, with `python ads_pause_free_keywords.py` (`--dry-run` lists, `--rollback` re-enables from `ads_pause_free_keywords_backup.json`).

Last 30 days those keywords were 469 clicks, Rs 20,199 and 122 conversions (conversions here are sign-ups / posted ads, not revenue), i.e. most of the converting traffic, for example "free property listing site" (109 clicks, 24 conv), "post rental property for free" (56, 15.7), "free property ads posting sites" (51, 11.5). Expect clicks and sign-ups to drop sharply; check Campaign analytics paid revenue (not just conversions) after a week to decide whether to roll back.

### Follow-up: ad text and negatives (2026-10-30)

Reason: most ad-acquired users posted free and never bought Featured.
- `ads_remove_free_from_remaining_ads.py`: 7 enabled responsive search ads in ad groups that still have live keywords were recreated without the word "free" (old ones paused). Description "Free to post, no commission. Upgrade to Featured later..." became "No commission, no broker. Go Featured for more views." An ad group allows 3 enabled RSAs, so the script pauses the old ad first. 7 ads in the "Star - ..." groups still say free; those groups have no enabled keywords, so nothing serves.
- `ads_add_free_negatives.py`: negatives `free` (broad), "no cost" and "without paying" (phrase) on all 7 enabled campaigns, so remaining phrase keywords stop matching "... free" queries.
- `ads_free_in_ads_report.py`: read-only check of what still says free.
- Not done: switch bidding to the Purchase conversion goal (the larger lever; needs a learning period at lower budget).

### Seeker leaks in the owner campaigns, 2026-12-06
Search terms, last 7 days (owner campaigns only): Rs 13,625, 133 conversions. Terms were shown for Rs 5,096 of that. About
Rs 1,120 of the shown spend went to seeker searches ("rent property gurgaon", "house for rent bangalore", "best app for
rental house", "pg dekho app"), almost all through four phrase keywords. Applied through the API at the owner's request,
validated first and read back:

- **Paused (phrase only):** `my house for rent` (Metro and Other-Metro Rent Out 2.1, Rs 231, all seekers);
  `best rental listing sites` (both Rent Out 2.1, Rs 186 of Rs 259 seekers; the exact versions stay on);
  `rent my pg` (Metro Rent Out 2.2 only, Rs 42, all seekers; the Other-Metro one brought an owner "pg listing" conversion);
  `lease property online` (Metro-Lease 3.2, Rs 427 of Rs 438 seekers), with a new **exact** version added in its place.
- **Campaign phrase negatives (13 each)** on Metro-Rent Out, Other-Metro-Rent Out and Metro-Lease: pg finder, find pg,
  pg booking, pg dekho, app for pg, rentalpins, rent a house, rent home, search house, searching house, rented house,
  house rental app, rental house app. **`property dealer`** on Metro-Sell and Other-Metro-Sell. 41 in all. None blocks an
  enabled owner keyword.
- Expect about Rs 1,000 a week less seeker spend; the seeker terms carried 5 conversions, probably seeker sign-ups.
- Rollback: enable the six paused phrase keywords, pause the exact `lease property online`, remove the 41 negatives.

### Sell and Generic search terms, 2026-12-06
- **Generic Post Ad Intent (both):** 30 days Rs 1,876, 19 conversions; every paid term was an owner's. Brand and
  "list your property" searches (99 acer, booking com, tripadvisor, flipkart) had impressions but no clicks. No change.
- **Sell (both):** 30 days Metro-Sell Rs 9,655 / 77 conv, Other-Metro-Sell Rs 5,037 / 45 conv. Terms are almost all
  sellers; buyer or dealer terms were about Rs 100-150. The weak keyword was **`property selling websites`** in
  Other-Metro-Sell 1.1: Rs 427 (phrase Rs 186, exact Rs 241) for 1 conversion, from portal browsing ("just dial property",
  "99 acers login", "propertywala com kolkata", "real estate sites"). Applied at the owner's request: both match types
  **paused**, and phrase negatives `just dial`, `99 acers`, `propertywala`, `property tiger`, `login` added to
  Other-Metro-Sell. Rollback: enable the two keywords, remove the five negatives.
- Left alone: phrase `sell plot online` (Rs 197, 0 conv, but the searchers are real sellers) and Metro-Sell phrase
  `property sell` (Rs 210, 1 conv, loose but cheap).

### Metro-Lease search terms, 2026-12-06
30 days: 3.1 Commercial Rs 604 / 9 conv (owner terms, no change); 3.2 Residential Rs 2,759 / 24 conv, mostly seekers.
Most of that came through phrase `lease property online` (paused earlier the same day). The rest of the leak was
**`lease house online`** (phrase and exact, about Rs 165, 2 conv): "rental house chennai", "house rental", "rent a home",
"home lease app". Both match types **paused** at the owner's request. 3.2 now runs on the "my" keywords (`lease my house`,
`lease out my house`, `lease my flat`, `lease my apartment`), `lease flat online` and the new exact `lease property online`;
watch what close variants the exact one picks up. Rollback: enable the two `lease house online` keywords.

### Rent Out search terms (30 days), 2026-12-06
After the pauses above, the still-enabled Rent Out keywords bring mostly owners ("post property for rent" Rs 542 / 4 conv,
"how to get tenants for rental property"). Two small leaks remained: owners searching for quick-commerce dark-store
programs ("flipkart minutes rent your property", "blinkit rent your property", "rent your property to zepto"; about
Rs 300, 0 conv) and seekers (PG, warehouse and shop-rent apps; about Rs 200). Added at the owner's request, on **both**
Metro and Other-Metro Rent Out (18 each, 36 in all): phrase `flipkart`, `blinkit`, `zepto`, `instamart`, `swiggy`,
`amazon`, `myntra`, `pg near`, `pg rent in`, `paying guest app`, `pg app`, `pg finding`, `shop rent app`,
`commercial rental app`, `app for shop rent`, `warehouse rent in`, `need warehouse`; exact `how to rent a property`.
None blocks an enabled keyword. Left alone: "rent my property to brands" (1 conv) and "shop for rent" style terms that
converted, since blocking them would also block "post shop for rent". Rollback: remove the 36 negatives.

### More owner keywords from converting search terms, 2026-12-06
At the owner's request. Source: search terms from 7 Sep to 6 Dec in the enabled owner campaigns that had at least one
conversion and were not yet a keyword (any match type). Only owner-worded terms were kept; anything with "free" (owner
rule, and the broad `free` negative blocks it anyway), seeker-worded terms ("house for rent bangalore", "rent websites")
and portal names were left out. Added as **exact** only, 176 in all, enabled and under review when read back:

- **Rent Out 2.1** (both campaigns): tenant and owner phrasings such as "how to get tenants for rental property" (5 conv),
  "best platform to rent your house" (4), "how can i find a tenant for my property" (3), "find tenants for my property",
  "i want to rent out my property", "post my property for rent", "post flat for rent", "rent my home", "rent out flat",
  "where to list rental property" (36 terms); Metro only: post house for rent in bangalore, rent out property in bangalore,
  post property for rent in pune.
- **Rent Out 2.4** (both): post commercial property for rent (5 conv), how to rent out commercial property, how to find
  tenants for commercial property, where to post commercial property for rent. **2.2 PG** (both): pg listing website,
  paying guest advertisement, pg ad.
- **Sell 1.1** (both): 17 terms such as "i want to sell my property fast" (4), "best property selling website" (3),
  "sell your property", "how to sell property online", "property listing by owner"; Metro: sell house/apartment in
  bangalore, sell flat/house/property in pune, sell house hyderabad, sell property in indore; Other-Metro: sell property
  in ahmedabad, sell property in lucknow. **1.2 Flat** (both): 8 terms ("i want to sell my flat immediately" 3, "how to
  sell my flat"); Metro sell flat in bangalore; Other-Metro i want to sell my flat in kolkata. **1.4 Land** (both): 11
  terms ("how to sell land online" 3, "sell land online" 3, "i want to sell my land urgently").
- **Lease 3.1** (Metro): how to rent your house to corporate companies in bangalore (3), i want to rent my commercial
  property, want to rent out my property.
- "post shop for rent" (2 conv) was flagged by Google's keyword policy check as "Recreational drugs" (a false positive).
  Added the same day, exact, to Rent Out 2.4 in both campaigns with an exemption request for that policy
  (`exempt_policy_violation_keys`); under review when read back. If Google rejects it, it simply won't serve.
- Each was checked against campaign, ad group and shared negative lists; none is blocked. Rollback: pause the 176 exact
  keywords created 2026-12-06 in these ad groups.

### Keywords picked from Google's recommendations, 2026-12-19
Reviewed the Recommendations page (optimisation score 43%; 1 to 19 Dec: cost Rs 49,754, conversion value Rs 26,000). The
owner asked for only the keywords to be applied. Seven owner-worded terms from the first 50 of 61 suggestions were added
as **exact** with `ads_add_recommended_keywords_2026_12.py` (validated first, read back: all enabled, under review):
- Metro-Sell: `sell a house` (1.1); `land selling websites`, `land selling sites`, `websites to sell land` (1.4).
- Other-Metro-Sell 1.1: `online home selling sites`.
- Metro-Rent Out: `list commercial property for rent` (2.4), `i want to rent my flat` (2.1). Google had suggested these
  for the Sell Commercial and Lease Commercial groups.

`property selling websites` was paused on 2026-12-06 for portal browsing, so watch the search terms of the four similar
"selling sites/websites" keywords. Rollback: `python ads_add_recommended_keywords_2026_12.py --remove` (pauses them).

Not applied, and why: AI Max (turned off on purpose, above), Performance Max, Target ROAS (about Rs 9k a week more for
no better value per rupee), Target CPA on Metro-Seeker (Rs 150 against about Rs 73 now), app conversion goals (would
blend app actions into web bidding), broad match, search partners, Display expansion, Customer Match, redundant keyword
removal, App campaign. Still open, owner's choice: Other-Metro-Sell budget Rs 350 to 420, ad images, dynamic images.

### Exact-phrase headlines, applied 2026-12-21
Last 30 days: 82% of scored keyword spend is at Quality Score 8 or higher; landing page and expected CTR are fine; ad relevance is below average on
Rs 13.4k of Rs 50k scored spend, and Rs 12.6k of that is on keywords no headline in the ad group contains as a phrase.
`ads_exact_phrase_headlines.py` adds one ad to each of 11 ad groups (display path `kw-exact`) with those phrases as headlines. Applied 2026-12-21 (11 ads, enabled) at the owner's request;
`--rollback` pauses them. City phrases are left out (one group serves several cities). Skipped: Generic Ad group 1 (already 3 ads)
and Sell 1.2 (small spend). Judge after about 14 days on ad relevance, CPC and cost per posted ad. The target CPA / click cap change of the same day can confound this.
**Paused again the same evening:** all 11 were paused through the API at 22:26 on 2026-12-21, about 80 minutes after they were created (change history). The reason was not recorded,
so they never gave a result to judge.
Noted, not changed: some live ads say "Reach thousands of active renters" and "Trusted by property owners", which may not be backed by the product.

### Payments against spend, 2026-12-19
Read-only, production `Payment` joined to `User.acquisitionCampaignId`, 1 to 18 Dec (IST), against Google Ads cost: ad
sign-ups paid Rs 28,025 against Rs 49,604 (0.56 per rupee) of Rs 29,073 paid in all. Metro-Lease 0.31 (Rs 749 against
Rs 2,443); 90-day cohort 0.20 (Rs 3,458 against Rs 17,338), against 0.26 across campaigns.

**Change:** Metro-Lease target CPA lowered from Rs 100 to **Rs 85** on its two ad groups (3.1, 3.2) with
`ads_lease_adgroup_target_cpa_2026_12.py`; read back as effective Rs 85. The `Bhavano-TargetCPA` portfolio (Rs 100,
CPC ceiling Rs 40, shared by 7 campaigns) is unchanged. 30 days before: Rs 3,774, 38 conversions, 226 clicks.
**Check about 2 Jan 2027:** spend, cost per conversion, payments from this campaign's sign-ups. Expect less traffic.
Rollback: `python ads_lease_adgroup_target_cpa_2026_12.py --rollback`.

### Unbacked claims replaced, 2026-12-22
Scan of the 51 enabled ads: about 40 distinct lines claimed things the product cannot back: "Reach thousands of active renters / tenants / seekers / buyers" (17 ads), "Trusted by
property / flat owners ... start getting buyer calls instantly" (about 10), "India's trusted real estate classifieds site" and headlines "India's Trusted Listing / Lease Site", "genuine" and
"serious" buyers or tenants (about 35), "Best Site to Post Property". Same reasoning as "verified" (no vetting, no user counts). Replacements: "Reach X in your city",
"Create your listing now. Buyers message you directly.", "Real estate classifieds for owners across India", "Listing Site For Owners", the adjectives dropped, "Easy Site To Post Property".
Left alone on purpose: "Best Place To List Apartment / Flat / Rent Out Flat" (echoes a keyword with about 25 conversions a month); "India's Real Estate Classified".
`ads_remove_unbacked_claims.py`, same two phases as `ads_remove_verified_claims.py`: run 1 (done 2026-12-22) created 32 replacement ads; in 7 ad groups that were at the limit of
3 enabled ads, the claim-bearing ad with the fewest impressions was paused at the same time (those groups keep 2 other ads serving). 4 more ads were left for later runs.
**Done 2026-12-22:** all 32 replacements approved; `--finish` paused the 25 old ads that were not swapped; two more runs created the last 4 replacements, each by swap
(old ad paused as the replacement was created), so 36 replacements in all and 36 old ads paused. The last 4 were still in review when written. Nothing left carries the claims (`--dry-run` shows 0).
A scheduled check on 2026-12-23 10:00 runs `--status` and stops if any replacement is disapproved. The script must be run from master's copy if the checked-out branch lacks it.
`--rollback` pauses the replacements and re-enables the 7 swapped ads. The first run crashed after the Google call, before saving its backup; the backup was rebuilt by matching old and new ads (32 pairs, 7 swapped).
Not checked: sitelinks and callouts (the October scan covered "verified" only).

### Zero Fees wording and ad relevance, 2026-12-22

Posting costs Rs 99, but enabled India ads still said "Zero Fees" (headlines) and "Zero platform fees" (descriptions), and the "Plans For Owners"
sitelink said "3 active ads on the free plan". Quality Score was already high; the one weak part was ad relevance (below average on 27% of scored
spend), mostly in Rent Out House/Apartment, Sell House/Property and Rent Out Commercial. Approved by the owner and applied with
`ads_zero_fee_headlines_2026_12_22.py`:

- 40 replacement ads created (claim removed; headlines added for the weak keywords, including `{LOCATION(City):Your City}` in two ad groups).
  14 old ads in full ad groups were paused at once; the others keep running until their replacement is approved.
- Sitelink line changed to "Plans for more active ads".
- Seeker ads' "Search Rentals Free" and "It's free" were left (searching is free).

**Still to do:** all 40 were in review when written. Once approved, run `--finish` (pauses the remaining old ads), then run the script again for
4 ads that still carry the claim, and `--finish` once more. `--status` shows approval; `--rollback` restores the old ads. Judge after 2 to 3 weeks.

**Display paths, 2026-12-22:** the owner spotted `www.bhavano.com/post/free-ads` under an ad; the script had copied paths unchanged. `post/free-ads`,
`post/rent-free` and `post/sale-free` now become `post/property`, `post/rent` and `post/sale` (`PATHS` in the script; landing pages unchanged).
`--paths` edited the 6 replacements that had them, in place, and read back clean. 2 old Generic ads still show `post/free-ads` until they are
replaced by the next run.

**Swap finished, 2026-12-22 about 14:00:** 34 replacements approved; `--finish` paused the 26 remaining old ads, and two more runs replaced the last
4 (Generic ad groups) by swap. Read back: no enabled ad has "zero fee", "zero platform fee" or a "free" display path, and every ad group still has
an approved ad. 44 replacements in all; 10 were in review when written (6 edited for their path, 4 new), with no policy topics. The scheduled run on
2026-12-23 10:15 should only find their approval status.

### Rent Out ad relevance, 2026-12-23

Asked for by the owner after a check of 16 to 22 Dec: both Rent Out campaigns lose 71 to 74% of impressions to ad rank and about 0 to 1% to budget. Ad
relevance was below average on 23% (Metro) and 35% (Other-Metro) of impressions; expected CTR and landing page were mostly above average.

- The ads of 2026-12-22 already cover the largest weak keywords ("rent my property", "property post for rent", "property listing for rent"). They had
  run for less than a day, so the ratings above mostly describe the older ads.
- **Change:** `ads_rent_out_relevance_2026_12_23.py` created one extra ad in each of 6 ad groups (2.1 House/Apartment, 2.3 Villa/Independent House, 2.4
  Commercial, in both campaigns), display path `rent/list-online`. Headlines cover the weak phrases still missing, such as "Post Apartment For Rent",
  "Put My House On Rent" and "Rent Out Commercial Property", and one line per ad shows the searcher's city. No fee, "free" or "best" claims.
- Not changed: existing ads, keywords, bids, budgets. 2.2 PG and 2.6 Coworking were left alone (little traffic, updated on 2026-12-22).
- **Known limit:** "renting my property" and "I want to rent my property" sit in the Commercial group but many searches on them are general
  ("rent your property"). The new Commercial ads carry general lines too. If these keywords stay below average, consider moving them to 2.1.
- All 6 were in review when written. `--status` shows approval; `--rollback` pauses them.
- **Judge about 2027-01-06:** ad relevance on the keywords, impression share lost to rank, cost per posted ad. The target CPA and click cap
  cut of 2026-12-21 also affects the last two.

### Owner ad groups split by intent, 2026-12-23

The owner asked to do the split now instead of waiting for the 6 January check, and for every category. Script: `ads_owner_intent_groups_2026_12_23.py`.
Basis: 60 days of keyword data (24 Oct to 22 Dec). Only keywords below average on ad relevance, and close relatives, move; well-rated keywords
stay where their history is. A move is a copy in the new group (same text and match type) plus a pause of the original.

| Campaign | New ad group | Id | Keywords |
|---|---|---|---|
| Metro-Rent Out | 2.7 Post Property For Rent | 206861993470 | 10 |
| Metro-Rent Out | 2.8 Rent Out My Property (takes "renting my property" out of Commercial, "put my house on rent" out of Villa) | 204040170178 | 12 |
| Metro-Rent Out | 2.9 Find Tenants | 202385847825 | 6 |
| Metro-Rent Out | 2.10 Post Property For Rent Bangalore | 203345964455 | 4 |
| Other-Metro-Rent Out | 2.7 Post Property For Rent | 203726589115 | 8 |
| Other-Metro-Rent Out | 2.8 Rent Out My Property | 203726589355 | 11 |
| Metro-Sell | 1.6 List Property For Sale | 203463452776 | 7 |
| Other-Metro-Sell | 1.6 List Property For Sale | 203103266396 | 3 |
| Metro-Sell | 1.7 Sell Flat Bangalore | 203463453736 | 4 |
| Metro-Generic | Ad group 2, Post Property For Rent | 200251911102 | 4 |

- **One extra ad, no split** (too few weak impressions for a group of their own): Sell 1.1, 1.2 and 1.4 in both city groups, PG 2.2 in both, Lease 3.1.
- **Left alone:** Sell Villa and Sell Commercial (nothing below average), Lease 3.2 (12 weak impressions in 60 days), Coworking (one weak keyword, its
  phrase was added on 2026-12-22), Other-Metro-Generic (nothing below average), T3A (live since 19 Dec, almost no ratings yet), seeker campaigns.
- **Site:** the ids are in `adLandingCard.ts` (landing card) and `campaign-names.ts` (admin names). Web must be deployed before `--switch`.
- **Side effects:** moved keywords start without history in the new group, so volume and cost can swing for one to two weeks. The ads of 2026-12-22 and
  2026-12-23 in the old groups can no longer be judged on the moved keywords.
- Bids, budgets and the shared target CPA are unchanged. `--rollback` pauses the new groups and extra ads and re-enables the originals.
- **Judge about 2027-01-06:** ad relevance and Quality Score of the moved keywords, impression share lost to rank, cost per posted ad against 24 Oct to 22 Dec.
- **Live since 2026-12-23 13:05 IST:** web and bff deployed to India (`sha-a90cfa66`; the US was not deployed, the ids are India-only); all ten landing cards checked on the live
  site; all 19 ads approved; `--switch` enabled the ten groups and paused the 69 originals.
- **First four hours, read 16:58 IST:** 20 impressions and 1 click across the ten groups, against about 380 a day for the same keywords on 16 to 22 Dec.
  Metro Rent Out was slowest: 2 impressions in four groups, against about 138 a day. All groups were eligible; the cause is not known.
- **Metro Rent Out originals back on since 2026-12-23 16:59 IST**, at the owner's word: the 32 original keywords were re-enabled and the four new Metro
  groups (2.7 to 2.10) left enabled, so the same keywords now run twice in that campaign and Google picks one per search. The other 37 originals
  stay paused. Applied through the API; the script has no mode for one campaign. `--switch` would pause these 32 again and `--rollback` still
  undoes everything. Judge ad relevance for these four groups only on what they themselves served.

### Ad relevance gap headlines, applied 2026-12-23
Owner keywords rated below average: 6,689 impressions in 30 days, of which 4,586 already had a matching headline (added 2026-12-21 and 22; the
rating had not caught up). Most of the rest cannot be a headline (over 30 characters, a city name, or a "best" claim).
`ads_relevance_gap_headlines_2026_12_23.py` edited one older ad in place in three groups (Metro Generic "Ad group 1", Metro Sell
House/Property, T3A Rent Out Commercial): 5 headlines added, 5 that matched no keyword removed; old lines are in the backup file
(`--rollback`). Metro Rent Out House/Apartment was skipped (its ads were in review) and needs no follow-up: the split by intent (above)
moves those keywords to new ad groups, so do not run `--apply` again. Judge ad relevance about 2027-01-05.
