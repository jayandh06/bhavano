# 99acres and NoBroker ads vs Bhavano: gaps (2026-12-22)

## Status: owner sitelink fix applied 2026-12-22; the other gaps are research only

Follows [`competitor-99acres-owner-ads-research.md`](competitor-99acres-owner-ads-research.md), which could not read live ad copy.

## Method and limits

- Google Ads Transparency Center, region India, last 30 days, domains `99acres.com`, `nobroker.in`, `bhavano.com`.
- A visual sample of about 50 to 60 text ads per competitor plus the first few image and video ads, out of thousands. Not a full count of
  themes.
- The centre shows no keywords, spend, targeting or performance. "Ads" counts include variants.
- Bhavano's side also read from the Ads API (read-only): 51 enabled ads and their assets.

## Volume and format

| | 99acres (Info Edge) | NoBroker | Bhavano |
|---|---|---|---|
| Text ads | ~6,000 | ~4,000 | 25 ads in all formats |
| Image ads | ~4,000 | ~600 | Image assets on search ads only |
| Video ads | 30 | ~800 | None |
| Campaign types seen | Search, display, video, app | Search, display, video, app, local | Search only (10 campaigns, no partners, no display) |

## What they run

**99acres**
- Builder project pages, the bulk of the sample: "<Project> - Pricing, Brochure & Floor Plan", "Book a Site Visit", "Get Instant Callback".
- Locality pages with counts: "156+ 2 BHK Flats in Narol", "Plots for sale in Madurai - 1448+", "Find 12401+ Properties for Rent in Mumbai".
- Owner supply, a small part of the sample: "Sell Your Property Quickly - List Your Property for Free", "unlimited inquiries",
  "Struggling to sell or rent out? Find verified buyers".
- Brand: "Official Site - India's Top Property Portal". Sitelinks mix buy, rent, "Sell or Rent out Property" and app download.
- Image ads are per project with price ("Starting ₹21 Lacs") and a QR code.

**NoBroker**
- One claim everywhere: zero brokerage, "Contact Owners Directly", "Stop Paying Brokers", "save brokerage".
- Locality and society level rent and sale ads: "2 BHK House for Rent in Ambattur", "1 BHK Flat for Sale in Kalpataru Vivant".
- Owner supply: "Free Property Posting... Post Ad for Free... Unlimited Enquiries. Maximum Visibility", "Rent A Flat In Just 6 Days".
- Services sold to the same household: packers and movers, home cleaning, interiors, home loans, tenant verification, rent calculators.
- Supply sourcing: "Click a Pic and Earn Money" (paid for each published listing).
- Video and image: Tamil/Hindi-style character spots and "Rent a house without brokerage, Sign Up" banners.

## Gaps in Bhavano

| # | Area | Them | Bhavano | Worth acting on? |
|---|---|---|---|---|
| 1 | Locality-level ads | Core of both | City level at most; 44 of 51 ads land on the home page | Yes, only for localities with enough live listings |
| 2 | Numbers as proof | Listing counts, starting prices | No count or price in any live headline sampled | Yes, from real data only |
| 3 | Sitelinks | Match the ad's intent | Owner campaigns carry seeker sitelinks (below) | Yes, cheapest fix |
| 4 | Video | 30 and ~800 | None | Later; needs footage and budget |
| 5 | Display, remarketing | Both run image ads | None | Small remarketing test for visitors who started but did not post |
| 6 | App install ads | Both | Two "Download the App" sitelinks only | See `firebase-analytics-and-app-campaign.md` |
| 7 | "Free" in owner ads | Both lead with it | Deliberately removed (`google-ads-keyword-audit-2026-10.md`); "Zero Fees" remains | Already decided; no change proposed |
| 8 | Speed promise | "Rent in 6 days", "Sell quickly" | "Post In 2 Minutes" (posting speed, not outcome) | No: we cannot back an outcome claim |
| 9 | Builder projects, home services | Large share | None | No, not at this stage (`marketplace-strategy-like-99acres-nobroker-2026-12.md`) |

## Sitelink detail before the fix (30 days, enabled campaigns)

