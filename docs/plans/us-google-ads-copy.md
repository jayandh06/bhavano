# US Google Ads: draft owner campaign keywords and ad text (all 15 cities)

## Status: LIVE. Switched on 3 Dec 2026, 11:19 pm US Eastern (4 Dec India time); no impressions as of the check on 5 Dec

Companion to `us-google-ads.md` (the plan). Audience: owners posting a property.
Search volumes and click costs have **not** been checked.

2026-12-04, owner: owner (post-an-ad) campaigns only for now, no seeker campaigns; launch all 15 US cities at once. This replaces the
plan's three starting cities.

## 2026-12-09: Analytics added to the US site (replaces the tag setup described below)
- New GA4 property **Bhavano US** (568481689, Eastern time, USD, Google signals off), web stream G-052TJWFT0E. Separate from India's
  property, so India's numbers stay clean and the signals setting stays off for US visitors.
- New Tag Manager container **GTM-P7XD3BP2** (under the same Tag Manager account as India's), version 2: the Analytics tag, the Ads tag
  AW-18612422687, a conversion linker, and one tag forwarding the site's events (not `gtm.*`/`gtag.*`) with step, entry, form and similar
  parameters. No email or phone is forwarded. GTM-KX9BNXVJ (the bare Ads tag) is no longer loaded.
- Repo variable `US_NEXT_PUBLIC_GTM_ID=GTM-P7XD3BP2`; US web deployed as `sha-f4110000`. Checked on a phone-sized browser: `page_view`,
  `post_page_view` and `post_step_view` (category, details) reach G-052TJWFT0E, with no page errors.
- Not checked: that the Ads account still shows the tag as working, and reports in the new property (they lag by up to 48 hours).

## 2026-12-10: ads to land on the US home page, as India's do (owner)
- India's owner ads all land on `https://www.bhavano.com`, where a visitor from an ad sees the "For property owners" card with a post button.
  The US home had that card switched off, so it now shows there with US wording and the US account's ad group ids (Sell and Rent Out
  groups; anything else gets a generic card). A `?city=` on the landing address is passed on to the post form.
- **Order matters:** deploy US web first, then repoint the ad and sitelink addresses from `/us/post` to `/us` (city groups keep `?city=`).
  **Done 2026-12-10:** web deployed (`sha-e1934130`) and checked live; all 32 enabled ads and the "Post A Rental" sitelink now point to
  `/us` (city groups keep `?city=`). Ads went back into Google's review.
- Still different from India: US bids for clicks (India bids to a target cost per post, which needs posts to learn from). The CPC cap was
  set back from $4 to $2 in the Ads web UI on 2026-12-09.

## 2026-12-10: GA4 custom dimensions in "Bhavano US"
Event-scoped, added in the GA4 web UI (the saved API token can only read): `step`, `reason`, `action`, `trigger`, `entry`, `intent`.
GA4 reports them only from this date on. For "where did they stop": `post_step_view` by `step`. For "why": `post_exit_question`
with `action=answered`, by `reason`. The GTM tag keeps earlier values on later events, so always filter by event name.

## The US account (created 2026-12-04)
- Google Ads 936-837-8142 "Bhavano", owner's login, with finfolia's invited as Admin, US dollars, Eastern time. Tag id AW-18612422687; Sign-up label
  KKflCLna48QdEJ-QjKtF. GTM-KX9BNXVJ is live on the US website. It is the account's Google tag (AW-18612422687) itself, not a
  container listed under Tag Manager's home page, so no tags need adding. Its settings open from Google Ads > Tools > Data manager.
  Automatic detection of email, phone, name and address was on by default; switched off and published as version 2 on 2026-12-04
  (owner). Keep it off: the privacy wording does not cover it.
- Conversion actions (import from clicks, one per click, no value, primary), created 2026-12-04 after the owner approved accepting
  Google's customer data declaration: **New registration** 7928985790 (Sign-up), **Post ad success** 7928985793 (Submit lead form).
  Server env for PR 149: GOOGLE_ADS_CUSTOMER_ID=9368378142, GOOGLE_ADS_SIGNUP_ACTION_ID=7928985790,
  GOOGLE_ADS_POST_AD_ACTION_ID=7928985793.
- Submit lead form is not an account-default goal: the campaign must include it as a goal. The wizard's web-page "Sign-up" action
  is still there, primary, with no event snippet on the site; make it secondary before bidding on conversions.
- The sign-up wizard made "Campaign #1" (Performance Max, US$20 a day); paused 2026-12-04. Do not enable it.
- Sign-up credit: US$500 for spending US$500 by 2 February 2027.

## Campaign settings
- One Search campaign, "US-Owners-Post", with one shared daily budget of **US$20** (owner, 2026-12-04). Created paused, since switched on.
- Maximum cost per click **US$1.00** (owner, 2026-12-05; was US$0.50, and before that a US$2.50 placeholder). No bid data was available (the API login has
  explorer access only): if spend stays far below the budget, this cap is the first thing to check. Final URL suffix as India's (click ids).
