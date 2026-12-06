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