Impressions are of ads that showed the sitelink; clicks on sitelinks themselves are only about 120 in all, so the gain is modest.

- "Rent a Home" → `/rent-lease` (32.6k), "Buy Property" → `/buy` (12.1k), "Contact Owners Directly" → `/?postedBy=owner` (16.6k) are linked at
  campaign level on 2 to 10 campaigns each, so owners who searched to post see seeker links.
- Some labels do not match their page: "Commercial Spaces" and "Plots & Land" → home page (7.5k, 6.7k); "Rent a Home" → `/post` (501).
- Blog guides are linked on many ad groups, leading paid owners away from `/post`.
- "Rent A House In New Town" points at a single listing (238), which goes stale when that ad closes.

## Owner sitelink fix (applied 2026-12-22)

Script: `ads_owner_sitelinks_2026_12_22.py` (no flag = dry run; `--validate`, `--apply`, `--rollback`). Applied on 2026-12-22 (345
operations): 7 new sitelinks, 54 campaign links added, 284 old campaign and ad group links paused (not removed) on the 9 owner campaigns. The
seeker campaign is not touched. Read back after applying: 6 sitelinks on each of the 9 campaigns, no ad group links, all in Google review.
Paused links are listed in `ads_owner_sitelinks_2026_12_22_backup.json`. Check approval in a day or two.

- Every owner campaign gets: Post Your Property (`/post`), Plans For Owners (`/premium`), How Listings Are Checked (`/trust`), Contact Us.
- Plus two by intent: Write A Better Ad and How To Sell Your Home (sell), Write A Better Ad and Find Reliable Tenants (rent, lease), both
  guides (generic). The two guides are blog pages kept on purpose because they are written for owners.
- Ad group links are paused too, because Google prefers them over campaign links.
- Old sitelink descriptions on owner campaigns also carried unbacked claims: "Clear title properties listed daily", "Talk to our property
  experts", "Reach genuine buyers & tenants". The fix removes them from owner campaigns.
- The seeker sitelink and footer claims left after this fix are covered in the next section.

## Unbacked claims on the seeker side (2026-12-22)

- Site footer: "Verified listings ..." is now "Owner and agent listings ..." (`apps/web/src/lib/marketCopy.ts`, India only).
- Metro-Seeker sitelinks with "Verified" (3, ad group level) or "property experts / free guidance" (Contact Us): replaced with
  `ads_seeker_claims_2026_12_22.py`. Replacements approved and the 4 old links paused (not removed) on 2026-12-22; `--rollback` restores them.
- Footer deployed to India 2026-12-22 (web, sha-04755c0f), checked on the live home page. US footer never had the claim.
- `/help`, `/trust` and the home page "checked before it goes live" wording is accurate (automated checks in `ModerationService`).
- Not checked: "New listings daily" / "updated daily" in the seeker ads and sitelinks.

## Locality ads: checked 2026-12-22, not worth it yet

This replaces gap 1 and step 2 of the suggested order. Metro-Seeker Intent, last 30 days: ₹3,022, 2,360 clicks, 62 owner-contact unlocks and
177 registrations (all conversions). Of 1,298 clicks that have a visible search term, only about 140 named a locality with its own page. The
largest were Tambaram (14 clicks, 2 listings), Velachery (11, 5) and Anna Nagar (10, 9). Too little traffic and stock per locality for separate
ad groups. Look again when a locality has about 10 live rentals and a few dozen searched clicks a month.

## Not to copy

Verified/genuine claims (removed 2026-12-22 as unbacked), outcome promises, pay-per-listing sourcing, and broad head-to-head bidding.

## Suggested order

1. Owner campaigns: sitelinks that are all owner-intent (post, how it works, Featured pricing, trust, contact), pointing where they say.
2. Seeker campaign: a few locality ad groups with real counts, landing on the locality page.
3. A small remarketing test, after 1 and 2.

Zero brokerage is our existing message and NoBroker's whole position, so it does not set us apart. A candidate that neither showed in the sample:
"No sales calls", already raised in the earlier research, usable only if kept as policy.
