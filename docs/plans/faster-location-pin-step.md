# Faster location pin step when posting an ad

Status: **phase 1 live in India and the US since 2026-12-23 (section 8).** **Phase 2 is live in both
since 2026-12-23: every website seller there gets it (section 9).**
**Phase 3 is live in both since 2026-12-23 (section 10).**
**Phase 4 (the apps) is merged and its server part is live; the apps are not released (section 11).** Builds on
[post-preview-confirmation-ux-plan.md](post-preview-confirmation-ux-plan.md) (section 7, first location fixes),
[post-ad-guided-conversation.md](post-ad-guided-conversation.md) and
[mandatory-pin-and-owner-location-edit.md](mandatory-pin-and-owner-location-edit.md). The pin stays required.

## 1. What the data shows

India live database, guided posting on the website, 12 to 23 December 2026. Times are from `question_done` and `pin_set`
events and include any time the seller was idle.

| Question | Sellers | Median | Slowest quarter over | Total time spent (each capped at 10 min) |
| --- | --- | --- | --- | --- |
| Photos | 432 | 65 s | 145 s | 885 min |
| Title and description | 492 | 51 s | 95 s | 662 min |
| **Location** | 562 | **32 s** | **65 s** | **652 min** |
| Price | 599 | 13 s | 23 s | 241 min |

Location is one of the three slow questions, not the slowest. It takes about 19% of the time spent on the questions.

**The time goes on correcting the pin, not on finding the place.** "Corrected" means more than one way of placing the
pin was used (for example search, then drag). Several drags in a row count once, so the true share is higher.

| | Sellers | Median | After the first pin |
| --- | --- | --- | --- |
| Search, not corrected | 287 | 24 s | 6 s |
| Search first, then corrected | 97 | 74 s | 43 s |
| Current location, not corrected | 71 | 15 s | 6 s |
| Current location first, then corrected | 57 | 63 s | 50 s |
| Tapped the map first, then corrected | 31 | 93 s | 52 s |

- A third of sellers (185 of 560) correct the pin, and they account for **59% of all the time spent on this question**.
- **Current location is corrected 45% of the time**, search 25%. A likely reason is that the seller is not at the property.
- Slowest: plots (median 63 s, 50% corrected). Apartments are quickest (25 s, 20%).
- Android phones 38 s, desktop 30 s, iPhones 23 s.
- 33 sellers left for good with location as their last question, and **24 of them had already set a pin**.

## 2. Why it is slow (from the code)

Website, `apps/web/src/components/home/LocationMapPicker.tsx`, unless noted.

1. **On a phone, one finger does not move the map.** The picker set no `gestureHandling`, and Google's default on a page that
   scrolls is two fingers. Confirmed on an emulated Pixel 7 with the real map: the page scrolled and "use two fingers" appeared.
2. **The pin must be dragged under the finger**, on a 260 px map, so the finger hides the spot.
3. **Search ignores the seller's city.** It is limited to the country only (website and app), so "MG Road" can offer other cities.
4. **Pressing Enter without choosing a suggestion does nothing**, with no message.
5. **A failed address lookup blocks the seller.** The website does not catch the error, so the area stays on "Looking up…", and
   that state blocks the next step until the pin is moved again. The app does show an error.
6. **A slow answer can overwrite a newer one** when the pin is moved twice quickly. The app guards against this; the website does not.
7. **We never say how exact the pin must be.** Buyers see a point shifted by up to 150 m (`PUBLIC_PIN_JITTER_METERS`), so
   placing it on the exact gate gains little. The full form even says "Pin your exact location".
8. **If location permission was given before, the pin is dropped where the seller is now**, without asking.

## 3. Plan

### Phase 1: fix what gets in the way (website, small)

- One-finger map movement (`gestureHandling: "greedy"`), and `clickableIcons: false` so tapping a shop does not open its card.
- Prefer search results near the seller's city, without excluding others. Only when the city is really known: with none, the
  form falls back to the first city in the list, which must not steer the search.
