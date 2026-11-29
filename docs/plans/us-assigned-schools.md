# US listings: the poster states the assigned schools

## Status: phase 1 built 2026-11-29, switched off until the lawyer's check; phases 2 and 3 not built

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

- Loaded into our own database once a year, not called while someone posts. **Check the reuse and attribution terms** first, and
  whether to load the government's file directly instead.
- Closed schools are left out. A school appears in each list its grades cover when its level is "other".
- Names arrive abbreviated and in capitals (`ALLISON EL`, `ANDERSON H S`): the loader writes readable ones (Allison Elementary,
  Anderson High School), keeping the original beside it. Spot-check before release.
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

## Phase 1 as built (2026-11-29)
- **Switch:** `assignedSchools` in `packages/types/src/market.ts`, off for both markets. With it off no form asks and no listing page
  shows the answers; the US Terms line is hidden too. To release: get the lawyer's check, set it to `true` for the US, update the
  test that expects it off, and deploy the US server, website and admin (the app needs a new build, since it carries its own copy of
  the settings).
- The four fields and the shared checks are in `assignedSchools.ts`. The server refuses a bad name and trims it, and the AI writer is
  given the answers without schools. The completeness meter never asks for them.
- The website and app show the form note and the listing page note. The admin listing page warns about an entry that reads like a
  rating or praise.
- Not seen on a running site or phone: the switch is off.

## Phases
1. The four typed fields with their checks and the listing page. (Built.)
2. School table and loader, district filling and pick lists on the website.
3. The app.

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
