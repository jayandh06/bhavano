# Guided posting in the Android and iPhone apps

Status: **built 2026-12-12 (rows 1 to 6), set to 100% in both countries. Android 1.7.0 is live on Google Play (seen
2026-12-13); iPhone 1.7.0 is waiting for Apple's review.** Merged in PRs 308 (1.7.0 and
SDK 58) and 309. Server and admin are deployed in both countries (section 12). The Android minimum version is 1.7.0 (set
2026-12-13). Still to do: the iPhone release (row 7), then the iPhone minimum version. This is the "apps" half of phase 4 in
[post-ad-guided-conversation.md](post-ad-guided-conversation.md), which is live for everyone on the website (India and US, since
2026-12-12). Section 2 describes the app **before** this change; section 11 says what was built and where it differs.

## 1. Goal

When a seller taps **Post ad** in the app, they answer one question at a time and see their ad fill in, as on the website. The app's
current three-part form stays as "Use the full form instead" and as the fallback.

```
 ←  Add details
 4 of 10 done   ▓▓▓▓▓▓░░░░░░░░░   [ See your ad ]
 You are posting: Apartment, for rent   change

 How furnished is it?        Semi-furnished   Change
 How big is it?              950 sq ft        Change
 ┌──────────────────────────────────────────┐
 │ Question 5 of 10                         │
 │ Which floor is it on, and how many       │
 │ floors are there?                        │
 │   Floor [ 3 ]        Of [ 7 ]            │
 └──────────────────────────────────────────┘
 Use the full form instead · Saved at 3:42 pm
 ────────────────────────────────────────────
 [ Back ]                        [   Next   ]
```

## 2. Where things stand

| | Website | App |
|---|---|---|
| Questions, order, rules (`packages/types/src/postQuestions.ts`) | used | **can be used as is** (pure, shared) |
| Title and description from the answers (`listingTitleSuggestion`, `listingDescriptionSuggestion`) | used | shared, **not used yet** |
| Guided progress rules (`apps/web/src/lib/guidedPost.ts`) | used | web-only file, but pure: **move to `packages/types`** |
| AI writer takes the seller's own words (`sellerNote`) | used | server ready, app does not send it |
| Question screens | `GuidedPostFlow.tsx`, `GuidedFields.tsx` | **to build in React Native** |
| Change links on Preview | yes | **no**; needed, because they lead to one question |
| No map pin until one is placed, "Use my current location" | yes | **no**: the app draws a pin at the city centre that looks like a set location |
| Which form was shown (`form=` on funnel steps), `pin_set`, `left` on exit | yes | **not sent** |
| On/off percentage | `guidedPercent` (100 in both countries) | not read |

**App size:** 5 Nov to 5 Dec, India: 139 chose a category, 92 reached Details, 48 reached Preview, 39 posted. That is too few for a
split test: judge it before against after, and lean on the website's numbers.

**No server rule changes.** Validation, creation, payment, sign-in and uploads stay as they are.

## 3. Main choices

1. **Inside the existing wizard, not a new screen.** `GuidedPostFlow` replaces only the Details step in `PostAdWizard.tsx` and writes
   to the wizard's own state, as on the web. Drafts, uploads, sign-in, Preview, Razorpay / Apple payment and success are reused, and
   switching to the full form only changes the view. New code goes in new files; the 3,565-line wizard is not refactored further than
   pulling its blocks into render functions.
2. **The apps get their own percentage, `appGuidedPercent`, starting at 0.** The website's is already 100, so sharing it would switch
   every phone over the moment the release is installed. With its own, the release ships with it off, and it can be turned off without
   a store release.
3. **Store release, not over the air.** Master is on Expo SDK 58 while the published 1.6.1 was built on SDK 57, and both say version
   `1.6.1`. An `eas update` from master would therefore be accepted by installed 1.6.1 apps and could crash them. **Bump the version to
   1.7.0 first, and do not run `eas update` from master before that.** Later fixes to this screen can go over the air to 1.7.0.
4. **No new native module or permission.** The map, location, photo gallery and bottom sheet are already in the app. Photos stay
   gallery only: the app declares no camera permission, and adding one changes the store privacy answers.

## 4. Phone-specific design

- **Back:** the card's Back, the header arrow and Android's back button all go to the previous question, then to "What are you
  posting?". Today Android's back button is not handled by the wizard.
- **Bottom bar:** Back and Next (and Skip / "I'll add them later") pinned at the bottom as now, staying above the keyboard.
- **One tap moves on** for single-choice questions, after the same 220 ms; not when the answer opens a follow-up (Agent → brokerage).
- **See your ad:** a bottom sheet (`@gorhom/bottom-sheet`, already used) with `ListingPreviewCard` and the checklist; tap a row to change it.
- **Location:** search first, "Use my current location" beside it, no pin until one is placed, then "Yes, that's the spot". Keep the
  one-frame delay before the Android map mounts: it prevents a known crash, and the map will now mount and unmount as the seller moves
  between questions. This is the riskiest screen.
