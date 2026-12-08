# A first seeker-intent Google Ads campaign (pilot)

## Status: built 2026-09-30, PAUSED — not yet reviewed/enabled by the owner

**Update (observed 2026-10-04, see [`google-ads-keyword-audit-2026-10.md`](google-ads-keyword-audit-2026-10.md)):**
the campaign is now **ENABLED**; Kolkata Buy/Rent ad groups were added 2026-10-01; and on
2026-10-04 it was moved, with all 8 poster campaigns, onto the shared portfolio
`Bhavano-TargetCPA` (₹75 target) — not the standalone goal/bidding described below. First week:
₹1,386, 56 clicks, 0 saved searches, 1 "Post ad success".

Built exactly as sketched below, plus the 14 seeker-bycatch keywords paused in the existing poster
campaigns (see "Bycatch removed from poster campaigns" at the end). Nothing spends until the
campaign is switched to Enabled in the Ads UI.

**What exists now:**
- Campaign `Metro-Seeker Intent` (id `24297610212`), Search, **PAUSED**, budget ₹350/day
  (`campaignBudgets/15906321326`, not shared), bidding Maximize Conversions, targeting Bengaluru +
  Pune only, language English — matches the existing Metro campaigns' network settings exactly.
- 4 ad groups, one landing page each, real existing pages (no new page work needed):
  `bengaluru/rent-lease`, `bengaluru/buy`, `pune/rent-lease`, `pune/buy`.
- 32 keywords (phrase match, ~8 per ad group, all city-specific — the earlier draft's two
  city-agnostic "near me" keywords were dropped before creation: duplicating them across the
  Bengaluru and Pune ad groups in the same campaign risked Google showing a Bengaluru searcher the
  Pune-worded ad, so each keyword now names its own city instead).
- 4 responsive search ads (11 headlines + 3 descriptions each), search/browse language only, no
  posting language anywhere in this campaign's copy. Policy review shows "unknown" immediately
  after creation — normal for a paused campaign; re-check once enabled.
- Conversion goal: no per-campaign goal config was set — checked first, and unnecessary. "Save a
  search" is already `primary_for_goal = true` account-wide (verified read-back), so Maximize
  Conversions already considers it without any extra setup. It also has 0 real volume in the poster
  campaigns today, so leaving the account-wide default in place doesn't dilute their bidding either.

**GTM verification: done, passed (2026-09-30).** Checked directly against the live Tag Manager
container via the API (`gtm_check_save_search.py`, read-only) rather than a manual Preview
click-through: the "CE - save_search" trigger matches the exact event name the code pushes
(`{{_event}} equals "save_search"`), the "Ads - save_search" tag is wired to fire on that trigger
(confirmed by trigger id, not just name), the tag is not paused, and all of this is true in the
**currently published, live** container version (version 9), not just an unpublished draft. "Save a
search" showing 0 Google Ads conversions in 3 months is confirmed to be exactly what it looked like:
no ad has ever sent seeker traffic to it, not a broken pipeline. Nothing left blocking enabling the
campaign on this front.

## Original sketch

Follows [`google-ads-performance-analysis-2026-09.md`](google-ads-performance-analysis-2026-09.md):
every existing campaign targets posters (owners/agents who want to list), confirmed against all 304
enabled keywords. This is a small, separate pilot for the other side of the marketplace — people
searching to rent or buy — rather than folding seeker keywords into the poster campaigns (mixing
intent in one campaign was considered and rejected: same ad/landing page can't serve both audiences,
Smart Bidding can't tell a good seeker click from a bad one without its own goal, and it destroys the
ability to measure either side separately — see the reasoning already written up in chat).

## Why now, not "generic"

"Metro-Generic Post Ad Intent" was considered as the thing to repurpose. Checked and rejected: it's
one of the account's best campaigns (14-day CPA ₹102, CTR 9.9%, 99 conversions from ~₹10k), and its
keywords are entirely poster searches ("free property ads posting sites," "post free ad for rent") —
not vague, just intent that doesn't split by sell/rent/lease. Repurposing it would trade a proven
campaign for an unproven one.

## What already exists (no new product work needed)

