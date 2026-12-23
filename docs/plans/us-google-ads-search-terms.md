# US Google Ads: first search terms review (read 2026-12-06)

## Status: proposals 1 to 3 applied 2026-12-06; 4 holds; 5 not applied

Companion to [`us-google-ads-copy.md`](us-google-ads-copy.md). Campaign `US-Owners-Post`, account 936-837-8142, read through the
Google Ads API. Only one day has traffic (5 Dec, account time), so every number is a small sample.

## What happened

- 592 impressions, 36 clicks, US$29.47, average click US$0.82. Almost all on mobile. Impression share about 10% or less
  (lost: 55% to rank, 40% to budget).
- 2 `New registration` conversions (Charlotte Sell, Washington DC Rent Out), 0 `Post ad success`. Not checked that the two
  accounts are real owners.
- The click cap is now US$2.00 (the copy doc says US$1.00; changed in the account on 5 Dec).

## Problems

1. **The searchers are renters and buyers, not owners.** None of the 312 search term rows shows a clear owner search. Of 20
   clicks with a visible term, 10 were people looking to rent ("houses for rent", "rooms for rent in farmingdale ny") and 10
   looking at homes for sale by owner ("alamosa homes for sale by owner"). Terms for the other 16 clicks are not shown.
2. **Three keyword patterns bring nearly everything:** `rental listing sites`, `for sale by owner listing sites` and
   `list a room for rent`, mostly through phrase match. The clearly owner-worded keywords (`rent out my house`,
   `list my house for rent` and so on) had almost no impressions.
3. **Ads name the wrong city.** The same generic keywords sit in all 15 cities' ad groups and locations are set on the campaign,
   so any ad group can serve anywhere. 31 of 36 clicks came from outside the ad group's city (Charlotte ads shown in New
   York, Dallas, Los Angeles), and landed on that city's posting form.

## Proposed changes (1 to 3 applied)

1. Pause the **phrase** versions of `rental listing sites`, `for sale by owner listing sites`, `for sale by owner listing`
   (with and without city) and `list a room for rent`. Keep the exact versions. Both sign-ups came from phrase versions, so
   this can remove them too.
2. Add campaign negatives (phrase): `near me`, `cheap`, `homes for rent`, `houses for rent`, `apartments for rent`,
   `rooms for rent`, `rentals`, `homes for sale`, `houses for sale`. Do **not** add `house for rent`, `for rent` or
   `for sale by owner`: they would block our own owner keywords.
3. Move the generic keywords into two ad groups (Rent Out, Sell) with no city in the ad, landing on `/us/post`. Keep city ad
   groups only for keywords that name the city.
4. Leave the budget and click cap alone until a week of cleaner traffic. Expect far fewer impressions after 1 and 2.
5. Before any bidding on conversions: make the unused web-page `Sign-up` action secondary (still primary).

Also seen: 6 of 30 ads rate Poor strength, the rest Average.

## Applied 2026-12-06

Through the Google Ads API, after the owner approved: 75 phrase keywords paused (the five patterns in 1, in 15 cities; 615 keywords
stay enabled) and the 9 phrase negatives in 2 added to the campaign. Checked that no negative blocks an enabled keyword.
To undo, enable the paused keywords and remove those negatives. Review search terms and impressions again around 13 Dec.

**Restructure (proposal 3), same day.** New ad groups `All Cities Rent Out` (202706172717, 20 keywords) and `All Cities Sell`
(202706173117, 12 keywords), each with one city-free ad to `/us/post`. The same keywords (480) are paused in the 30 city
groups, which keep only keywords that name their city (135). Both new ads were in review when applied. Their names for admin
are in `apps/bff/src/ads/campaign-names.ts` (deployed to the US server 2026-12-06, `sha-34656ae4`, backend only). To undo: pause the two groups and enable
the paused keywords other than the 75 phrase ones above.

**Owners only (2026-12-06, owner's request: ignore seekers for now).** Paused the keywords seekers also type (`rental listing sites`,
`for sale by owner listing`, `... sites`, and the city versions; 18 entries). Added 52 phrase and 36 exact seeker negatives
(145 campaign negatives in all). 149 keyword entries stay enabled, all worded as an owner's search. Checked that no enabled
keyword and none of 19 sample owner searches is blocked; `find`, `looking`, `rooms`, `realtor`, `furnished` and `studio` were
left out because owners type them too.