- Enter picks the first suggestion, or says "Choose a place from the list".
- Catch a failed lookup: "Couldn't look up that spot" with **Try again**. Ignore answers to an older pin.
- New wording: **"Close is good enough. Buyers see the area, not your exact address."**
- With permission already given, centre the map on the seller but do not place the pin.

### Phase 2: move the map, not the pin (website, medium)

- **Pin fixed in the middle, map slides under it**, as in cab and food delivery apps. Nothing is under the finger, and one way
  of moving replaces tap and drag. Zoom buttons and arrow keys keep it usable without touch.
- **On phones, "Adjust" opens a full-screen map** with one button, "Set location here". The page does not scroll behind it.
- **After a search or current location, show the answer first:** the address in words, a small map, then
  **Yes, that's the spot** and **Adjust**. Most sellers never need the large map.
- Say what was found: "Whitefield, Bengaluru". If it is far from the city they chose, ask "Is the property in Hosur?"
- **Current location asks first:** "Are you at the property now?" No goes to search.
- The address is looked up when the map stops, after a short wait, to keep Google calls down.

### Phase 3: a shortcut for plots and houses (medium)

- **Paste a Google Maps link** in the search box. Owners of plots often have no address to search but may have been sent a
  location. The server opens short links, for Google Maps hosts only, and returns the point.
- Satellite view button for plots, where the street map is blank.

### Phase 4: the apps

City preference in search is a server change plus sending the city. The rest needs a store release. Do it after phase 2 proves itself.

## 4. Considered and left out

- **Making the pin optional, or area only:** the pin was made required because typed areas were misspelt or made up.
- **Reusing the seller's last location:** only 10 of 580 recent ads were at a spot the same owner had used before.
- **Reading location from photos:** photos come after this question, and many phones and apps remove it.
- **Guessing the location from the internet address:** too coarse, and removed earlier on purpose.

## 5. Measuring it

The admin Post-ad funnel gets, with phase 1: time after the first pin, number of placements, distance between first and
final pin (in bands, never coordinates), and failed lookups. Time to the first pin is the question's time less the time after it. The distance shows whether corrections fix a wrong place or only fine-tune.

| Measure (website, India, guided) | Now | Goal |
| --- | --- | --- |
| Median time on location | 32 s | 20 s |
| Slowest quarter over | 65 s | 40 s |
| Sellers who correct the pin | 33% | 20% |
| Left at location with a pin set | 24 in 11 days | under 10 |

Goals are targets, not forecasts. Guardrail: the share of ads whose location is edited within 7 days must not rise.
Release phase 1 to everyone. Test phase 2 on half of sellers for two weeks (about 50 a day reach this question).

## 6. Risks

- One-finger movement can catch a seller scrolling the page. Keep the small map short, with space beside it.
- Less exact pins could affect distance to nearby places and, in the US, the school district. Keep the exact wording in the US.
- Editing a listing and the profile use the same map: they get the phase 1 fixes, but keep their layout until phase 2 is settled.
- No SEO effect: `/post` is blocked in `robots.txt` and its address does not change.

## 7. Not checked

- Any real phone (only an emulated one), and why the 24 sellers with a pin left.
- The US and the apps: the figures above are for the India website only.

## 8. Phase 1 as built (2026-12-23)

Website and admin; no database or app change.

- **Map** (`LocationMapPicker.tsx`): everything in phase 1 above. A lookup with no answer in 12 seconds counts as failed. A pin left
  without an address (Back during a lookup, or a saved draft) is looked up again when the map opens.
- **No marker before one is placed, everywhere.** The `hidePinUntilPlaced` option is gone, so the profile and editing a listing
  without a pin no longer show one either. With location permission already given, those two no longer place it by themselves.
- **"Close is good enough" is India only.** The US keeps "Pin your exact location", because the pin decides the school district.
- **Events:** `pin_settled` (distance band, placements, time since the first pin) when the seller moves on, and `pin_lookup_failed`.
  Admin Post-ad funnel shows both; Page visits words them.
