# US price research from Realtor.com through Apify

## Status: using solidcode's Actor, checked with two small live runs 2026-11-29; no full collection yet

Asked for by the owner. `get_us_market_prices_apify.py` collects asking prices and rents for chosen US cities through an Apify Actor,
to check [price limits](us-price-limits.md) and plan the launch.

## Risk, and the limits built in
- Realtor.com's terms are reported to forbid scraping. They could not be opened to confirm it. Running the script is the owner's
  decision and carries that risk.
- Listing photos and descriptions are copyrighted. Image files are never downloaded, but the Actor-provided image URLs and
  descriptions are saved in the private research CSVs at the owner's request. Do not publish or reuse them without the agent's
  or owner's written permission. The only import into Bhavano takes the agent's own files (below).
- Saved: property facts including street address, county, latitude and longitude, a Google Maps link, the listing link and MLS
  reference; and, in a separate file, listing agents' business contacts. No owner details are collected. The detailed collector
  keeps every returned field and the complete item JSON in the CSV; Apify also keeps each run's results in the account for a
  limited time.
- Agent contacts: US law restricts marketing texts and automated calls without consent, and marketing email needs an opt-out.
  Collecting them from Realtor.com carries the terms risk too.
- Nothing is called without `--run`. Each Actor run is capped with `maxTotalChargeUsd`, and a run estimated above `--max-cost`
  (US$5) is refused.

