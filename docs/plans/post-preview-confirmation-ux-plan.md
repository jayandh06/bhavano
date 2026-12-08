# Better Post an ad, Preview and confirmation pages (website and apps)

Status: proposal (2026-12-05). Built so far: location measurement and two small location fixes (section 7), the
photo counter and the suggested title (section 8), the Preview page (section 9), the confirmation page (section 10) and
the Details layout on laptops and phones (section 11). Not built: the app versions, which need a store release.

Builds on what is already live, and does not repeat it: the "N left / Next" chip and jump-to-first-problem
([post-details-step-experience.md](post-details-step-experience.md)), form v2 at 50% with location first and one photos
card ([post-ad-simpler-form.md](post-ad-simpler-form.md)), the exit question, "Let us post it for you" and "Finish your
ad" on the website ([recover-sellers-who-leave-without-posting.md](recover-sellers-who-leave-without-posting.md)), draft
autosave, and one money screen with ads saved at Preview ([consolidate-fee-and-featured-placement.md](consolidate-fee-and-featured-placement.md)).

## 1. Where people leave (admin Post-ad funnel, India, 5 Nov to 5 Dec)

| Step | Website | App |
| --- | --- | --- |
| Arrived at /post | 1,588 | 140 |
| Chose a category | 1,530 | 139 |
| Reached Details | 1,176 | 92 |
| Reached Preview | 578 (49% of Details) | 48 (52%) |
| Posted | 446 (77% of Preview) | 39 (81%) |

- **Details is the big leak:** half of those who start it never preview. About 350 also disappear between category and
  Details on the website, which no field event explains yet.
- **Where Details is abandoned (website):** location 197 sessions (median 50 s on it), nothing touched at all 155
  (median 10 s), description 27, price 20, title 14. App: 30 left without touching anything.
- **What blocked Preview taps:** photos (3 needed; the top blocker in every category on both platforms), then title,
  location, description and "owner or agent".
- **Preview to posted:** about 1 in 4 leave at Preview. This was measured before the ₹50 fee and the one money screen,
  so re-read it after two weeks of the new flow.

## 2. Post an ad (the Details step)

**A. Location (the largest single exit)**
1. Search first by society or locality name, with the city already set from the visitor's location; the map pin
   follows the chosen suggestion instead of asking for a manual drop.
2. "Is this the right spot?" with the address in words, plus a warning when the pin is far from the chosen city (both
   designed in the simpler-form plan, never built).
3. An "I'm not at the property" path that never asks for device location.
4. Look at 10 to 20 location-exit sessions in Page visits before building, to see whether people fail to find the
   place, distrust the map, or simply don't know the exact spot. **Done 2026-12-05, see section 7:** the sessions could
   not answer it, because the measurement was too coarse, so that was fixed first.

**B. Photos (the most common blocker)**
1. Say "3 photos needed" on the card before any tap, with a counter (1 of 3). **Built, section 8.**
2. Multi-select from the gallery, upload in the background while the seller fills the rest, and show per-photo
   progress and retry.
3. Option to decide: allow posting with fewer photos (for example rentals) and send a reminder to add them. Higher
   completion, weaker ads.

**C. Title and description**
1. Pre-fill a title from the answers ("2 BHK apartment for rent in Whitefield"); the seller only edits it. **Built,
   section 8.**
2. Make "Write it for me" the main action for the description, using the existing AI copy assist, with a short
   template as a fallback.

**D. People who leave without touching anything (155 on the website)**
- Many look like seekers who pressed "Post ad". At the top, a one-line switch: "Looking for a place instead? Post
  your requirement".

**E. Between category and Details (about 350 lost on the website)**
- Add a step event for the sign-in prompt and the category picker first, then fix what it shows. Don't guess.

**F. Desktop and mobile layout**
- **Desktop:** two columns, the form on the left and a live preview card with the checklist on the right (sticky).
  **Already there from 1280 px; now from 1024 px, section 11.**
- **Mobile:** a sticky bottom bar (Back, "2 left", Preview) instead of a button at the end of a long scroll; numeric
  keyboards for every number; tap targets at least 44 px. **Built, section 11.**
- **Apps:** bring the exit question, "Let us post it for you" and "Finish your ad" to the apps (website only today).
  **Not built:** app work, for the next store release.

## 3. Preview