- **Checked:** unit tests; `apps/web/e2e/post-ad-location-pin.spec.ts` with a stand-in for Google; and the real Google map on an
  emulated Pixel 7: one-finger drag moves the map, Enter on "mg road" picks MG Road, and city and area fill in.
- **Deployed 2026-12-23**, web, bff and admin, `sha-da96eace` (PR 403), India about 09:25 IST, then the US. No migration. Checked on both live
  sites with an emulated Pixel 7: one-finger drag, Enter picking a nearby place ("mg road", "congress ave"), city and area filled in.
- **Not checked:** a real phone, the edit and profile pages in a browser, and the admin screens in a browser.
- **Next:** read the new numbers from about 2027-01-06, against section 5, before deciding on phase 2.

## 9. Phase 2 as built (2026-12-23)

Website, guided questions and redesigned form only. The original form, editing a listing, the profile and the apps keep the old map.

- **The step** (`LocationSpotPicker.tsx`): search or the current location places the pin, then a small map, the address in words, "Is this the
  right spot?" and **Adjust on the map**. Adjust opens a large map, the whole screen on a phone, that slides under a pin fixed in its middle,
  with one button, **Set location here**. A tap brings that spot under the pin. Below street zoom the button is "Zoom in to the street", so a
  whole town cannot be set by mistake.
- **"Use my current location" asks "Are you at the property now?" first.** No goes to the search box.
- **A pin in another city than the one being browsed is questioned** ("This is in Chennai, not Bengaluru. Is the property there?"). It uses the
  city the server files the pin under, so Hosur, inside Bengaluru's catchment, is not questioned.
- **Two differences from the plan.** There is no "Yes, that's the spot" button on the card: the guided flow's own Next button already says that,
  and the redesigned form needs no confirmation. The address is looked up on "Set location here", not each time the map stops: each lookup
  can save a new area on the server.
- **Share:** `PostFormSetting.mapMovePercent` (migration `20261223120000_post_form_map_move_percent`, default 0), on the admin's post form
  settings page. Its bucket is independent of the form version's (`locationMapVariant.ts`). Admins always get the new step; `?map=move` or
  `?map=pin` forces one.
- **Comparing:** step events carry `map=move` or `map=pin`; the Post-ad funnel has a Location step filter. A new `pin_set` method, `map`,
  counts spots set on the large map. Admin sessions carry neither.
- **Checked:** type checks and unit tests; `post-ad-location-pin.spec.ts` for both steps, desktop and phone; and the real Google map on an
  emulated Pixel 7: moving the map did no lookups and did not scroll the page, and the address changed on "Set location here".
- **Deployed 2026-12-23**, bff (with the migration), web and admin, `sha-ad9e4b7b` (PR 406), India then the US, share 0 on both. Checked on both live
  sites with an emulated Pixel 7: `?map=move` finds a place, moves the map and sets the new spot; without it the old map still shows.
