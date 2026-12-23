# US "fix first" changes

Date: 2026-12-22. The five items under "Fix first" in [us-growth-plan-2027.md](us-growth-plan-2027.md). US only; India is unchanged.
Status: live in the US since 2026-12-22 (`sha-e1250013`: bff, web, admin; migration `20261222090000_add_guest_enquiries` applied). Deployed to India
2026-12-23 (`sha-43ec47df`: bff, web, admin; same migration), where only the first-screen taps and their admin table are new: no listing is hidden and the
inquiry endpoint answers 404. Live check: 1,157 active listings, 155 hidden, 1,002 in browse.

## What changed

1. **Listings nobody can contact are left out of browsing.** An unclaimed import with no phone or email on file no longer appears in browse,
   search, nearby, popular searches or the links between browse pages (`contactableListingFilters`). A rule in code, no rows changed: adding a
   contact or a claim brings the listing back. Its own address still opens, says why nobody can be reached, and links to the city page.
   The filter is written as "one of these is true". A NOT on the owner's phone is NULL in SQL for an owner without a phone, which is every US
   owner, and would hide their ads as well.
2. **Wording.** Imported listings are labeled "Agent's public ad" on cards and on their page (`fromPublicAd`). The US browse intro, meta
   description, home, help, Trust & Safety and blog text no longer say every ad is posted by owners and agents.
3. **Inquiries without an account** (`apps/bff/src/guest-enquiries`, `GuestEnquiryDialog`). Name, email, an optional message, and the move-in
   date on a rental. A 6-digit code goes to that email; the owner gets one email, with Reply going to the renter, only after the code is right.
   Not offered on unclaimed imports: those agents never agreed to hear from us. Limits: 5 codes an hour and 20 deliveries a day per address,
   one inquiry per listing per day, 5 tries per code. Rows are deleted after 180 days, or 7 if never confirmed. New table `GuestEnquiry`.
4. **Sign-in at Publish** (`postPreviewNeedsLogin: false`). Preview opens signed out and survives a reload. The guided questions start with
   address, price, rooms and photos.
5. **First-screen taps.** `/post/field?event=start_tap` and `start_exit`, shown in the admin page trail and as a table on Post funnel.
   Added 2026-12-23 (branch `feat/first-screen-tapped-nothing`, live in India and the US the same day, tag `sha-d3e6ca6b`): the page also splits everyone who saw the screen into tapped something,
   tapped nothing and stopped there, and went on with no tap recorded (`startSeen`). It counts from having seen the screen, so it includes phone users
   who switch app and never return, whom `start_exit` misses. Website only (the app sends no taps), since each site's release (`START_TAPS_SINCE`),
   leaving out the last 30 minutes. India on 23 Dec: 56 visits, 4 tapped, 2 tapped nothing, 50 went on with no tap. Those 50 are desktop visits with no
   operating system or city recorded, nearly all landing on `/post`: probably automated browsers, source not found. The funnel above still counts them.

## Limits and open points

- With no owner-posted US listing yet, item 3 is not visible on any live listing until the first owner posts.
- An inquiry is an email only. It is not in the owner's Messages, and the owner is told so.
- **sitemap.xml** leaves out the hidden listings (155), and the browse pages that only they filled, since 2026-12-23, at the owner's request. The listings'
  own pages still open and carry no `noindex`. They return to the sitemap by themselves once a contact is added.
  Live 2026-12-23 (`sha-241f361f`, US web only): 1,554 addresses to 1,355, being the 155 listings and 44 area or category pages. Those 44 had turned
  `noindex` when the listings were hidden on 22 December, because too few listings were left on them; this was not noticed at the time.
- The hiding falls mostly on rentals: 118 of 252 imported rentals (47%) against 37 of 905 for sale (4%), read 2026-12-23. The import had no agent phone or
  email for them.
- Fixed 2026-12-22: Preview no longer arrives with Featured ($20) selected in the US ([us-listing-fee-5-dollars.md](us-listing-fee-5-dollars.md)).
- The mobile app still asks for sign-in at Preview and for Message; it gets the new question order with its next build.
- Not tested: Google sign-in followed by the ad going live (needs real sign-in and photo storage), and real email delivery.

## SEO

Same routes, canonicals and server rendering. Browse counts and the meta description text change for US pages. A US browse page whose only listings
are hidden becomes an empty page, which is already `noindex`.