## The Actor
[solidcode/realtorcom-scraper](https://apify.com/solidcode/realtorcom-scraper), chosen from its public page on 2026-11-29: not
deprecated, 31 users and 2,086 of 2,090 runs succeeding in the last 30 days. US$0.00096 per result and US$0.008 per run start on the
no-discount tier. Detail pages are switched off. Input names come from its published schema; the live runs confirmed the result
fields, including some its page does not list (`baths_full`, `baths_half`, `garage`).

[epctex/realtor-scraper](https://apify.com/epctex/realtor-scraper) was tried in the code the same day and reverted by the owner before
any run: about twice the cost (agent, garage and bathroom counts need a detail lookup there), no agent email in its sample result,
and 6% of its runs failing in the last 30 days, against more users (131) and unit counts.

## Running it
1. Add `APIFY_API_TOKEN=...` to `.env` (never in chat or the repository).
2. `python get_us_market_prices_apify.py` shows the plan and cost.
3. `python get_us_market_prices_apify.py --run --cities "Austin, TX" --statuses for_sale --limit 10` is a check costing about 2 cents.
   Confirm the counts look right: results in the city, with a price, a map location and an agent.
4. `python get_us_market_prices_apify.py --run` collects Austin, Dallas, Houston, Atlanta and Phoenix, for sale and for rent, 100
   each: about US$1.04.

Output, in `leads_output/realtor_us/`: `facts_<time>.csv` (one row per property), `agents_<time>.csv` (one row per agent, with the
properties each holds) and `summary_<time>.csv` (median and quarter prices and price per square foot for each city, status and type). Rental prices are the monthly rent. Nearby places the site adds to a city's
results are marked and left out of the summary.

## Bathrooms and garage
`full_baths` and `half_baths` come from the results' `baths_full` and `baths_half`, worked out from `baths_consolidated` only if both
are missing. `garage` is the number of spaces, empty when the listing gives none (which may mean none or not stated). The import fills
in bathrooms and, with a garage, Parking and the number of spaces. Without neighborhood names it uses the ZIP code as the area.

## Map locations
`location_found` is true when the coordinates are numbers inside the United States, and `google_maps_link` opens that point. This
catches missing or swapped values, not a pin on the wrong building: check a few links by eye.

## Live runs (2026-11-29, Austin, for sale, 10 results each, about US$0.02 each)
- All results were in the city and priced. In the second run all 10 had an address, map location, property id, listing link and MLS
  reference; all 9 that were not land had full and half bathroom counts; 5 had a garage count; 7 agents covered 9 listings (name for
  all 7; email, phone and office for 6).
- Empty in every row: `neighborhoods`, `tags`, `hoa_fee` and the mortgage, foreclosure, pending and contingent fields.
  `price_per_sqft` is worked out from price and size.
- Results appear to come newest first, and 3 of 10 were `ready_to_build` builder plans, which stay in the facts file and are left out
  of the summary.
- The price-research export does not include past-sale facts. The all-fields export below includes every field the Actor returns
  for the selected for-sale and for-rent searches, including any property history. A sold home among the results is dropped.
  Map points have not been checked against the buildings.

## Importing an agreeing agent's listings (built 2026-11-29, not yet run against the live site)

`import_us_agent_listings.py` creates listings only from what an agent sends after agreeing. Photos and description are files the
agent supplied; the script downloads nothing. Address city, map location, size and similar facts come from the facts file.

1. The agent agrees in writing and sends 3 to 6 photos and a description, confirming Bhavano may publish them. Keep that message.
2. The agent signs in once on the US site with Google. Their user id is on the US admin's Users page.
3. For each property, make `leads_output/agent_listings/<property_id>/` with the photos and a `listing.json` (format at the top of the
   script): who agreed, when and how, `rights_confirmed`, sale or rent, the price the agent confirms, title and description.
4. Check without sending: `python import_us_agent_listings.py --facts <facts.csv> --agent-email <email>`.
5. Add `US_AUTH_JWT_SECRET` (the US server's `AUTH_JWT_SECRET`) to the local `.env`, then run again with `--owner-id <id> --publish`.

- The listings belong to the agent's own account, so enquiries reach them and they can edit or remove the ads.
- Running twice does not duplicate: the listing id is derived from the account and property.
- The server's usual checks apply, including moderation and the account's free listing limit.
- The facts file must have property ids (the very first run's file has none). Name each folder from the facts file you pass in.
- Imported: houses, townhouses, condos, apartments (rent), manufactured homes, multi-family (add `unitCount`) and land.
- Test: `python -m unittest test_import_us_agent_listings` (no network).

## All fields, for given areas (`get_us_listings_all_apify.py`, written 2026-11-29, not yet run live)
A second script, beside the price one, for reviewing everything before deciding what to load into Bhavano US.
- Areas are `City, ST` or 5-digit ZIP codes: `python get_us_listings_all_apify.py --run --areas "78704; Plano, TX" --statuses for_sale`.
- Detail pages are on. A run is started and waited for (up to 30 minutes); a run that ends early keeps the results it saved.
- The facts, summary and agents CSVs are atomically refreshed after each completed city/status search, so partial results survive
  later failures or interruption.
- `facts_<time>.csv` in `leads_output/realtor_us_all/` has the usual columns first, then **every other field returned**: photo and
  image links, descriptions, schools, history, features, estimates, risk scores and advertisers. Nested arrays and objects are JSON
  in one cell, and `actor_response_json` preserves each complete result object.
- Image files are not downloaded; the Actor's URLs and descriptions are saved for private review. Keep these CSVs private and do
  not republish copyrighted material without permission.
- School ratings and valuations are other companies' data: for reading, not for the site. School names are not confirmed as assigned.
- Test: `python -m unittest test_get_us_listings_all_apify` (no network).

The price-research CSV includes `photo_urls` and `description_text`, but does not download the image files. Keep the CSV private
and do not publish those fields without permission.

## Agent reference sheets (`make_agent_sheets.py`, 2026-11-29)
`python make_agent_sheets.py` turns one run's agents and facts files into one HTML page per agent in
`leads_output/agent_sheets/`: contact details, their listings (address, price, rooms, garage), "View listing" and map links, and lines
for their answer. Only listing and map links are made; no photos, photo links or descriptions are used. It holds agents' contact
details: keep it private and out of the repository. Test: `python -m unittest test_make_agent_sheets`.

## Caveats
- A limited number of results, newest first, is a rough sample of new listings, not a market statistic. Raise `--limit` for more.
- The repository is public. The scripts and their tests are not committed; decide before committing them. Never commit
  `leads_output/`: it holds agents' contact details.
- The test is `python -m unittest test_get_us_market_prices_apify` (no network).