1. **Edit in place:** an Edit link on each part (photos, price, details, description) that jumps to that field and
   comes back to Preview, instead of the Back button. **Built, section 9.**
2. **A clear total:** platform fee, Featured if chosen, and the total in one box. One button that names the total
   ("Pay ₹449 and publish"). **Built, section 9** (the button already named the total).
3. **Say what happens next:** "Live in a few minutes after a quick check. Enquiries come to your phone and email."
   **Built for paid ads, section 9**, with different words: there is no check before a paid ad goes live.
4. **Trust near the button:** secure payment through UPI, cards and netbanking, a refund policy link, and help
   ("Questions? Chat with us"). **Built, section 9.**
5. **Layout:** desktop puts the ad on the left and the money box on the right (sticky). Mobile pins the total and the
   Pay button to the bottom. **Built, section 9.**
6. **Unpaid ads:** they are saved and reminded after 3 hours by email and push. Add a WhatsApp reminder; that needs a
   new approved template, because the current one says the payment failed. **Built (PR 189) for sellers with no push and
   no email,** with a status-only template, `preview_saved_reminder_v1`; it sends once the template's env vars are set.
7. **A failed or cancelled payment:** stay on Preview, say what happened in one line, and offer another method.
   Already so: the error shows on Preview with "Retry payment" (the payment sheet offers every method) and "Pay the
   platform fee only" or "Post without Featured".

## 4. Confirmation

1. Lead with the ad itself, including a link to the live ad page and its full address, then share it on WhatsApp
   (the share card is already there). **Built, section 10.**
2. **"Get enquiries instantly":** in the apps, ask for notification permission here, when the reason is obvious; on
   the website, offer WhatsApp or email alerts. **Website: already covered** by the required alert-channel question on
   Preview and the app card here. The app part waits for a store release.