- **Landing pages**: `/<city>/<buy|rent-lease>/<category>` already exists and is the SEO-preferred
  URL for these pages (`apps/web/src/app/[city]/[[...rest]]/page.tsx`) — a seeker ad can land
  directly on real, relevant results (e.g. `/bengaluru/rent-lease/apartment`), not the home page.
- **A seeker "conversion" already has a tracked action**: "Save a search" (Google Ads conversion
  action, category Submit lead form) with a client-side `save_search` dataLayer event
  (`SavedSearchesManager.tsx`), documented to be wired to it via GTM
  (`consolidate-analytics-and-ads-on-gtm.md`). It has **0 conversions in the last 3 months** — but
  that's fully explained by there being no seeker ad traffic to trigger it yet, not evidence it's
  broken. **Must be verified with a real test click before spending real budget** — the GTM doc's
  own Step 5 checklist (Preview mode, save a search, confirm the tag fires) was written for exactly
  this and should be re-run first, since GTM container config lives outside this codebase and can't
  be confirmed by reading it.
- **Real organic seeker activity already happens, for free**: 56 saved searches and 66 requirement
  captures ("didn't find it, tell us what you want") in the last 14 days alone, all from organic/
  direct traffic. There's a real audience already doing the thing we'd pay to encourage — this
  pilot is pointing budget at behavior we know exists, not guessing at it.

## Proposed pilot

- **New, standalone Search campaign** — e.g. `Metro-Seeker Intent`. Own budget, own ad groups, own
  landing pages. Never merged into or sharing an ad group with a poster campaign.
- **Cities**: start with Bengaluru and Pune only — the two cheapest, best-converting cities in the
  account (₹74–80 poster CPA) — rather than all 6 metros, to keep the pilot small and its result
  readable. Expand only if it works.
- **Budget**: ~₹300–400/day (≈10% of current total spend), for 2–4 weeks. Small on purpose: this is
  unproven, unlike the poster campaigns which have a year of signal behind the current budgets.
- **Conversion goal — campaign-specific, not account-wide default.** Set this campaign to use a
  *campaign-specific* conversion goal set containing only "Save a search" (Google Ads supports this
  per-campaign). This is important: leaving it on the account's shared default goal set would also
  make poster campaigns bid partly toward "Save a search," which they should never do, and would let
  this campaign's Smart Bidding chase whatever the shared set happens to contain instead of the one
  action that actually matters for seekers.
- **Bidding**: Maximize Conversions, no target CPA at first — there's no historical seeker CPA to
  target against yet. Revisit once the campaign has real conversion volume (recommendation 3's usual
  ~30-conversion/month rule of thumb applies before trusting an automated target).
- **Ad copy**: search/browse language, never posting language — "Find Verified Rentals Near You,"
  "Browse Homes For Rent," "See New Listings Daily," CTA "Search now." No mention of posting, free
  listing, or "sell/list" anywhere in this campaign's copy.
- **Keywords** (phrase match to start, reviewed against search terms weekly exactly as the poster
  campaigns are): "2bhk for rent in bengaluru," "flat for rent in bengaluru," "apartment for rent
  near me" *(scoped to these two cities via location targeting, not literally spelled out per
  keyword)*, "house for rent in pune," "pg for rent in bengaluru," "flat for sale in bengaluru,"
  "2bhk for sale in pune," "apartments for sale near me," "plots for sale in bengaluru." No
  competitor brand terms (99acres, magicbricks, nobroker, housing.com) in this first pass — bidding
  on competitor names is a separate, more aggressive decision to make deliberately later, not a
  default.
- **Landing page per ad group**: match the query's city + transaction + category to the matching
  `/<city>/<buy|rent-lease>/<category>` page, not the home page.

## How to judge the pilot after 2–4 weeks

Google's own "Conversions" number (Save a search) is the leading indicator, but the real question is
whether seekers who arrive actually do anything for the marketplace — check our own database:
- Save-a-search rate per click (some engagement here is a reasonable pass/fail bar; a portal with no
  saved searches at all from real seeker clicks means the audience or the landing pages are wrong).
- Requirement captures from this traffic (a seeker who searched, found nothing, and left a request —
  the strongest unmet-demand signal, already surfaced to owners via `RequirementMatchJob`).
- Messages sent to sellers by users acquired through this campaign — this is the actual fix for the
  finding in the earlier analysis that only 34% of listings get any enquiry at all.