- **Not checked:** a real phone, the current-location path with real GPS, the admin screens in a browser.
- **Set to 100% on 2026-12-23** (owner's decision), India about 10:15 IST and the US about 10:18, instead of the half-and-half test in section 5. With
  no sellers left on the old map there is nothing to compare side by side: read the results against section 1, knowing that phase 1 went live
  the same morning, so the two cannot be told apart. Setting the share back to 0 in the admin returns the old map within about a minute.

## 10. Phase 3 as built (2026-12-23)

Website, both countries, every category: a farmhouse or a house in a new layout has the same problem as a plot. No database change, no share setting.

- **Paste a Google Maps link** in the search box, with or without words around it, or coordinates ("12.971600, 77.594600"). It is used at once,
  without Enter. The line "Have a Google Maps link? Paste it in the search box." shows until a pin is set. The paste also works on the old map
  (editing a listing, the profile), without that line.
- **How the point is read** (`packages/types/src/mapsLink.ts`): the place's own point first; the middle of the sender's screen only when no place is
  named. Directions links are refused, since nothing says which of their points is the property. A link that only names a place is looked up by
  name (Google Find Place, one paid call).
- **Short links** (`maps.app.goo.gl`, `goo.gl/maps`) are opened by the server, `POST /locations/maps-link`. It requests Google Maps addresses only,
  follows redirects by hand and checks each one, so a pasted link cannot send the server to another site.
- **Satellite** button on the large map, with road and place names. The choice carries to the small map and to the next opening.
- **Measuring:** a `pin_set` method, `link`. The link and the coordinates are never recorded in the funnel.
- **Checked:** unit tests with the shapes of real shared links; browser tests, desktop and phone; on an emulated Pixel 7 with the real map, a real
  short link in a sentence set the pin in 2 to 3 seconds. Both kinds of short link and the name lookup were tried from the India server.
- **Also fixed, older than this phase:** on phones the bottom bar (Back, Preview) hides while typing and came back the moment a button was
  pressed, under the finger, so a tap on a button low on the screen, such as "Try again", could be lost. It now waits a quarter of a second.
- **Deployed 2026-12-23** to everyone, bff, web and admin, `sha-c2c4dbac` (PR 410), India about 12:02 IST, then the US. No migration. Checked on both live
  sites with an emulated Pixel 7: a real short link pasted with words around it set the pin in 2 to 3 seconds, and the satellite view opened.
- **Not checked:** pasting on a real phone.
- **Phases 1 to 3 went live the same day**, so the numbers from about 2027-01-06 show all three together. The `link` way of `pin_set` shows how
  many sellers paste one.

## 11. Phase 4 as built (2026-12-23)

The apps, Android and iPhone, both countries, both forms (guided questions and full). Built the same day as phases 1 to 3 at the owner's
request, not after phase 2 had proved itself. No database change, no share setting.

- **Same step as the website** (`apps/mobile/src/components/home/LocationSpotPicker.tsx`): search, a pasted Google Maps link or coordinates, or the current
  location (asked first) places the pin; then a small map, the address and "Is this the right spot?". **Adjust on the map** is a full-screen map
  under a fixed pin, with Satellite. Another city is questioned; "Close is good enough" is India only.
- **Search** (`PlaceSearchBox.tsx`): the city being browsed comes first, the keyboard's Search button takes the first suggestion, and the box moves up when
  the keyboard opens so suggestions stay visible. In the full form one tap now picks a suggestion; the first used to only close the keyboard.
- **Failed lookups** offer Try again, after 12 seconds at most. A draft saved without an address is looked up when reopened.
- **Editing a listing** keeps its tap-or-drag map, with the new search box, links and Try again.
- **Server:** `GET /locations/place-autocomplete` takes an optional `lat` and `lng`. Older apps send none and get what they got before; the new app
  works with an older server, without the city preference.
- **Measuring:** the app now sends `pin_settled`, `pin_lookup_failed`, `pin_set` by `map` and `link`, and `map=move` on its steps, so the Post-ad
  funnel's Location step filter tells updated apps from older ones.
- **Checked:** type checks and unit tests; Android and iPhone bundles; and the step in a browser with a stand-in map and stand-in lookups (India, US, full
  form): search, Search key, short link, refused link, coordinates, moving the map, satellite, failed lookup, current location, reopened draft.
- **Not checked, because a browser cannot:** the real maps, moving them by finger, the keyboard, real current location, Android Back. **Try it on a real
  Android phone and an iPhone before releasing.**
- **Server deployed 2026-12-23**, bff only, `sha-39bbceb7` (PR 415), India about 12:51 IST, then the US. No migration. Checked on the live India server: "mg road" lists
  Pune's first when Pune's point is sent, and without a point the results are not steered.
- **Test builds started 2026-12-23** with the `preview` profile (live servers) from `52c34f53`, the merged code: Android run 51273055402, iPhone EAS build `3f79fd7f`.
- **Tried on phones 2026-12-23:** the owner tested both builds, Android and iPhone, and reported that they work.
- **Release:** version 1.8.0, a store release, since an over-the-air update skips store review. It also carries the other app changes merged since 1.7.0,
  such as viewing the app as a user. The owner raises the minimum version once both stores show 1.8.0.
