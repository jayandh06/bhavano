# US listings: the poster states the assigned schools

## Status: switched on for the US 2026-11-30 (website, server, admin), on the owner's instruction; lawyer's check not recorded; phase 3 (app) built, waiting for an app build and release

Part of [us-listing-model.md](us-listing-model.md). US only; India's forms and pages do not change.

## Goal
Let the person posting a US home state its school district and assigned schools, and show buyers and renters what was stated. The
district is filled in from the map location, and the schools are picked from that district's list. US listing data standards carry
the same kind of fields (elementary, middle, high school and district).

## Fair Housing rules for this feature
A school's name is a fact. Comment about schools can read as steering families toward or away from areas, so:
- Names only. No ratings, scores, distances, praise or "good for families".
- Never required, and never asked of buyers or tenants (no "preferred school district" in requirements or saved searches).
- No search filter, area pages, page titles, descriptions, URLs or ads built from schools.
- No school is preselected or ranked: the list is alphabetical, and the poster chooses.
- The AI description writer is not given these answers.
- **A US lawyer confirms the fields and the wording before release.** This extends the earlier rule that US text we write does not
  describe schools: here the poster states a name and we repeat it.

## What the poster sees
A section "Assigned schools (optional)" after Property details, for house, townhouse, condo, apartment and manufactured home, for
sale and rent. Not for land, multi-family, rooms, storage or commercial.

| Field | Key | How it is filled |
|---|---|---|
| School district | `schoolDistrict` | Filled from the map location; the poster can change it |
| Elementary school | `elementarySchool` | Searchable list of the district's elementary schools |
| Middle school | `middleSchool` | The same, middle schools |
| High school | `highSchool` | The same, high schools |

- Every list has "Not listed: type the name", for private and new schools.
- Help line: "Choose only the schools this address is assigned to. Check with the district if unsure."
- Without a map location, or when the lookup fails or finds nothing, the four boxes are typed. Posting never waits for it.
- Changing the location looks the district up again; if it changes, the three school answers are cleared and the poster is told.

## What the viewer sees
The filled-in names under "Assigned schools", followed by: "Stated by the person who posted this ad. School boundaries change.
Confirm with the school district." Nothing is shown when all four are empty.

## Data

### District from the location
The server calls the free [US Census Geocoder](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html) with the
listing's latitude and longitude and the school district layers, with a short time limit. The result's code (`GEOID`) is the national
district id. Tested 2026-11-29 for central Austin: Austin Independent School District, `4808940`.

Some places have separate elementary and secondary districts instead of one unified district. Then the school lists are taken from
both, and the district box shows both names.

This sends a listing's location to the Census Bureau; say so in the US Privacy Policy.