- **Photos:** the existing picker, counter "1 of 3", "I'll add them later". The count is checked again before Preview.
- **Title and description:** the website's card: the seller's words plus idea chips, then title, description and the AI writer. The app
  then also needs to tell a suggested title from the seller's own, so it never overwrites typed text.
- **Accessibility:** announce each new question, 44 pt targets, respect reduced motion and larger text.
- **US:** same engine (7 questions for an apartment for rent, dollars, no facing). School fields stay in the full form, as on the web.

## 5. Work

| # | Work | Main files | Size |
|---|---|---|---|
| 0 | **Before building:** get an SDK 58 development build running on a real Android phone and an iPhone (EAS finished an iPhone `testflight-us` build on SDK 58, `3cb08ce3`, on 2026-12-03; no phone test of it is recorded, and no Android build on SDK 58 was found), bump to 1.7.0, and confirm one real free and one paid publish through the website's guided form (still listed there as untested) | `apps/mobile/app.config.js`, [ios-xcode-27.md](ios-xcode-27.md) | 1 day, if the build works |
| 1 | **Shared:** move `guidedPost.ts` and the form-choice logic to `packages/types` (web imports change, behaviour does not). Add `appGuidedPercent` (additive migration, default 0), the settings endpoint and a third box in Admin → Settings → Post ad form | `packages/types`, `post-form.service.ts`, `PostFormSettingsForm.tsx` | 1.5 days |
| 2 | **Prepare the wizard:** location, photos, video, price, owner, title, description and AI blocks become render functions used by both forms; suggested title; `sellerNote`; guided progress, note and "own text" flags in the draft (optional fields, so old drafts still load) | `PostAdWizard.tsx`, `postAdDraft.ts` | 2 days |
| 3 | **Map picker:** no pin until placed, current location, report how the pin was set | `LocationMapPicker.tsx` | 1 day |
| 4 | **Guided screens:** question card, tappable fields, answers so far, optional questions with Skip, summary, ad sheet, back handling | new `GuidedPostFlow.tsx`, `GuidedFields.tsx` | 4 to 5 days |
| 5 | **Preview:** "Change: Photos · Location · Price · …" links that open one question and return | `PostAdWizard.tsx` | 0.5 day |
| 6 | **Tracking and choice of form:** `form=` on every step, question events, `pin_set`, `left`; `bhavano://post?form=guided` to force it for testing, recorded as `admin` so tests are not counted | `postFieldEvents` (shared), `post.tsx` | 1 day |
| 7 | **Test on phones, release 1.7.0** to both stores with the percentage at 0 | `mobile-build.yml`, EAS | 2 to 3 days plus store review |

About **13 to 15 working days**, plus review. Server and admin (row 1) deploy first, so the setting exists before any app asks for it.

**Choosing the form:** the percentage is read while the seller picks a category and fixed when Details opens, so nobody waits and the
form never changes midway. Each install keeps a random key so it always gets the same form. No answer from the server means the full form.

## 6. Tests

- **Unit** (`pnpm --filter @bhavano/mobile test`, `packages/types` logic through the existing web tests): form choice including 0, 100
  and no server answer; draft round trip and old drafts; next question, Skip and "later".
- **Type check** with `node --stack-size=8000`, as CI does.
- **By hand, Android release build and iPhone:** each category in India, two in the US; location by search, tap, drag and GPS, including
  permission refused; photos put off until last; app killed mid-question and reopened; Android back on every kind of card; keyboard over
  number boxes on a small phone; full form and back; change links; sign-in on the way to Preview; free publish, Razorpay, Apple payment.
- **SDK 58 regression list** in [ios-xcode-27.md](ios-xcode-27.md): this release is the first to carry that upgrade.

## 7. Rollout

1. Release 1.7.0 at 0%. Staff post real ads with the test link.
2. When both stores show 1.7.0, set `appGuidedPercent` to 100 in India, then the US. A partial step tells us little at about 90 Details
   sessions a month; the switch is for turning it off quickly.
3. Read Post-ad funnel, platform "Mobile app", country India, after four weeks: chose a category → posted (28% before) and → Preview
   (35%). With these volumes only a large change will be visible, so also read the table by question for where people stop.
4. Turn it off if crashes rise or posted ads clearly fall.

The minimum app version is not raised for this; that stays the owner's call.

## 8. Risks

- **SDK 58 has no recorded phone test.** If row 0 fails, this waits for that fix. It is the main risk to the date.
- **The website version has almost no data yet.** Rows 0 to 3 are useful whatever it shows. Look at about two weeks of website numbers
  (around 26 December) before finishing row 4 and before switching the apps on.
- **Wording and order drift** between website and app: both must come from the shared files, not be copied.
- **Two forms in one app** for a while. Once guided has held up, decide whether to drop the three-part form.

## 9. Not in this plan