- Cost per saved-search / per requirement, compared honestly against what a poster-side ₹ buys today
  (~₹300 per poster) — these are different currencies (a seeker isn't a poster), so this is about
  whether the number is sane, not directly comparable.

## Not doing (for this pilot)

- Not touching any poster campaign's budget, keywords, or ad groups.
- Not bidding on competitor brand names yet.
- Not building a new landing page or a new BFF/Ads conversion action — reusing what exists.
- Not setting a target CPA until there's real conversion volume to base one on.

## Bycatch removed from poster campaigns (2026-09-30)

Paused (not deleted — reversible) 14 keyword instances across the existing poster campaigns that
were catching real seekers by accident, confirmed against the full 304-keyword list:

| Keyword | Paused in |
|---|---|
| shops for rent near me | Metro-Rent Out Property (Owners), Other-Metro-Rent Out Property (Owners) |
| house in rent near me | same two campaigns |
| flat in rent near me | same two campaigns |
| coliving pg near me | same two campaigns |
| co living pg near me | same two campaigns |
| colive pg near me | same two campaigns |
| coworking space near me | Metro-Generic Post Ad Intent, Other-Metro-Generic Post Ad Intent |

Not touched: "rent a bed" / "rent a couch" / "furniture rental near me" — these live in the "Rent
out Furniture" ad group, already paused entirely on 2026-09-28 for the same reason. "sell 3bhk flat"
/ "sell 2bhk online" and "free rent ads posting sites" / "property rent advertise free" were
considered and left alone: they matched the flagging pattern (digits, or "rent a" as a substring of
"rent ads"/"rent advertise") but read as genuine owner/poster intent, not seeker bycatch.

## Update 2026-10-21 — ad groups for the cities added to the campaign

The campaign's location targeting now lists 8 places (Bengaluru, Pune, Kolkata, Hyderabad, New Delhi, Chennai, Mumbai City,
Navi Mumbai) but it only had ad groups for the first three, so searchers elsewhere had nothing city-specific to match.
`ads_add_seeker_city_ad_groups.py` (dry run, then Google-validated, then applied) copied the live Bengaluru Rent / Buy
Seekers ad groups for **Hyderabad, Delhi NCR, Chennai and Mumbai**: 8 ad groups, 8 phrase-match keywords each (city
swapped, "delhi" in Delhi's keywords because that is what people type), one responsive search ad each (headlines and
descriptions with the city, display path `/rent/<slug>` or `/buy/<slug>`), and the **final URL of that city and
transaction type** (`/<city-slug>/rent-lease` or `/<city-slug>/buy`; slugs hyderabad, delhi-ncr, chennai, mumbai).

- **Rent groups ENABLED, Buy groups PAUSED**, like the existing Buy groups. Ads show "Unknown" approval until Google
  finishes its first review.
- The campaign's Final URL suffix (campaign / ad group tracking) is inherited, so these clicks will carry
  campaign and ad group in Page visits. The new ad group ids are in `apps/bff/src/ads/campaign-names.ts` (needs a BFF
  deploy for the admin to show their names).
- **Navi Mumbai has no page on the site**, so it has no ad group of its own; the Mumbai pages serve it. Its location
  target stays.
- Pages checked first (all 200, real inventory): Delhi NCR 74 rent / 24 buy, Hyderabad 67 / 18, Chennai 47 / 14,
  Mumbai 41 / 12 active listings (Kolkata 44 / 16, Pune 55 / 6 for comparison).
- The script skips ad groups that already exist, so it is safe to re-run. To add another city, add it to `CITIES`
  (needs a `/<slug>/rent-lease` and `/<slug>/buy` page on the site).
- Not changed: budget (₹350/day, shared by 14 ad groups now), bidding (portfolio Target CPA), negatives, the Bengaluru, Pune
  and Kolkata ad groups, or which Buy groups are enabled.

## Update 2026-10-25 — own bidding, off the poster target