### Schools in a district
National public school data (the Common Core of Data), tested through the
[Urban Institute Education Data API](https://educationdata.urban.org/documentation/):
`/api/v1/schools/ccd/directory/2023/?leaid=4808940` returned 127 schools: 79 elementary, 19 middle, 20 high, 9 other or not stated.

- Loaded into our own database once a year, not called while someone posts. The portal licenses its data under
  [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/) (checked 2026-11-29; no commercial limit stated), so the form credits
  it under the lists. It also asks to be told about public projects that use the data (the owner's choice).
- Closed, inactive and not-yet-open schools are left out.
- Names arrive abbreviated and often in capitals (`ALLISON EL`, `ANDERSON H S`): the loader writes readable ones (Allison
  Elementary, Anderson High School), keeping the original beside it. Spot-check before release.
- Public schools only, and about a year or more behind. It lists a district's schools, **not which serve an address**.

## Checks on what is typed
Text answers have no server check today, so this adds one:
- A new optional `maxLength` on a field (80 here), enforced by the server and both forms.
- Letters, numbers, spaces and `. ' - & , ( ) / #` only. No web addresses, emails or line breaks.
- A typed name that looks like a rating or praise ("10/10", "top rated", "best") is flagged for admin review rather than refused,
  since real school names can contain such words. Names picked from the list are not flagged.

## Work

| Area | Change |
|---|---|
| Database (US and India) | A new table of schools (national id, district id, district name, name, level, grades, status, data year). Empty in India |
| Loader | A yearly script that fills the table for the US |
| Server | District lookup by location; list a district's schools by level; validate typed names; keep all four out of the AI writer's input; the review flag |
| `packages/types` | The four fields in `usCategoryFields.ts`; a `schools` section with its label and US order; `maxLength`; a "pick from a district's list" field kind; one shared name check |
| Website | A searchable list field; district filling in the posting and edit forms; the listing page note |
| App | Same, in the next app release |
| Admin | Appears in the US edit form; show the review flag |
| Terms and privacy | School information is supplied by posters and not verified; the Census lookup |

Listing answers stay in the one set of values they are stored in now: the names as text, with the district id beside them so lists can
be shown again when editing. The India database migration goes out with an India deploy, confirmed with the owner first. Rebuild the
committed `packages/types/dist`.

## Phase 3 as built (2026-11-30)
- The app's posting and edit forms fill the district from the pin and offer each school in a full-screen list with a search box. A
  name that is not listed is used as typed (the row after the matches); an answer can be cleared. Without lists the boxes are typed.
- The lookup runs in the form that holds the pin (the posting wizard and the edit screen's fields), with a 12-second limit and one
  retry; moving to another district clears the schools and says so, as on the website.
- The list helpers moved to `@bhavano/types/assignedSchools` (`filterSchools`, `applyPinLookup`, `SCHOOL_LIST_OF`), used by both.
- **Checked:** unit tests; the school section in a browser build of the app against the live US server. **Not run:** on an Android or
  iOS device (the list screen, its keyboard and back button), or inside a whole posting.
- Reaches people with the next app build; India's app shows nothing new.

## Phase 2 as built (2026-11-29)
- **Table** `School` (migration `20261129180000_add_school`, both databases; empty in India): national school id, district id and
  name, state, readable and official name, lowest and highest grade, three yes/no list columns, data year. No status column, since
  only operating schools are stored.
- **Loader** `prisma/loadUsSchools.ts` (`pnpm load:us-schools`, `--states`, `--year`, `--dry-run`): all states, newest year 2024.
  Runs only with `MARKET=us`; replaces one state per transaction and keeps a state whose download is empty or under half of what is
  stored. The directory refuses a request without a client name, so it sends a generic one.
- **Which list:** by stated level, and by grades taught (1 to 4 elementary, 7 to 8 middle, 9 to 12 high), so K-8 schools are in two.
  Every other open public school of the district is listed, including alternative and juvenile programmes.
- **New York City:** the Census has one district (`3620580`); the directory's numbered geographic districts are filed under it.
  Charter schools that are their own district are not in a district's list (type the name).
- **Server** `GET /schools/by-location?lat&lng` (district plus three alphabetical lists) and `GET /schools/by-district?id`; 404
  while the market does not ask. The Census call has an 8-second limit and answers are cached by point. Elementary and secondary
  districts are returned together.
- **Saved with the listing:** `schoolDistrictId`, kept only for categories that ask, never shown, not given to the AI writer.
- **Website:** the district fills from the pin; elementary, middle and high boxes search the lists and accept any typed name. A pin
  in another district clears the schools and says so. A failed lookup is tried once more, leaves the answers and, if any are filled,
  asks the poster to check them. Opening the edit form writes nothing for a listing saved without a district id.
- **Admin:** a flagged name that is in the district's list is no longer warned about. The admin edit form keeps typed boxes.
- **Privacy:** the US policy mentions the Census lookup while the switch is on (update its date at release).
- **Checked:** unit tests; the loader's mapping on real data for four states without writing; all 15 launch cities' districts match
  the directory (New York through the mapping); the website fields in a browser on desktop and phone widths, using the real lookup
  code over Texas data held in memory. **Not run:** the full posting or edit pages.
- **On the US servers (2026-11-30):** `sha-372581ff` deployed (migration applied); the loader stored 96,696 schools of 18,075
  districts for 2024, no state skipped (table 18 MB). All 15 launch cities' districts have schools. India not deployed.

## Release steps
1. Lawyer's check of the fields and wording.
2. Done 2026-11-30: US deployed and schools loaded. Each year, reload in the server container (`/app/apps/bff`):
   `npx tsx prisma/loadUsSchools.ts --year <year>`.
3. Done 2026-11-30: switched on and deployed (the US Terms and Privacy dates updated).
4. Still open: the lawyer's check of the fields and wording; a real posting and edit by a signed-in user.

## Known limits
- Apps built before the switch do not show the school boxes. They keep stored school answers when editing, but moving the pin there
  does not look up the district or clear them. Builds between the switch and phase 3 show typed boxes only.

## Phase 1 as built (2026-11-29)
- **Switch:** `assignedSchools` in `packages/types/src/market.ts`, on for the US since 2026-11-30, off for India. With it off no form
  asks and no listing page shows the answers; the US Terms and Privacy lines are hidden too. To switch off again: set it to `false`
  for the US, update the test that expects it on, and deploy the US server, website and admin. An app build carries its own copy.
- The four fields and the shared checks are in `assignedSchools.ts`. The server refuses a bad name and trims it, and the AI writer is
  given the answers without schools. The completeness meter never asks for them.
- The website and app show the form note and the listing page note. The admin listing page warns about an entry that reads like a
  rating or praise.
- Not seen on a running site or phone: the switch is off.

## Phases
1. The four typed fields with their checks and the listing page. (Built.)
2. School table and loader, district filling and pick lists on the website. (Built.)
3. The app. (Built; not released.)

## Check while building
- **Still to check:** an app already installed does not know these fields; confirm that editing a listing in it keeps the stored
  school names.
- Separate from this feature: the AI writer is also given nearby landmarks, which can include schools; leave schools out for the US
  before a US AI key is added.
- The AI writer's instructions are written for India (rupees, "in India"). Fix that for the US separately before a US AI key is added.
- India: forms, pages and validation unchanged.
- SEO: names appear in the server-rendered listing page only; no new routes, metadata, sitemap or robots changes. The US stays
  noindex until launch.

## Later, only if wanted
1. Link to the district's address lookup, which needs a list of district addresses.
2. Suggest assigned schools from a paid boundary service, after checking price and licence.

## Decisions
| # | Question | Recommendation |
|---|---|---|
| 1 | Required? | No, optional |
| 2 | Rentals too? | Yes |
| 3 | District filled from the location? | Yes, editable |
| 4 | Legal check | Before release; building can start first |