- Locations: the 15 cities below, **presence** only. No age, gender, parental, marital or ZIP targeting (US housing ad rules).
- Search network only: no search partners, no Display. AI Max off. Language: English.
- Bidding: **Maximise clicks** since 4 Dec 7:48 pm Eastern, with the click cap above (US$0.50 until 5 Dec). Before that, from switch-on, it was
  Target CPA US$1 with the same cap (portfolio strategy "US-Owners-Post tCPA"), with no conversion history. It got no impressions in its first day, losing about 90% or more of auctions on ad rank.
- 30 ad groups: each city by intent (Rent Out, Sell), so the ad matches the search. All share the campaign budget.
- One shared budget across 15 metros is thinly spread: expect few clicks per city, and Google may favour the largest ones. Judge by
  campaign totals first, and check spend by city weekly.
- Suggested order: switch on the Rent Out groups first. "Sell my house" searches are contested by cash-buying companies.

## Ad groups and landing pages

| Ad group | Final URL | Display path |
|---|---|---|
| Atlanta Rent Out, Atlanta Sell | https://www.bhavano.com/us/post?city=atlanta-ga | /Post-Ad/Atlanta |
| Austin Rent Out, Austin Sell | https://www.bhavano.com/us/post?city=austin-tx | /Post-Ad/Austin |
| Boston Rent Out, Boston Sell | https://www.bhavano.com/us/post?city=boston-ma | /Post-Ad/Boston |
| Charlotte Rent Out, Charlotte Sell | https://www.bhavano.com/us/post?city=charlotte-nc | /Post-Ad/Charlotte |
| Chicago Rent Out, Chicago Sell | https://www.bhavano.com/us/post?city=chicago-il | /Post-Ad/Chicago |
| Dallas Rent Out, Dallas Sell | https://www.bhavano.com/us/post?city=dallas-tx | /Post-Ad/Dallas |
| Denver Rent Out, Denver Sell | https://www.bhavano.com/us/post?city=denver-co | /Post-Ad/Denver |
| Houston Rent Out, Houston Sell | https://www.bhavano.com/us/post?city=houston-tx | /Post-Ad/Houston |
| Los Angeles Rent Out, Los Angeles Sell | https://www.bhavano.com/us/post?city=los-angeles-ca | /Post-Ad/Los-Angeles |
| Miami Rent Out, Miami Sell | https://www.bhavano.com/us/post?city=miami-fl | /Post-Ad/Miami |
| New York Rent Out, New York Sell | https://www.bhavano.com/us/post?city=new-york-ny | /Post-Ad/New-York |
| Phoenix Rent Out, Phoenix Sell | https://www.bhavano.com/us/post?city=phoenix-az | /Post-Ad/Phoenix |
| San Francisco Rent Out, San Francisco Sell | https://www.bhavano.com/us/post?city=san-francisco-ca | /Post-Ad/San-Francisco |
| Seattle Rent Out, Seattle Sell | https://www.bhavano.com/us/post?city=seattle-wa | /Post-Ad/Seattle |
| Washington DC Rent Out, Washington DC Sell | https://www.bhavano.com/us/post?city=washington-dc | /Post-Ad/Washington-DC |

## Keywords: Rent Out groups
Same list in each city; `{city}` is the city's name ("washington dc" for Washington).

| Keyword | Match types |
|---|---|
| list my house for rent | phrase and exact |
| list my apartment for rent | phrase and exact |
| list my condo for rent | phrase and exact |
| list my property for rent | phrase and exact |
| post a rental listing | phrase and exact |
| rental listing sites | phrase and exact |
| where to list my rental | phrase and exact |
| rent out my house | phrase and exact |
| rent out a room in my house | phrase and exact |
| advertise my rental property | phrase and exact |
| list a room for rent | phrase and exact |
| rent out my house in {city} | phrase and exact |
| list my rental in {city} | phrase and exact |
| post rental listing {city} | phrase and exact |

## Keywords: Sell groups

| Keyword | Match types |
|---|---|
| list my house for sale by owner | phrase and exact |
| post house for sale by owner | phrase and exact |
| for sale by owner listing | phrase and exact |
| for sale by owner listing sites | phrase and exact |
| list my home for sale | phrase and exact |
| sell my house by owner | phrase and exact |
| advertise house for sale | phrase and exact |
| sell my house by owner {city} | phrase and exact |
| for sale by owner listing {city} | phrase and exact |

## Negative keywords (campaign level, phrase match)