Metro-Seeker Intent was moved off the shared `Bhavano-TargetCPA` portfolio to **Maximise clicks with a ₹25 max CPC**
(its recent average CPC was about ₹13.5). Reason: the shared target is built around "Post ad success", which seekers
almost never produce (2 conversions on ₹5.6k in October), so Target CPA had nothing to learn from and could throttle
delivery. Judge the pilot from the database (saved searches, requirements, messages), not from Google's conversion
count. The shared portfolio target went from ₹135 to ₹180 at the same time (poster cost per conversion was about
₹224). Rollback: set the campaign's bidding strategy back to portfolio `12257987260`, and the portfolio target back
to ₹135.

## Update 2026-10-26 — Other-Metro-Seeker Intent (Ahmedabad, Coimbatore, Jaipur, Lucknow)

Four cities with real inventory had no seeker ads: they were only in the Other-Metro **poster** campaigns (active listings, rent/lease
and buy: Ahmedabad 39/16, Jaipur 10/16, Lucknow 12/13, Coimbatore 12/9). Metro-Seeker Intent covers Bengaluru, Pune, Kolkata, Hyderabad,
Delhi NCR, Chennai and Mumbai. They were first added to Metro-Seeker Intent by mistake and **removed again the same hour** (no spend); the
decision is a separate campaign, so the other-metro budget and results can be judged on their own.

`ads_create_other_metro_seeker_campaign.py` (dry run, then Google-validated, then applied in one batch of 100 operations) created
**Other-Metro-Seeker Intent** (id `24392228394`), **PAUSED**:
- Own budget **₹200/day** (not shared), bidding **Maximise clicks with a ₹25 max CPC** (same as Metro-Seeker Intent since 2026-10-25).
- Copied live from Metro-Seeker Intent: Search network only (no partners, no Display), presence targeting, English, the 07:00–23:00 daily
  ad schedule, the Final URL suffix (campaign / ad group tracking) and the 6 phrase-match negative keywords.
- Locations: Ahmedabad, Coimbatore, Jaipur, Lucknow (geo targets taken from `Other-Metro-Generic Post Ad Intent`).
- 8 ad groups copied from the Bengaluru Rent / Buy Seekers groups (8 phrase-match keywords each, one responsive search ad each, final URL
  `/<city>/rent-lease` or `/<city>/buy`, display path `/rent/<city>` or `/buy/<city>`): **Rent groups ENABLED, Buy groups PAUSED**, as in
  Metro-Seeker Intent. All eight pages return 200.
- **Not copied:** the campaign's negative brand list (the API refuses it on this campaign: brand lists only apply to broad-match or
  exclusive targeting). Add it in the Ads UI if wanted. Sitelinks were not copied either (they are linked per campaign:
  `ads_sitelinks.py`); the Metro-Seeker ones are generic, so they can be linked to this campaign too.
- **Nothing spends until the campaign is enabled in the Ads UI.** The new campaign and ad group ids are in
  `apps/bff/src/ads/campaign-names.ts` (needs a BFF deploy for the admin to show the names).
- Rollback: pause or remove the campaign in the Ads UI; nothing else was changed.

### Enabled 2026-10-26 (manually, by the owner), first day
Other-Metro-Seeker Intent was enabled in the Ads UI on 2026-10-26 with its **max CPC set to ₹10** (created at ₹25) and the ₹200/day budget.
First day: 165 impressions, 21 clicks, ₹209, **average CPC ₹10.0, equal to the ceiling**, 90% of impressions lost to budget (the budget was gone
within the day). So in these cities the ceiling binds: a lower cap (₹5) would get almost no traffic here, unlike the metro campaign, where the average
click is about ₹5 and the cap rarely binds. Search terms already include PG queries (the Bengaluru Rent template carries a "pg for rent in <city>"
keyword). Judge it after about 7 days from the database (visits landing on `/ahmedabad/rent-lease` etc., logged-in rate, saved searches, messages),
not from Google's conversion count.

### Settings as of 2026-10-27 (set by the owner in the Ads UI, read back from the account)
| Campaign | Status | Bidding | Max CPC | Budget |
|---|---|---|---|---|
| Metro-Seeker Intent | Enabled | Maximise clicks | ₹10 (was ₹25) | ₹300/day (was ₹500) |
| Other-Metro-Seeker Intent | Enabled | Maximise clicks | ₹10 | ₹200/day |