Of 267 search terms seen so far, 198 would now be blocked by a negative. Most of the rest are shapes such as
"house for rent los angeles" or "for sale by owner chicago", which cannot be blocked without also blocking owner searches
("list my house for rent in austin"); they came from keywords that are now paused. Review new terms weekly and add negatives.

**Phrase close variants (2026-12-06, later).** After the cleanup, phrase `sell my house by owner` (All Cities Sell) still drew
a buyer click on "house for sell by owner", and `list my house for sale by owner` showed for "sale by owner"; Google treats
them as the same meaning. Added three campaign negatives: exact `house for sell by owner`, exact `sale by owner`, phrase
`homes` (148 in all). None blocks an enabled keyword; owner keywords say "home", and negatives do not match plurals or close
variants. If buyer terms keep coming through phrase Sell keywords, the next step is to pause the phrase versions of the Sell
keywords and keep only the exact ones.

**More owner keywords (2026-12-06, owner's request).** After the cleanup the campaign had 8 impressions by 1 pm New York time
(622 on 5 Dec), and 96 of 149 enabled keywords showed "low search volume". Added 23 owner-worded keywords, phrase and exact
(46 entries; 195 enabled now), to the two All Cities groups. Search volumes could not be checked: Keyword Planner is refused
for this API token (explorer access) and the Semrush account had no units left, so these are picked by wording.
- **All Cities Rent Out:** find tenants for my rental, how to find tenants, find a tenant for my house, advertise my rental,
  where to advertise rental property, list rental property online, post my rental online, rent my house, rent my home,
  rent out my home, rent out my apartment, rent out my condo, how to rent out my house, renting out my house,
  landlord listing site, list my rental property.
- **All Cities Sell:** sell my house myself, sell my home by owner, how to sell my house by owner, sell my house without a
  realtor, list my home by owner, post my house for sale, advertise my house for sale.
- Skipped `fsbo listing site`: the campaign negative `fsbo` blocks it. No keyword is blocked by a negative.
- Watch: "how to find tenants" may draw property-management searches (`property management` is a negative), and "sell my
  house without a realtor" may draw cash-buyer searches (`cash offer`, `we buy houses` are negatives). Rollback: pause the 46.

## 2026-12-09: serving collapsed after the clean-up; cap raised, four phrases added

After the owner-only changes the campaign nearly stopped serving: impressions went from 622 on 5 Dec to 30, 59 and 13 on 6–8 Dec,
spend to a few dollars of the $20 daily budget. Cause as reported by Google: search impression share lost to ad rank over 90%,
lost to budget 0%. No negative blocks an enabled keyword; 94 of the city-named keywords are "rarely served" and the city groups
had no impressions after 5 Dec. Bid estimates were not available (the developer token's access level does not allow Keyword Planner).

Applied, owner approved:

- Maximise clicks CPC cap raised from US$2.00 to US$4.00 (daily budget unchanged at US$20).
- Phrase keywords added: "how to sell a house by owner", "sell without a realtor" (All Cities Sell); "how to rent a room in your
  house", "post a room for rent" (All Cities Rent Out).

Judge after 3–4 days (the 13 Dec check): impressions, spend, average CPC, share lost to rank, and whether the searches are still
from owners.

### Competitor sites added as negatives (2026-12-09, owner's request)

63 phrase negatives for rival listing, rental-software and home-selling sites (148 → 211 campaign negatives), among them
byowner, spokanebyowner, forsalebyowner, zumper, hotpads, rentlinx, turbotenant, avail, facebook, houzeo, opendoor and offerpad.
None blocks an enabled keyword. Of the searches seen 1–9 Dec they catch "byowner com", "firstkey homes rentals", "for rent com",
"hot pads rentals by owner", "rentlinx", "spokanebyowner com", "turbotenant rental listings" and "zumper rentals". A negative on
"facebook" and similar also drops owners comparing us with that site; revisit if volume stays low.

### Research and off-target searches blocked (2026-12-09, owner approved)

11 phrase negatives (211 → 222): calculator, how much, charge, charges, example, examples, sample, samples, reddit, government,
padsplit. None blocks an enabled keyword; they catch 12 of the searches seen so far (rent-pricing calculators and questions,
listing description samples, "padsplit host", "rent house to government"). "How to sell by owner" questions are left running.

Why nobody has posted from the US ads is not measured: 57 clicks 4–9 Dec (39 of them on 5 Dec, mostly before the seeker negatives),
2 registrations, 0 posts. The US GTM container holds only Google Ads tags (no Analytics), and the first-party page-visit log was not
read. Seen on a mobile walk of `/us/post` (not drop-off data): the house-rental form needs address or pin, 3 photos, price, beds,
baths, square feet and a 50-character description; the post page does not say whether posting is free; the US home showed no
listings; the suggested title read "House for Rent in Atlanta" before any location was set.

## 2026-12-10: tool and document searches blocked (owner)

Added as campaign-level phrase negatives on US-Owners-Post (222 → 230): `how much to charge`, `kit`, `paperwork`, `contract`,
`contracts`, `taxes`, `irs`, `what is`. `calculator`, `sample(s)`, `example(s)`, `tax` and `reddit` were already negatives.
None blocks an enabled keyword. "Without a realtor" and "where to list" searches are kept on purpose: those are owners about
to list, even when worded as questions.

## 2026-12-20: "sell without a realtor" paused (owner approved)

- **Result so far (5 to 19 Dec):** $170.04, 112 clicks, 3 registrations, 0 posts. The click cap was lowered in the Google Ads website from US$4.00 to US$2.00 on
  9 Dec and to US$1.00 on 11 Dec (account change history). Since then: 12 to 19 Dec, $19.83, 165 impressions, 20 clicks, about 90% of impressions lost to rank.
- **Change:** the phrase keyword `sell without a realtor` (All Cities Sell) is paused: 122 impressions, 15 clicks, $21.22 since 5 Dec. Google matched it to
  buyer-style searches such as "houses on sale by owner", "sold by owner" and "private property sale". This reverses part of the 10 Dec note above, which
  kept "without a realtor" searches. `sell my house without a realtor` (exact and phrase) still runs.
- **Not changed:** the US$1.00 cap and the US$20 daily budget. Of 24 ad visits from 12 to 19 Dec, 3 reached the posting page, so paying more per click is
  not expected to bring posts yet.

## 2026-12-22: posting page says it is free (deployed to US)

- **Found:** of 117 non-bot ad sessions since 5 Dec (105 mobile), 70 reached `/us/post`, 62 saw the first screen, 8 reached the
  details step, none reached the preview, and there were 3 sign-ups with no listing.
- **Change:** the first screen of the US posting page shows "Free to post. No commission." and says sign-in comes before preview and
  publish. It appears only while every posting fee in Admin is zero, and is loaded client-side, so it is not in the server HTML.
  URL, title and headings are unchanged.
- **Not done in this change:** first-screen taps and sign-in before preview. Both followed the same day ([us-fix-first.md](us-fix-first.md)).
- **Deployed to US 2026-12-22:** web `sha-7331403e` (PR 387), with the other web changes on master since 19 Dec, including the
  homepage Rent / Buy / Post row. Checked live at phone size: the line shows on `/us/post`, no console errors.

## 2026-12-23: campaign paused, and stays paused (owner)

- **Found (account change history, US Eastern):** US-Owners-Post was paused in the Google Ads website on 20 Dec at 10:01 pm. Spend had already dropped after the
  click cap went from US$2.00 to US$1.00 on 11 Dec at 9:42 pm: $22.82 and 23 clicks from 12 to 20 Dec, about 90% of impressions lost to rank, none to budget.
- **Total, 4 to 20 Dec:** $173.03, 115 clicks, 3 registrations, 0 posts. Account active, billing approved, no spending limit.
- **Owner's decision, 23 Dec:** keep it paused. The "Free to post" line went live on 22 Dec, after the pause, so no ad visitor has seen it.
- **First-screen taps are already recorded** ([us-fix-first.md](us-fix-first.md), item 5): US since 22 Dec, India since 23 Dec, shown on Admin's Post funnel page.
  Checked 23 Dec: India has real taps. The US has none yet: its 11 visits to `/us/post` since the deploy never sent the "first screen seen" record a browser
  sends, so they look like bots.
- **Limit:** leaving is sent only when the page itself closes or goes to another address, so phone users who switch app and never return are likely missed.
  A count that includes them has been live since 2026-12-23 ([us-fix-first.md](us-fix-first.md), item 5).
