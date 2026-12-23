# US: realtor.com listings import (2026-12-10)

## Status: done — 1,157 listings live (1,002 with agent contact); photo download finished, nothing left to import

## What it is

About 1,100 realtor.com listings (Apify facts CSVs in `leads_output/realtor_us_all/` on the US host) posted to
Bhavano US as public listings, with their first 6 photos at 1280×960. The user confirmed Bhavano is licensed to
republish these listings' photos and descriptions (2026-12-10).

## Pieces (repo root; run from `~/bhavano` on `bhavano-us-app`)

| Script | Does |
|---|---|
| `realtor_photo_map.py` | Builds `photo_map_1280x960.json`: listing URL → every photo as `<id>-m…rd-w1280_h960.webp` / `<id>-f…rd-w1280_h960.webp`, from `photo_urls` in `actor_response_json` (no realtor.com page fetches). |
| `realtor_download_first6.py` | Downloads the first 6 of each listing from the rdcpix CDN (`-m…` → `ap.rdcpix.com`, `-f…` → `ar.rdcpix.com`) into `photos_1280x960_first6/images/`; writes `photo_manifest.csv` and `photo_map_1280x960_with_paths.json`. Stops on 403/429. |
| `realtor_first6_retry.sh` | Cron wrapper (user crontab, `17 */2 * * *`, tagged `# realtor-first6-retry`): probes one image, resumes at 1 worker / 1 s, removes its own cron line when complete (it has: download finished 2026-12-10, 15,004 photos, 1,881 gone from the CDN). |
| `realtor_link_agent_contacts.py` | Links each imported listing to its listing agent as `claimContact` (see Agent contacts). |
| `realtor_import_us_listings.py` | Posts listings through the real API (`POST /uploads`, `POST /listings` on the bff at `172.18.0.2:4000`) under the US Bulk Import owner. |

US Bulk Import owner: created with `prisma:seed:bulk-import-owner` on 2026-12-10, id `cmxh4k7l000008elill465nii`
(phone `9000000002`, same as India).

## Mapping (approved 2026-12-10)

- single_family / house / duplex_triplex / multi_family → `house`; apartment → `apartment`; condos / condo / coop /
  condop → `condo` (an apartment for sale also → `condo`: the API only allows apartments for rent); townhomes →
  `townhouse`. Listings whose price is outside the API's range for the category (e.g. a $5,000 sale) are rejected. for_sale → `sell` (priceQualifier ""), for_rent → `rent` ("/month").
- Attributes: bedrooms, bathrooms (full), halfBathrooms, carpetAreaSqft, yearBuilt, parkingSpaces + parkingType
  garage, hoaFee, lotSizeAcres (house/townhouse), newConstruction (sell only), fromBroker = yes.
- Area = first `neighborhoods` entry that `cleanAreaName` accepts (skips "Near …" names such as Chicago's "Near North
  Side", and names over 60 characters), else the city; title generated ("3 Bed House for Sale in <area>"); description =
  `description_text` (generated from the facts if under 50 chars); lat/lng from the CSV.
- Agent name/email/phone are never sent.
- Skipped: land (49, `plot` not mapped), mobile/other (3), ready_to_build (167), rows missing price/beds/baths/sqft
  (1,351, mostly rental buildings), rows with fewer than 3 downloaded photos (API minimum `MIN_PHOTOS`).

Also enforced: `hoaFee` only on sales, and `lotSizeAcres` dropped when it rounds below 0.01 acres (API minimum).

## Rerunning

Listing ids are `uuid5(realtor URL)` and created ones are kept in `us_import_state.json`, so a rerun only creates new
ones (e.g. after more photos download):

```bash
cd ~/bhavano/leads_output/realtor_us_all
AUTH_JWT_SECRET="$(docker exec bhavano-us-bff-1 printenv AUTH_JWT_SECRET)" \
  python3 ~/bhavano/realtor_import_us_listings.py --owner-id cmxh4k7l000008elill465nii [--dry-run] [--limit N]
```

## Agent contacts (2026-12-10)

`realtor_link_agent_contacts.py` (same folder) gives each imported listing its listing agent as `claimContact`, so
"show contact" reveals the agent's phone/email (ContactRevealService's Bulk Import fallback). One `OutreachContact`
per listing (`claimContactId` is unique), id `rus<uuid5(href)>`, phone `+1 (xxx) xxx-xxxx`, office in `notes`.
Run once with the user's OK: **872 linked**; 128 listings have no agent phone/email and still show "not verified".
After the 2026-12-10 reruns (1,157 live): **1,002 linked**, 155 without agent details.
For new listings after a rerun, run it again (it skips listings already linked):

