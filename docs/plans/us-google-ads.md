# Google Ads for the US, in selected cities

## Status: 2026-12-04, account, tag, conversion actions and server connected; 15-city campaign switched on 3 Dec (US Eastern); no impressions as of 5 Dec, no real sign-up conversion yet

"Like India": search campaigns advertising Bhavano to people in chosen cities (not ads shown on Bhavano).

## As found (2026-12-03, before the code below)
- India: Google Ads customer 4214066478 (rupees), `PRESENCE` targeting of 11 cities, GTM `GTM-N46D868W`, server-side conversion uploads.
- US site: no GTM on www.bhavano.com/us (`US_NEXT_PUBLIC_GTM_ID` unset).
- US data: 15 cities (all popular); the public listings API returned **no live listings**.
- Conversion action ids are constants of India's account (`apps/bff/src/ads/google-ads-conversion.provider.ts`).
- Enhanced conversions phone format is India-only (`toE164IN`, `apps/web/src/lib/gtm.ts`); a US number would be sent as `+91…`.

## Google's rules for US housing ads
Not allowed: targeting by age, gender, parental status, marital status or ZIP code. Allowed: city, radius, country.
Source (read 2026-12-03): https://support.google.com/adspolicy/answer/143465. Whether remarketing and Customer Match are allowed for
Housing was **not settled** from that page (check https://support.google.com/adspolicy/answer/16701755); plan without them.
Ad wording must also follow fair-housing law.

## Plan
1. **Owner decides:** 1 to 3 starting cities, a daily budget, and a new US-dollar account (an account's currency cannot be changed; the
   India account would bill and report in rupees).
2. **Owner:** create the US account (under the existing manager account if there is one), billing, advertiser verification.
3. **Tracking:** a separate US GTM container and GA4 stream (India's container would fire India's conversion tags on `/us`); set
   `US_NEXT_PUBLIC_GTM_ID`; US conversion actions.
4. **Code:** conversion ids and customer id per market; US phone format; US server credentials; tests.
5. **Privacy page:** the US page says we do not sell or share. Review before any ad tag goes live (remarketing counts as "sharing" under
   California law). Wording needs the owner's approval.
6. **Supply first:** campaigns aimed at owners and agents posting for free. Seeker campaigns only once a city has listings.
7. **Campaigns:** Search only, presence targeting, English, phrase and exact keywords, negatives, AI Max off; created **paused** by script.
   The owner switches them on.
8. **Measure** two weeks (cost per signup and per posted ad) before adding cities.

## Decided
- 2026-12-03, owner: start with **Austin, Dallas and Houston** (all three are already US cities on the site). Chosen from a suggestion
  with no data behind it; revisit after the two-week review.

## As built (step 4)
- `apps/bff/src/ads/ads-destination.ts`: India keeps its account and action ids in code. Another market reads `GOOGLE_ADS_CUSTOMER_ID` and
  `GOOGLE_ADS_{SIGNUP,POST_AD,CONTACT_UNLOCK,FEATURED_PURCHASE,CREDITS_PURCHASE,SUBSCRIPTION_PURCHASE}_ACTION_ID`; without the
  account or that action's id, nothing is sent. `docker-compose.us.yml` passes them and the OAuth settings.
- Phone numbers are formatted for the market, in server uploads (Google and Meta) and the website's data layer. India's website now
  drops a number that is not a valid Indian mobile instead of sending its last ten digits.
- The "ad posted" value estimate is India's (rupees); other markets send that conversion without a value.
- Not verified against Google: whether an account reached through a manager account needs a login account in the upload.

## Campaign shape (proposed)
One owner/agent campaign for the three cities, one ad group per city, so a single budget has enough clicks to learn from and each city's
ads can name it. Presence targeting of the three cities (not ZIP codes).

## Also noted
- www.bhavano.com/us answers `X-Robots-Tag: noindex, nofollow` (seen 2026-12-03): the US site is hidden from search results until
  `US_ROBOTS_TAG` is changed. Ads work regardless.

## 2026-12-04
- Owner: all **15 cities** at once (replaces Austin, Dallas and Houston), owner campaigns only, US$20 a day, no "free" or
  "no brokerage" wording.
- Account, tag settings, conversion action ids, campaign settings and what is left before switching on: `us-google-ads-copy.md`.
- Privacy wording: approved and live (`us-google-ads-privacy-wording.md`).
- Uploads go straight to the account (finfolia's login has direct access), so no manager login account is needed.