Review in about 7 days: Metro-Seeker's average click was about ₹5 and its rank-lost share was falling before the change, so watch whether the ₹10 cap and the
smaller budget keep its clicks and impressions up. Still open: negative keywords for roommate / flatmate / competitor-brand / "how to" / "sites" queries.

## Negative keywords, 2026-10-27
`ads_add_seeker_negatives.py` (dry run, Google-validated, then applied) added **42 phrase-match negatives to each seeker campaign** (Metro-Seeker Intent and
Other-Metro-Seeker Intent), on top of the 6 brand negatives Metro-Seeker already had. Built from the 292 search terms that got a click in the last 30 days
(2,031 terms, 370 clicks, ₹3,896): the terms they would have blocked cost about ₹590 (15%), including one ₹149 click on "golanirentals" and ₹108 on "flatx".
- **Roommate / flatmate sharing:** flatmate(s), flat mate(s), roommate(s), room mate, flat sharing, flat share, flashmates, flatx, findmyroom.
- **Competitor and portal names:** olx, magic bricks, magicbricks, 99acres, nobroker, commonfloor, sulekha, squareyards, square yards, makaan, proptiger, quikr,
  golanirentals, golani rentals, rently, werent, propscanly, zolo, colive, stanza living, mylapore times.
- **Questions:** "how to", "where to search", "best way to find" (25 terms, ₹87, no sign of intent to see listings now).
- **Agencies / agents:** rental agency, rental agencies, property agent(s), estate agent(s).
- **Non-property words**, added only if they had appeared: none had, so none were sent.

**Deliberately not negatives**, which changes what was said earlier in the session: "website", "sites", "app" (people searching for a rental website or app are
exactly our users, for example "bangalore rent website" and "best app for rent house in bangalore"); "no broker" / "without broker" (a strong query for a direct-from-owner
site; only the brand "nobroker" is blocked); "pg" and "room" (we list them); buy words such as "for sale" and "lakhs" (they would also block the Buy ad groups if switched
on; 4 buy-priced queries reached the rent groups in 30 days). Each negative was also checked against the campaigns' own keywords so none blocks a keyword we bid on;
"bus" was dropped because it matched a legitimate search ("near new town bus stand kolkata").
Rollback: `python ads_add_seeker_negatives.py --remove` removes exactly these.

### Negatives moved into one shared list, 2026-10-27
`ads_seeker_negative_list.py` (dry run, Google-validated, applied in one batch of 147 operations) created the shared negative keyword list **Seeker Intent - negative keywords**
(48 phrase-match keywords: the 42 above plus the 6 older brand negatives), attached it to **both** seeker campaigns, and removed the 96 individual campaign-level copies.
Coverage is unchanged. Add or remove a seeker negative **once, in the list** (Ads UI: Tools > Shared library > Negative keyword lists). `ads_add_seeker_negatives.py` now refuses to run while
the list exists. The campaigns' negative brand list is a separate exclusion and was not touched. Rollback: `python ads_seeker_negative_list.py --rollback` puts the individual negatives back
on both campaigns and deletes the list. The owner-side campaigns still have individual negatives (23 competitor phrases plus "nobroker" on 9 campaigns); a second shared list for them is an option.


### Both seeker campaigns paused, 2026-11-10
`Metro-Seeker Intent` (24297610212) and `Other-Metro-Seeker Intent` (24392228394) were set to PAUSED (status read back from the account). Nothing else changed: budgets, bidding, the shared
negative list and the poster campaigns are untouched.
**Why:** 31 Oct to 9 Nov the two spent about Rs 1,421 (Rs 992 + Rs 429) for 684 clicks and 3 conversions (1 + 2), roughly Rs 475 per conversion against Rs 101-107 for the Rent Out, Sell and
Lease campaigns. The keywords that took the money were generic "rent in <city>" terms ("rental homes in chennai" Rs 221, 101 clicks, 0 conversions); 94% of spend was mobile. The cheap
clicks do not turn into "Save a search" conversions, which is the goal the pilot was built to optimise for.
**To resume:** re-enable both campaigns in the Ads UI. Before doing so, rethink the conversion goal (it is too rare for Smart Bidding to learn from) and the generic city keywords.
**Check after about a week:** re-run the 10-day report on the poster campaigns alone and look at Boost purchase volume before touching the Rs 100 target CPA or the Rs 25 CPC ceiling.