```bash
cd ~/bhavano/leads_output/realtor_us_all
python3 ~/bhavano/realtor_link_agent_contacts.py --owner-id cmxh4k7l000008elill465nii > link_agent_contacts.sql
psql "$(docker exec bhavano-us-bff-1 printenv DATABASE_URL)" -v ON_ERROR_STOP=1 -1 -f link_agent_contacts.sql
```

**Never message these agents.** They never consented. Campaign audiences have no tag exclusion, so each contact is
also `consentState = opted_out` (every send path skips it) with `cityId`/`areaId` null (city campaigns and claim
reminders need them); tags `realtor_us_import`, `do_not_contact`; `businessCategory = us_listing_agent`.

### Company contacts for hidden rentals (2026-12-23)

118 rentals were hidden because the source gave no agent phone or email. They came mostly through landlord tools (You Got
Listings 41, Avail 22, TurboTenant 20, Zumper 14), not agents' MLS feeds. 41 of them name a company or agent, in the
description or the data. With the user's OK, **31 were linked** to the business phone/email on the company's own website:
Encore Living 11, APT Locator 10, Landstar Realty Group 5, Ziprent 2, PMI San Francisco 1, Earnest Homes 1, Forbes Real
Estate 1. Contact details are in the database only (this repo is public).

- Same rules as above (`opted_out`, `do_not_contact`, null city/area: never message them), plus tag `company_website`,
  the source page in `sourceRef`, and id prefix `rco`.
