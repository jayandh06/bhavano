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

## Rollback

All imported listings are owned by the Bulk Import user; deactivate them by owner id (needs the user's OK).

Agent contacts: `UPDATE "Listing" SET "claimContactId" = NULL WHERE "claimContactId" LIKE 'rus%';` then
`DELETE FROM "OutreachContact" WHERE id LIKE 'rus%';` (needs the user's OK).