## Update 2026-11-21: seeker unlock conversion

The two Seeker Intent campaigns (`24297610212`, `24392228394`) were paused on 2026-11-10. In the 30
days before, they logged 1,515 visits; 128 people signed up from them, 44 of those viewed a listing
while logged in and 21 unlocked an owner's number. Google Ads saw only 5 conversions, because its
goals ("Save a search", "Post ad success") don't include that step.

- New Google Ads conversion action **"Seeker unlocked owner contact"** (`7912011079`, UPLOAD_CLICKS, category
  CONTACT), created with `ads_create_offline_conversion_actions.py`. **Secondary** (`primary_for_goal`
  false): it shows in All conversions but is not used in bidding, so the poster campaigns are
  unaffected.
- `ContactRevealService.revealContact` uploads it on the first reveal by a seeker (gclid from
  `User.acquisitionGclid`, else hashed email/phone), with transaction id `reveal-<listingId>-<userId>`.
  Skipped for staff and when iOS tracking was denied (`x-tracking-authorized: false`).
- Next step, not done: when a seeker campaign is re-enabled and moved to a conversion-based bid
  strategy, make this action primary (or a campaign goal) so it optimises on it. The campaigns use
  Maximise Clicks today, which ignores conversions.

### Metro-Seeker Intent paused and re-enabled, 2026-12-06
Found **ENABLED** on 2026-12-06. It had been switched back on on 2026-11-21, the same day the "Seeker unlocked owner
contact" conversion and owner-side seeker contact went live, so that was most likely deliberate. It was paused at the
owner's request after a report of "Rs 1,984, 1,547 clicks, 1 conversion" for the last 30 days. **That figure was
misleading:** it counted only the primary goal ("Save a search"). Counting all conversions, 6 Nov to 6 Dec (about
Rs 2,095 for Metro, Rs 2,280 with Other-Metro):

| Conversion (all conversions) | Metro | Other-Metro |
|---|---|---|
| New registration | 99 | 10 |
| Seeker unlocked owner contact | 30 | 0 |
| Post ad success | 8 | 1 |
| Boost purchase | 1 | 1 |
| Save a search (primary) | 1 | 0 |

About Rs 21 per sign-up and Rs 70 per unlock, at about Rs 1 a click. Search terms were clean (city rent searches such
as "house for rent chennai", "flat for rent in kolkata"; off-target "rental app" and brand terms about Rs 20). Chennai
spent most (Rs 873), then Bengaluru (Rs 503) and Kolkata (Rs 300). **Re-enabled the same day** at the owner's request,
status read back as ENABLED. Other-Metro-Seeker Intent stays paused (since 2026-11-10). The next step above still
stands: move to a conversion-based bid strategy with "Seeker unlocked owner contact" as the goal.
**Lesson:** when judging a campaign, read `metrics.all_conversions` by conversion action, not only `metrics.conversions`.

### Metro-Seeker Intent bids for owner unlocks, 2026-12-07
At the owner's request, through the API (validated first, read back):
- New custom conversion goal **"Seeker unlocked owner contact only"** (`customConversionGoals/6460353146`) holding just
  the action `7912011079`. The action stays **secondary** account-wide, so no other campaign's bidding changes.
- Metro-Seeker Intent's campaign goal config now points at that custom goal (it was the ENGAGEMENT category, i.e.
  "Save a search").
- Bidding moved from **Maximise Clicks** (Rs 3 CPC ceiling) to **Maximise Conversions** with no target CPA.
  Budget unchanged at **Rs 100/day**.
Before: about 90 clicks a day at about Rs 1.10, 30 unlocks in 30 days (about Rs 70 each). Expect a learning period of
1-2 weeks, fewer and dearer clicks, and Google may spend the whole Rs 100 each day (it can go up to 2x on a single day,
not over the monthly total). Unlocks are uploaded from the server (`ContactRevealService`), so they reach Google with a
short delay. Judge after about 2 weeks on unlocks per day and cost per unlock against Rs 70; also watch registrations,
which this goal no longer optimises for. Rollback: set the campaign back to Maximise Clicks with a Rs 3 ceiling and
its goal config back to the account default / ENGAGEMENT.