- **People looking for a home:** apartments near me, homes for rent near me, houses for rent near me, rooms for rent near me, cheap apartments, apartment finder, homes for sale near me, foreclosure, rent to own
- **Cash buyers and investors:** we buy houses, cash offer, cash for house, sell house for cash, wholesale, investor
- **Services we do not offer:** mls, flat fee, property management, property manager, management company, appraisal, title company, mortgage, loan, refinance, lawyer, attorney
- **Jobs and study:** jobs, career, salary, license, course, exam, how to become
- **Paperwork and look-ups:** lease agreement, template, form, pdf, eviction, tax, property records
- **Other sites by name:** zillow, redfin, realtor.com, trulia, apartments.com, craigslist, facebook marketplace

Review the search terms report after the first days and add to this list. Do not add negatives that describe kinds of people or how they
pay rent (fair housing).

## Responsive search ad: Rent Out
`{City}` is the city's name. Every line is within Google's limits for all 15 cities.

Headlines:
- List Your {City} Rental
- Post Your Rental Today
- Rent Out In {City}
- Create A Rental Listing
- Renters Message You Directly
- Add Photos And Details
- Up To 5 Active Listings
- Your Ad Runs For 30 Days
- Houses, Condos And Rooms
- Sign In Only To Publish
- List A {City} Condo
- Bhavano Rental Listings

Descriptions:
- Post your {City} rental. Add photos and details; renters message you directly.
- List a house, apartment, condo, townhouse or room. Your ad stays live for 30 days.
- Fill in your listing first and sign in only when you publish.
- Keep up to 5 active listings at once. Edit or remove your ad at any time.

## Responsive search ad: Sell

Headlines:
- Sell Your {City} Home
- For Sale By Owner Listing
- Post Your Home Today
- List By Owner In {City}
- Buyers Message You Directly
- Add Photos And Price
- Up To 5 Active Listings
- Your Ad Runs For 30 Days
- Houses, Condos And Land
- Sign In Only To Publish
- List Your Property Yourself
- Bhavano Home Listings

Descriptions:
- List your {City} home for sale by owner. Buyers message you directly.
- Post a house, condo, townhouse or land. Add photos, price and details yourself.
- Fill in your listing first and sign in only when you publish.
- Estimate what you keep after payoff and closing costs with our sale proceeds calculator.

## Sitelinks

| Text | Line 1 | Line 2 | URL |
|---|---|---|---|
| Post A Rental | Add photos, price and details | Renters message you directly | https://www.bhavano.com/us/post |
| Plans And Pricing | Up to 5 active listings | Paid plans add more slots | https://www.bhavano.com/us/premium |
| Sale Proceeds Calculator | See what you keep after a sale | Payoff and closing costs | https://www.bhavano.com/us/tools/home-sale-proceeds-calculator |
| Help Centre | How posting an ad works | Editing and removing listings | https://www.bhavano.com/us/help |

## Callouts
- Add Photos
- Direct Messages
- 30 Day Listings
- Edit Any Time

## Wording rules
- 2026-12-04, owner: no "free", "no brokerage" or "no commission" wording in US keywords or ad text. (Searches containing "free" can
  still match the phrase keywords; no "free" negative is set.)

## What the claims rest on (checked 2026-12-04 on the live US site)
- 5 active listings at once without paying; an ad runs about 30 days (`/us/premium`, `/us/help`).
- The posting form opens without signing in; sign-in is asked at publish.
- Not claimed on purpose: verified listings (they are not checked), audience size, speed of renting or selling.

## First check (5 Dec 2026, early hours US Eastern, read in Google Ads)
- 3-5 Dec: 0 impressions, 0 clicks, US$0 spend, 0 conversions. Reporting lags, and the current bidding was only hours old.
- Campaign "Eligible (Learning)"; the ads and general keywords seen showed Eligible. Several city keywords seen (Austin Sell,
  e.g. "sell my house by owner austin") show "Low search volume". Not every ad group or keyword was checked.
- "Campaign #1" still paused.
- Next: check again on the evening of 6 Dec India time. Cap raised to US$1.00 on 5 Dec (owner), saved in Google Ads.
  If impressions are still at or near zero, look at the cap again; any further raise is the owner's decision.

## Before switching on (list as it stood; the campaign is now on)
- Server: PR 149 merged and deployed to the US 2026-12-04 with the account and action ids. The three Google OAuth settings were copied
  to the US server (owner, 2026-12-04); a validate-only upload to both actions from the server was accepted. A test listing published 2026-12-04 sent "Post ad success" and Google accepted it;
  "New registration" has not been sent by a real sign-up yet.
- Privacy wording's settings, 2026-12-04: the US website sets `restricted_data_processing` on and
  `allow_ad_personalization_signals` off before the tag loads (`apps/web/src/lib/adsPrivacy.ts`); the account has no audience lists.
  Keep it that way: no remarketing or Customer Match, and no Google signals if Analytics is added. Offline conversion imports run
  under restricted processing already (support.google.com/google-ads/answer/9614122).
- Advertiser verification, if Google asks for it.
- Watch for the first real "New registration".