- Result: visible rentals 134 -> 165, hidden 118 -> 87. US sitemap 1,355 -> 1,395 addresses (31 listings, 9 browse pages).
- Left hidden: 77 with no identifiable company (private landlords' personal numbers were not looked up), 8 with no usable
  official contact, and 2 (PPG, Nadlan) whose companies' current rental pages do not seem to list the home.
- Not verified: only 901 Powell St (PMI) was confirmed as still advertised. The legal names in the Encore Living and APT
  Locator ads (Blue Stream Real Estate, Goldmount Investments LLC) were not found on those companies' websites.

## Caveats

- Imported listings expire after 30 days like any post (first batch: 2027-01-09).
- The site watermarks every photo "Bhavano"; check that the license allows it on agents' photos.
- First run (stopped and fixed): 23 listings failed (fewer than 3 photos; rent without "/month"), after their photos
  were uploaded, leaving orphan photo objects in R2 `bhavano-photos-us` under those listing ids. A rerun with the same
  id reuses the same keys.
- Seeding ran `pnpm` in the bff container, so Corepack downloaded pnpm 11.11.0 inside it (gone on recreate).
- Listing slots: the Bulk Import account's cap is Agent Pro units × 20. The seed sets 50 units (1,000 ads); on
  2026-12-10 it was raised to 60 units (1,200) with the user's OK, after a rerun hit `LISTING_SLOT_CAP_REACHED`.
  Re-running `pnpm prisma:seed:bulk-import-owner` resets it to 50.
- Takedown and reactivation (2026-12-10): at 12:08 UTC all 1,157 were set `deactivated` + `flagged` by a system
  action (not these scripts), logged as "taken offline at owner's request, pending agent permission". After the
  user confirmed agent permission was sorted, they were set back to `active` + `approved`, with a matching
  `ListingEditLog` row per listing (action `approved`, id prefix `rel`).

## Descriptions rewritten (2026-12-10)

The imported descriptions were Realtor.com's text word for word, so every page duplicated content Google already has
at the source. At the owner's request all 1,157 were rewritten and applied on 2026-12-10:

- **Rules** (`leads_output/us_description_rewrite/rules.md` on the user's machine): only facts in the original text or
  the listing's own data; numbers that conflict with the data are left out; no names, addresses, contact details,
  calls to action, rent/price/deposit/financing figures (monthly HOA, maintenance and co-op fees stay), urgency or
  incentives; fair-housing safe (describes the home, not who it suits); plain tone; restructured, not paraphrased.
- **How:** written in 12 parallel batches by Claude subagents, then a second review-and-fix pass over all of them
  after a fact-check of 38 rewrites found about 1 in 8 with a real problem (rent figures, "suits a buyer", application
  text, bathroom details implying a different total). A second fact-check of 40 random rewrites found no major
  problems (17 minor wording issues, the clearest fixed).
- **Result:** average length 1,075 → about 615 characters; mean share of 6-word runs copied from the original 1.8%.
- **Applied** in one transaction (`apply.js` in the US bff container): `UPDATE "Listing"` only where the description
  still equalled the exported text, plus a `ListingEditLog` row per listing (`actorType` system, action `updated`,
  `changes.description.{before,after}`, id prefix `rdw`). 1,157 updated, 0 skipped.
- **Rollback:** `rollback_before_after_2026-12-10.json` (same folder) has the before/after text for every id, and each
  `ListingEditLog` row holds the original as `changes.description.before`.
- **Not verified:** whether Google treats the pages as unique now; check indexing of US listing pages in Search
  Console (property `https://www.bhavano.com/us/`) over the next weeks. Data problems seen while rewriting (floor
  areas of 1, 5, 100 or 99,999 sq ft; studios with bedroom counts; bath counts that disagree with the text) were left
  in the data, untouched.

## Square footage fixes (2026-12-10)

The source CSV (`sqft`) had placeholder or impossible floor areas, copied into `attributes.carpetAreaSqft`. Checked
every imported listing (values under 300, 9,999/99,999, over 20,000, under 150 sq ft per bedroom, or a living area in
the agent's text that differs by more than 15%), then changed 7 (edit-log ids prefixed `sqf`, before/after in
`leads_output/us_sqft_fix/payload.json` on the user's machine):

- **Removed** (no evidence for a real value; the page now shows no floor area and area price-per-sq-ft stats skip
  them): 5823b683 (5), a8094c17 (100, a 2-bed apartment), f2ffa0b7 (1), af5c199e (9,999), c098fb6d (99,999),
  f44c9eb3 (9,999). `carpetAreaSqft` is required on the post/edit form, so an owner edit would have to supply one.
- **Corrected** from the listing text: ee7d8c91 (Coral Way) 1,008 → 2,529 (the text gives 2,529 sq ft including a
  permitted 1,600 sq ft addition; 1,008 is the older public record).
- **Checked and left:** 30e0e9c0 (21,363 sq ft is right; see below for its category); 92df26b9 (120 sq ft is a single room for rent); 6542f43d (264 sq ft San Francisco
  micro-studio). Listings where the agent's figure and the public-record figure simply differ (e.g. 0426829f,
  b0b08bb9, ca212571) were left as they are.
- **Two other-field fixes, done through admin-us "Edit listing" at the owner's request (2026-12-10):**
  - 30e0e9c0: a six-story office-over-retail building posted as a "Studio House" → category `commercial`, property
    type Office, 21,363 sq ft, 6 restrooms, title "Office Building for Sale in Downtown Boston".
  - c5d40d8b (Grove Park): 12 bed / 6 full + 2 half → 6 bed / 3 full + 1 half, as its text says; title "6 Bed
    House…"; bedroom counts added back to the description.
  - Both old URLs 308 to the new ones (the listing page looks up by id and redirects to the canonical path).

## Rollback

All imported listings are owned by the Bulk Import user; deactivate them by owner id (needs the user's OK).

Agent contacts: `UPDATE "Listing" SET "claimContactId" = NULL WHERE "claimContactId" LIKE 'rus%';` then
`DELETE FROM "OutreachContact" WHERE id LIKE 'rus%';` (needs the user's OK). For the 31 company contacts, use the same two
statements with `'rco%'`; those rentals become hidden again.