3. **Featured:** offer it inline on the confirmation, with the price and a one-line comparison, instead of a link to a
   second page. Compare Featured sales for two weeks against the old offer screen (it converted about 4% of posted
   ads). **Built, section 10** (decision 2 taken as recommended, with the user's go-ahead to build section 4).
4. Next actions: Post another ad (keeps city and contact details), Edit, My listings, and get the app (website only).
   **Built, section 10.**

## 5. Order of work and how to measure

| Step | Work | Platforms | Size | Measure |
| --- | --- | --- | --- | --- |
| 0 | Events for sign-in and category; review location-exit sessions | Website, app | Small | Explains the category drop |
| 1 | Location search first and "right spot" check | Website (v2), then app | Medium | Location exits, Details to Preview |
| 2 | Photo counter, background upload; title pre-fill, "Write it for me" first | Both | Medium | Photo and title blockers |
| 3 | Preview: edit in place, total box, what happens next, trust, sticky bar | Both | Medium | Preview to posted |
| 4 | Confirmation: inline Featured, notification ask, next actions | Both | Small | Featured share, push opt-in |
| 5 | Desktop two columns, mobile sticky bar, app parity of exit prompts | Both | Medium | Details to Preview by device |

- Ship website changes behind the existing form-version percentage (Admin > Settings > Post ad form) and compare v1 and
  v2 with the India filter. About 1,200 sessions reach Details a month, so allow two to three weeks per comparison.
- App changes need a store release, so batch them after the website has shown which ones help.
- Server validation stays the same; this is presentation, order and guidance.

## 6. Decisions for the owner

1. Allow posting with fewer than 3 photos for some categories, with a reminder, or keep 3?
2. Featured on the confirmation: inline (recommended) or keep the separate page? **Inline, built 2026-12-05.**
3. Ask Meta to approve a new WhatsApp reminder template for unpaid ads?
4. Start with location (biggest exit) or photos and title (most blocked taps)? Recommended: location.

## 7. Location, first step (built 2026-12-05)

Deployed to India 2026-12-05 (PR 185, release 20261205123811_3b1c31b7: bff, web, admin). Read the pin data from
about 19 December.

**What the location-exit sessions showed** (69 sessions, India, 20 Nov to 5 Dec, last field "location", never reached
Preview): about 81% on a phone browser; median 39 s on Details (a quarter under 22 s); 59 had location as their first
touch; almost none came back to Preview later; nobody answered the exit question. On a phone at /post?form=v2 the
search suggestions worked, but two things misled:

- **"Last touched" was recorded on keyboard focus only.** Taps on the map, chips, toggles and buttons never moved it
  (Safari does not focus a tapped button), so anyone who typed in the location search and then did anything else still
  counted as a "location" exit. The 197 location exits in section 1 are an upper bound.
- **A pin was drawn at the city centre before any was placed** (Ahmedabad when no city was detected), which looks like
  a location already set, while the chip still said "11 left".

**Built (website, form v1 and v2; no server or app change):**

| Change | Where |
| --- | --- |
| Taps count as touching a field (`pointerdown` as well as focus) | `PostAdWizard.tsx` |
| New `pin_set` event: how the pin was placed (`search`, `tap`, `drag`, `gps`) and when; once per way per visit | `postFieldEvents.ts`, `LocationMapPicker.tsx` |
| `details_exit` carries `left` (problems still left) | `PostAdWizard.tsx` |
| Admin Post-ad funnel: "Set the map pin" with the ways; the exits table adds "Had set the pin" and "Median left"; Page visits reads both events | `postFunnel.ts`, `post-funnel/page.tsx`, `pageTrail.ts` |
| No marker until the seller places one on the posting form, with "No pin yet. Search for the address above, or tap the map…" | `LocationMapPicker.tsx` (`hidePinUntilPlaced`) |
| On phones, the search box scrolls to the top when focused, so the keyboard does not hide the suggestions | `LocationMapPicker.tsx` |

Editing a listing and the profile keep their current map (both new props are opt-in).

**Next:** after one to two weeks of data, read "Had set the pin" for location exits. Mostly without a pin means the
map is the problem: build A1 to A3 (search first with the city set, "right spot" check). Mostly with a pin means sellers
get past location and leave at the long form after it: work on photos, title and layout (B, C, F) instead. Compare
"Median left" for the same purpose.

## 8. Photos and title, first step (built 2026-12-05)

Website only (form v1 and v2). No server change; the title rules and the 3-photo minimum are unchanged.

**Photos (B1, part of B2):**
- The label reads "Photos (at least 3, up to 6)" and the pill counts "0 of 3 added", "1 of 3 added", then "N added".
- The photos still needed show as empty "Photo 2", "Photo 3" slots after the thumbnails; each opens the picker
  (several at a time), so the target is visible before the first tap and on a phone each slot is a large tap target.
- The upload box says "Add 3 or more photos" and "Pick several at once from your gallery" until the first is added.
- Picking several shows "Preparing photo 2 of 5…" instead of one long "Preparing photos…".
- Gallery multi-select was already on.

**Not built from B2:** upload in the background while the seller fills the rest. Uploads need a signed-in seller and
happen at Preview, three at a time, alongside the phone check; a photo's stored number follows its place in the list, so
reordering after an early upload would upload it again. Revisit if Preview shows a slow-upload drop-off. Decision 1
(fewer than 3 photos) is still open.

**Title (C1):** `suggestListingTitle` (`packages/types/src/listingTitleSuggestion.ts`) writes the title from the answers
and fills the box until the seller types their own, with "Written from your answers. Change it if you like." under it:
- Homes: furnishing, bedrooms, type, deal, place: "Semi-Furnished 2 BHK Apartment for Rent in Whitefield, Bengaluru"
  ("Bed" instead of "BHK" in the US).
- PG: "PG for Women in Whitefield, Bengaluru". Others: "Commercial Space for Lease in …", "Plot for Sale in …"
  ("Land" in the US). Plot size is left out because the area field can hold other units.
- It follows the answers as they change. Once the seller types, even to clear the box, the title is theirs. A draft
  stores only the seller's own title, so a restored draft gets a fresh suggestion. The AI helper no longer asks before
  replacing a suggested title.
- None for a requirement ("buy"), interiors, or when it would be under 20 characters. It drops the city, then the
  place, rather than go over 150.

**Measure:** the title and photos rows of "What blocked Preview taps" in the admin Post-ad funnel, and Details to
Preview, from two weeks after deploy. The app keeps its current photo and title fields until a store release.

## 9. Preview page (built 2026-12-05)

Website only (form v1 and v2). No server change.

- **Change links** under "Does your ad look right?": Photos, Location, Price, Details, Title, Description. Each goes back
  to Details and scrolls to that part; the Preview button there returns (`PreviewEditLinks`).
- **The money box** beside the Pay button, when something is due: the platform fee and "Featured, N days" with a
  total, or one line when only one applies, plus "Your ad goes live as soon as the payment goes through. You can edit
  it, or mark it rented or sold, any time from My listings." Free ads get no box: an admin setting can hold a free ad
  back for a while, so no promise of timing is made there (`PreviewPayBox`).
- **Trust line** under the button when paying: "Secure payment by UPI, card or netbanking" (India; "Secure card
  payment" in the US), the refund policy and "Questions? Contact us", both in a new tab so Preview stays
  (`PreviewPayTrust`).
- **Layout:** on phones the Back and Pay row is fixed to the bottom of the screen (with room left under the page); on
  wide screens the Featured picker column stays in view while the ads scroll.

**Measure:** Preview to posted in the admin Post-ad funnel, two weeks after deploy, against 77% (web, 5 Nov to 5 Dec,
before the fee and the one money screen) and the figure for the two weeks before this deploy.

Since 2026-12-05 Featured 15 days also starts selected on Preview (owner's decision; see
[consolidate-fee-and-featured-placement.md](consolidate-fee-and-featured-placement.md)), so the money box shows the
fee and Featured from the start.

## 10. Confirmation page (built 2026-12-05)

Website only. No server change.

- **The ad first:** under "Your ad is live!" (or "Your ad is posted!" when a free ad is held back), the ad's card, its
  place ("Whitefield, Bengaluru"), and **View my ad** and **Edit** buttons.
- **Featured on this page:** the separate "Show your ad to more …" screen behind "Make it Featured →" is gone. The same
  offer now sits on the confirmation: the question, "Optional: your ad stays up either way", the benefits list, and the
  same duration picker and checkout (`BoostBundlePicker`, source `post_success`, events under `screen=offer`), above
  the share and app cards. Paying turns it into the existing "Your ad is now Featured" box.
- **Next actions** at the bottom: Post another ad (a fresh form with `?city=<slug>`; the seller stays signed in, so
  their contact details carry over), My listings, Feedback on posting. Add photos and Add a video stay.
- New Page-visits events: `edit_ad`, `post_another`, `my_listings` (labels in the admin `pageTrail.ts`).
  `make_featured` and `skipped` are no longer sent.

**Not covered by an automated browser test:** reaching this page needs photo uploads, which CI does not have
(`E2E_CAN_UPLOAD`); the posting spec checks it where uploads work.

**Measure:** Featured bought from `post_success` as a share of posted ads, for two weeks, against about 4% from the
old offer screen.

## 11. Details layout on laptops and phones (built 2026-12-05)

Website only (form v1 and v2). No server change.

- **Laptops:** the live preview card and the "N left before you can preview" checklist beside the form now start at
  1024 px wide (columns: form, then 300 px), not only at 1280 px (form up to 820 px, then 340 px). Below 1024 px the
  "See all" list under the sticky chip does the checklist's job, as before.
- **Phones:** Back and the Preview button are fixed to the bottom of the screen instead of sitting after the whole
  form. The bar hides while a text box has focus, since the keyboard is up then and the bar would cover the field.
  It also comes back when the keyboard closes with the box still focused (Android's back gesture or hide-keyboard key
  sends no blur): the visible viewport growing back to at least 85% of the window height counts as keyboard down.
  Added 2026-12-08 after a seller in Kolkata (Android) finished the whole form and never found Preview. Checked by
  simulating the viewport resize in a 375 px browser view, not on a real Android phone. Deployed
  2026-12-08 (web, sha-be2f4fda) to India and the US; the same simulated check passed on both live post pages. The
  exit question, also fixed to the bottom on phones, now sits above the bar. The "Add your email/phone to your profile"
  pill is no longer shown on `/post`: it sat on top of this bar and of the Preview page's Pay bar (live since section
  9) for anyone with an incomplete profile; the form asks for the phone itself when publishing needs it.
- **Number keypad:** every whole-number field (deposit, maintenance, area and the like) asks for the numeric keypad.
  Price, counts and decimals already did.
- **Tap targets:** on phones, the "N left" chip, "See all", the option buttons and chips, and the rows of multi-select
  lists are at least 44 px tall; the yes/no switches keep their look with a 44 px invisible tap area.

**Measure:** Details to Preview by device (admin Post-ad funnel, website), two weeks after deploy.