The other website-only Preview pieces (total box, trust line, the "post for the platform fee only" message, which needs Apple prices on
iPhone), the exit question, "Let us post it for you" and "Finish your ad", the new confirmation page, taking photos with the camera, and
AI reading typed answers (not built on the website either). See [post-preview-confirmation-ux-plan.md](post-preview-confirmation-ux-plan.md).

## 10. Decisions

1. **Built as recommended:** the apps have their own percentage, `appGuidedPercent`, starting at 0. Not explicitly confirmed by the owner.
2. **Decided 2026-12-12:** Android and iPhone both go to 1.7.0 on SDK 58. Guided posting is meant for that release, switched off.
3. **Decided 2026-12-12:** start building now. Look at the website's numbers around 26 December before switching the apps on.

## 11. What was built (2026-12-12)

- **Shared:** `packages/types/src/guidedPost.ts` (moved from the website, which imports it from there), with `inGuidedShare` deciding the
  form on both sides. `categoryFields.defaultAttributesFor` starts a guided ad: the app's own version also fills in the first choice of
  multi-selects, which would count questions nobody answered.
- **Server and admin:** `PostFormSettings.appGuidedPercent` (migration `20261212180000_post_form_app_guided_percent`, default 0) and a third
  box on Admin → Settings → Post ad form. Deploy these before switching anything on; an app that gets no share shows the three-part form.
- **App:** `GuidedPostFlow.tsx`, `GuidedFields.tsx`, `lib/postForm.ts`. The last share heard is remembered, so a slow answer does not
  change the form a seller gets next time. The form is fixed when a category is picked or a draft opens on Details.
- **Labels in the funnel:** `guided`; `v1` for the app's own three-part form; `admin` when a `?form=guided` or `?form=full` link forced it.
  The category step carries no label until the form is fixed; the funnel takes a session's form from its Details step.
- **Choosing the same category again** after "change" keeps the answers. A different category starts again; switching between sale and
  rent asks for the price again.

**These reach every app seller in 1.7.0, whatever the percentage:** no pin on the map until one is placed, "Use my current location",
"Change" links on Preview, and Android's back button going back one step instead of leaving the form (ignored while an ad is uploading).
Titles and descriptions written from the answers appear only for sellers who got the guided questions.

**Checked:** type checks and unit tests of all four apps, Android and iPhone bundles, and the flow in a browser (India rent, the start of a
US sale, draft restored, photos put off, change links, switch to the full form) with writes blocked. **Not checked, because a browser
cannot:** the map, current location, the keyboard and the bottom bar, the photo picker, Android back, uploading, paying and publishing.

**Android on SDK 58:** the first finished build is run 48959959057 (development, 1.7.0, 12 December). Its first attempt, and a run on
3 December, failed as Gradle started, unable to download the `foojay-resolver-convention` plugin; running the same commit again passed.
If it happens again, run the job again before looking for a fault.

## 12. Deployed

**2026-12-12:** `bff` and `admin`, `sha-bc33a6f6`, India then the US, with the migration applied on both databases. Both settings endpoints
answer `appGuidedPercent: 0` with the website's shares unchanged; health, site and admin pages answer 200. The website was not redeployed:
its only change is where `guidedPost.ts` is imported from. Not checked: saving the new box on the signed-in admin page. No app release yet.

**2026-12-12, later:** the owner asked for 100% in India and the US, before the release and before the website's numbers of 26 December.
`appGuidedPercent` is 100 on both (set in the database, confirmed on both settings endpoints). Versions up to 1.6.1 do not read it, so it takes
effect with 1.7.0: whoever installs that gets the guided questions. To turn it off without a release, set the third box on
Admin → Settings → Post ad form to 0.

**Store builds of 1.7.0** (from `bc33a6f6`): iPhone build 34 uploaded to App Store Connect for TestFlight; Android version code 20 is
available to Play internal testers since 23:15 on 12 December. The public version is still 1.6.1 (19). `eas submit` cannot upload Android: no Google Play service account with release rights is saved in Expo.

**Public release, 2026-12-12 about 23:30:** after the owner reported that the phone tests passed, both stores were sent 1.7.0. iPhone build 34
is "Waiting for Review" and goes public to everyone by itself once Apple approves it. Android version code 20 was submitted for a full
(100%) production rollout and goes public once Google approves it (managed publishing is off). Until then the public version is 1.6.1.
Still to do after both are public: the owner raises the minimum version.

**Android public, seen 2026-12-13:** Google approved version code 20. The Play Store listing for `com.finfolia.bhavano` shows
version 1.7.0, updated 12 December 2026, so 1.7.0 is the public Android version. On 2026-12-13 the owner set the Android minimum
version to 1.7.0 in admin (Settings → App update), so older Android installs now get the "Update required" screen. The iPhone
minimum stays empty until Apple approves build 34 (it was still "Waiting for Review" at last note).

**Store deadlines seen on the way:** Apple wants new age rating answers (location sharing, dating) by 15 January 2027; Google Play wants the
Android code optimised (R8 obfuscation is at 1%, the threshold is 25%) by February 2027, or the app's visibility may suffer.
