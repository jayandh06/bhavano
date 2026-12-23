# Why PG owners get few enquiries, and what to do (23 Dec 2026)

Status: analysis and proposal. Nothing built or changed. Source: read-only production queries (India), last 30 days unless stated.

## Findings

1. **Too few real seekers.** 45 live PG ads, 565 counted viewers (12.6 per ad). By session, 301 were India visitors with a working
   browser and 262 were from abroad; after removing people who also opened the posting pages, **264 sessions, about 6 per ad a month**.
2. **Paid seeker traffic goes to flats.** Metro-Seeker Intent has only generic rent groups per city, no PG group. Of its sessions, 397 opened
   an apartment ad, 335 a house ad, 23 a PG ad.
3. **Contact needs a login first** (`ListingDetailActions.tsx`: both View contact and Message). Share of sessions tied to an account, on PG ads:
   WhatsApp shares 0 of 68, Google organic 4 of 91, seeker ad 8 of 23. Over 60 days, 1.0% of PG viewers made contact, against 3.4% for flats
   to rent (viewer counts include foreign visits). The component sends no event when a logged-out visitor taps, so the loss at the login step is unmeasured.
4. **Few enquiries start with a seeker, and owners miss them.** 90 days: 16 PG conversations, 4 started by the seeker (1 answered), 9 by the
   owner, 3 empty. Owners opened the contact of 7 of 34 interested seekers. December to the 23rd: 10 number reveals across all PG ads.
5. **Thin supply.** The 45 ads are spread over 10 cities, mostly one per locality. 66 owner PG ads and 243 imported ones have expired
   (imports ended by 23 Nov 2026), so a PG seeker finds little to compare.
6. **Ad quality is not the main cause.** All 45 have 3+ photos and "Preferred for"; 1 has no price, 7 have a thin description.
7. **Featured does not fix it.** Featured PG ads get about twice the viewers a day (1.7 against 0.8), but 9 of 11 have had no number reveal.
   Small sample, and the Featured ads are newer.

## Size of the gap

Three enquiries per ad a month is about 135 for 45 ads. At roughly 5% of real visits making contact that needs about 2,700 visits; at 10%, about
1,350; today there are 264. Both contact rate and traffic have to rise. The 10% is a target, not a forecast.

## Proposal, in order

1. **"Ask for a callback" on PG ads without an account:** name, phone, move-in date, sharing type; one-time code to stop fake numbers. Owner gets it
   as an enquiry. PG only first, with events for tap, form shown and sent. The page stays server-rendered; no URL or metadata change.
2. **Send PG enquiries to the owner's WhatsApp free**, not only with Featured / Instant Alerts, with a reminder if unanswered.
3. **PG seeker ad groups** once 1 is live, starting with Delhi NCR (12 ads), landing on `/<city>/pg`. Small capped test; judge on cost per enquiry
   (all conversions). Seeker ads for homes cost about Rs 70 per number reveal (Nov to early Dec).
4. **Keep PG supply alive:** a "still have beds?" renewal message before expiry; decide whether to bring back the expired imports.
5. **Hold the paid operator plan** until the gate in [`pg-coworking-pilot-kit.md`](pg-coworking-pilot-kit.md) (20+ enquiries a month) is met.

Measure weekly: real India PG sessions, contacts per session, share answered within 24 hours, live PG ads.
