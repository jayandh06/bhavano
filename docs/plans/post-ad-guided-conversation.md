# Guided posting: answer questions on the left, watch the ad fill in on the right

Status: phases 1, 2 and 2b built 2026-12-12 for the website (desktop and phone browser), deployed the same day
to India and the US (`sha-f6ecb8a5`, PR 298). The admin
percentage started at 0; where it is 0 the form opens only with `/post?form=guided` or the admins' version switch. Section 11 says what was built and
what is still unchecked. Phase 3 (AI reading typed answers) is not started; the apps are built but switched off and not released: [mobile-guided-posting.md](mobile-guided-posting.md).

**Switched on for everyone, on the owner's decision: India 2026-12-12 09:15 UTC, the US 09:23 UTC** (`guidedPercent` 0 to 100). `v2Percent` is
unchanged (India 100, US 50) and applies again if guided is set back to 0. This skips the 10% and 50% steps in section 8 and leaves no comparison group in either country,
so compare with the weeks before this time, not with a parallel group. At the switch, a real publish, the real AI writer and real phones had
not been tested. To undo: that country's admin, Settings, Post form, guided 0 (reaches visitors within about a minute).

Builds on [post-ad-simpler-form.md](post-ad-simpler-form.md) (form v1/v2 and the removed v3),
[post-preview-confirmation-ux-plan.md](post-preview-confirmation-ux-plan.md) (the current Preview and funnel numbers),
[whatsapp-conversational-posting.md](whatsapp-conversational-posting.md) (the same question engine, never built),
[ai-sentence-search.md](ai-sentence-search.md) (the pattern for using AI safely) and
[post-ad-draft-autosave.md](post-ad-draft-autosave.md).

## 1. The idea

`/post` becomes a conversation. We ask one thing at a time, the seller taps or types an answer, and their ad builds
itself beside the questions. When everything required is in, we offer the optional extras, then ask them to check the
preview and publish.

```
Post an ad                                      Draft saved · Use the full form instead
---------------------------------------------------------------------------------------
 What are you posting?                        |  YOUR AD                    7 of 10 done
              Apartment, for rent   [change]  |  +-------------------------------+
 How many bedrooms and bathrooms?             |  |  [ photos go here ]           |
              2 BHK, 2 baths        [change]  |  |  ₹25,000 / month              |
 What is the monthly rent?                    |  |  Semi-Furnished 2 BHK         |
              ₹25,000               [change]  |  |  Apartment for Rent in ...    |
                                              |  +-------------------------------+
 Which floor is it on?                        |  ✓ Type          Apartment, rent
   Floor [ 3 ]   of   [ 7 ]                   |  ✓ Rooms         2 BHK, 2 baths
                                [ Next ]      |  ✓ Rent          ₹25,000
                                              |  ● Floor         answering now
 [ Or just type: "3rd floor of 7, east" ]     |  ○ Location      needed
                                              |  ○ Photos        needed (3)
```

## 2. What we already know, and what it means for this

Website, India, 5 Nov to 5 Dec: 1,530 chose a category, 1,176 reached Details, **578 reached Preview (38% of those who
chose a category)**, 446 posted (29%). Details is the big leak, so this is the right page to work on.

Three facts shape the design:

1. **A step-by-step form was built before ("v3") and removed a day later (2026-11-15), on the owner's decision.** It was
   only ever shown to admins, so it was never measured with sellers. It was one growing page that revealed sections. This
   plan differs: one question at a time, easy questions first, answers shown as an ad, and typed answers. It can still
   fail, so it ships as a test beside v2, not as a replacement.
2. **The long attribute list is not the main blocker.** Sellers stop at location (most exits) and photos, title and
   description (most blocked taps). A conversation that only makes the attribute fields nicer will not move the
   numbers. Those four questions need the most design work (section 4).
3. **Most sellers are on phones** (81% of the location exits studied). There is no "right side" on a phone, so the phone
   layout is a first-class design here, not a shrunken desktop.

## 3. Main decision: rules ask the questions, AI only helps read the answers

| | Rules decide the next question (recommended) | An AI agent runs the conversation |
|---|---|---|
| Next question | Instant | 1 to 4 s wait every turn |
| Can it miss a required field or invent one? | No, same list the server checks | Yes, needs guarding |
| If the AI service is down | Works fully | Posting stops |
| Cost | Nothing per question | A call per turn, before sign-in |
| Feels live | Yes: question, reply, ad filling in | Yes |

Recommended: the conversation is driven by the rules we already have (`CATEGORY_FIELD_CONFIG` and `postDetailsIssues` in
`packages/types`). AI is an optional second pass that turns a typed sentence into answers. For example "2bhk semi
furnished 3rd floor of 7 east facing 25k" fills six questions at once, which then disappear from the queue. This is
the part that feels agentic, and it is built in phase 3, after the conversation itself is proven.

## 4. The conversation

**Order: easy taps first, effort last.** Apartment for rent in India, about 10 cards:

| # | Card | Fields covered | Control |
|---|---|---|---|
| 1 | What are you posting? | category, sell / rent / lease | tiles (skipped when an ad link already says) |
| 2 | Bedrooms and bathrooms? | `bedrooms`, `bathrooms` | number chips |
| 3 | How furnished is it? | `furnished` | 3 buttons |
| 4 | How big is it? | `carpetAreaSqft` | number, unit shown |
| 5 | Which floor, of how many? | `floor`, `totalFloors` | two boxes |
| 6 | Which way does it face? | `entranceFacing` | compass chips |
| 7 | What is the rent? | price, qualifier | number, with price in words |
| 8 | Are you the owner or a broker? | `fromBroker`, then brokerage only if broker | 2 buttons |
| 9 | Where is it? | pin, city, area | search first, then map, then "Is this the right spot?" |
| 10 | Add at least 3 photos | photos (video optional) | large camera / gallery target, "1 of 3" |
| 11 | Here is your title and description | title, description | drafted for them, "Looks good" / "Change" |

Other categories are shorter: required attributes are 8 for apartment / house / villa, 4 for commercial, 2 for PG and
plot, 1 for coworking, storage, furniture and interiors (India, current config). The US asks fewer.

**The four that matter most**
- **Location:** search box first, city already set, then the address in words with "Yes, that's it" / "Adjust". Warn
  when the pin is far from the city. Say the exact address is not needed, only the spot. (Designed twice before, never built.)
- **Photos:** "I'll add photos later" moves the card to the end instead of blocking. Photos stay required for Preview. Since 2026-12-24 the ad can also be saved without them ([save-ad-add-photos-later.md](save-ad-add-photos-later.md)).
- **Title:** already written from the answers (`suggestListingTitle`); the seller only confirms.
- **Description:** ask "Anything a visitor would love about the place?" and combine the reply with the answers. The AI
  writer needs sign-in today, so see decision 3.

**Optional questions.** After the last required answer: "Your ad is ready. Three quick extras get more enquiries" with
two equal buttons, **Preview my ad** and **Add extras** (changed later: the extras are asked first, see section 11). Extras are grouped into at most 4 or 5 cards using
`SECTION_FIELD_GROUPS` (deposit and availability; amenities as one tick list; parking; tenants; legal), each with Skip.
Never one question per optional field: an apartment for rent has 23 of them.

**Preview and confirmation.** The final card is "Check your ad". It opens the **existing Preview step unchanged**: change
links, platform fee and Featured box, alert channel, Pay / Publish. Sign-in stays where it is now, on the way to Preview (US since
2026-12-22: at Publish, and address, price, rooms and photos are asked first, [us-fix-first.md](us-fix-first.md)).
A change link comes back to that one question, then returns to Preview.

**Rules of the conversation**
- The next card is the first unanswered item; follow-ups come from `dependsOn` (broker → brokerage, furnished → items).
- Every past answer has "change". Changing one drops answers that no longer apply (`pruneHiddenAttributes`). Changing the
  category asks first, because it clears the details.
- A wrong answer shows the form's own message under the same card.
- "Use the full form instead" is always visible and keeps every answer. Coming back works too.
- Draft autosave and "Continue your ad" reopen at the question they left.

## 5. Layout

- **Desktop (1024 px and up):** conversation left, sticky right panel with the existing `ListingPreviewCard` and a
  checklist of answers. A new answer briefly highlights its row. Any row can be clicked to change it.
- **Phone:** the current question fills the screen with the answer control near the thumb; earlier answers scroll up as
  short lines. A bar on top shows "7 of 10" and a small ad thumbnail; tapping it opens the ad and checklist as a
  sheet. Keep the keyboard and bottom-bar handling fixed on 2026-12-08.
- **Tone:** short plain questions. No robot character, no fake typing delay, and no claim that a person is replying.
- **Accessibility:** focus moves to each new question, a screen reader hears it once, everything works by keyboard,
  44 px targets, and reduced-motion is respected.

## 6. How it is built

- **Question engine:** new `packages/types/src/postQuestions.ts`, pure and shared. `nextQuestion(state)` and
  `questionList(category, deal, answers, market)` return cards built from the field config, so a new required field is
  asked automatically. Wording and grouping live in one table, with a plain fallback for fields not listed.
- **An "answered" list is needed.** Bedrooms and bathrooms start at `"0"` and pass today's validation as they are, so "no
  issue" does not mean "answered". The engine tracks confirmed questions and the draft stores them (optional new field,
  old drafts still load). Separate check: today's form may let an ad through with 0 bedrooms; confirm and fix on its own.
- **UI:** `GuidedPostFlow.tsx` with `QuestionCard` and `AdSoFarPanel`, rendered **inside** `PostAdWizard` in place of the
  category and Details screens, using the wizard's existing state and setters. Uploads, drafts, sign-in, Preview, payment
  and success are not duplicated, and switching to the full form is only a change of view. Reuse `LocationMapPicker`, the
  photo and video blocks, and `CategoryFieldInput` (needs exporting). Loaded on demand, so v1 and v2 visitors do not
  download it.
- **Server:** listing validation and creation do not change.
- **Rollout setting:** add a guided percentage beside `v2Percent` in `PostFormSetting` (one additive migration), variant
  `guided`, and `/post?form=guided` for testing. Admins can pick it in the version switch, tracked as `admin`.
- **AI reading of typed answers (phase 3):** `POST /post-assist/interpret`, copied in shape from `search-interpret`: fixed
  JSON output, every value checked against the field config, per-IP throttle, daily cap, 4 s timeout, null on any
  failure. Phone numbers are masked before the text is sent, nothing is stored, and no user id goes with it. Filled
  values appear as "I understood: 2 BHK · 3rd floor · ₹25,000. Right?" and count only once confirmed. It never sets the pin.
- **SEO:** `/post` is disallowed in robots.txt and the page stays a Server Component shell, so no impact. The
  descriptions it produces do appear on indexed listing pages, which is why decision 3 matters.

## 7. Measuring it

- **Assignment:** the existing stable browser bucket, India filter on. Keep sending `/post/category`, `/post/details` and
  `/post/review` at the matching points so the funnel still compares.
- **Main measure: chose a category → posted** (29% today). Also chose a category → Preview (38%). Details → Preview is not
  a fair comparison, because the guided flow asks in a different order.
- **New events:** `question_done`, `question_skipped`, `question_back`, `switched_to_form`, with the field name and time
  only, never the answer. Admin gets a drop-off-by-question table.
- **Guardrails:** completeness at publish no more than 5 points lower, enquiries per ad, ads edited within a day.
- **Time needed:** at about 1,530 a month, a 50/50 split can detect 38% → 45% reaching Preview in about a month. Smaller
  gains take longer, and a third version would stretch it, so settle v1 against v2 first and drop the loser.
- **Stop rule:** if posted ads are clearly down after two weeks, set the percentage to 0 in admin. No deploy needed.

## 8. Phases

| Phase | Work | Size |
|---|---|---|
| 0 | Read v1 vs v2 and the pin data from 5 Dec; keep one form as the control | half a day (pin data from about 19 Dec) |
| 1 | Question engine and tests: for every category, deal and market, answering each question leaves no problems | 2 days |
| 2 | Guided screens on web, desktop and phone, admin-only through `?form=guided`; drafts, change links, browser tests | 6 to 8 days |
| 2b | Events, admin percentage and question table; 10%, then 50% | 2 days |
| 3 | Typed answers read by AI, only if phase 2 holds up | 3 to 4 days |
| 4 | Apps (store release), and the same engine for WhatsApp posting | separate plans |

Phase 2 is the first point to try it and say stop. Voice, Hindi and regional languages, and reading facts from photos are
out of scope until the test reads well.

**Checks before 10%:** every category on desktop and a 390 px phone; a real Android phone and iPhone; reload and Back
in mid-conversation; switching to the full form and back; sign-in on the way to Preview; free and paid publish; US
wording (no BHK, $, no facing question).

## 9. Risks

- **Slower for brokers and repeat posters.** They know the form. Keep "full form" visible, and consider defaulting
  sellers with an earlier ad to v2.
- **Photos and location still stop people.** The conversation reorders them; it does not remove them. Location last means
  a seller may invest more before meeting it, which can help or annoy. The question table will show which.
- **Two interfaces to maintain.** One state and one rule set limit this, but after the test one of them should go.
- **The wizard file is 3,800 lines.** New code goes in new files; do not refactor the wizard in the same change.

## 10. Decisions for the owner

1. Rules lead, AI only reads typed answers (recommended), or a full AI agent?
2. Location after the easy questions (recommended for the test), or first, as v2 does? Earlier plans chose first.
3. Description before sign-in: build it from the answers plus the seller's own sentence, and offer the AI version after
   sign-in (recommended), or ask for sign-in at that card? Purely templated text would make listing pages look alike.
4. India first, then the US (recommended), or both together?

Answered 2026-12-12 by going ahead with the recommended choices ("go ahead and build the guided version for web, mobile browser").
The percentage is separate per country, as each country has its own database and settings.

## 11. What was built (2026-12-12)

**Questions** (`packages/types/src/postQuestions.ts`): the list comes from the field config, for every category, deal and country. An
apartment for rent has 10 in India and 7 in the US. "What are you posting?" stays the wizard's first step, so the count starts after it.

**Screens** (`GuidedPostFlow.tsx`, `GuidedFields.tsx`, inside `PostAdWizard`): as in sections 4 and 5. A one-tap answer moves on by
itself. Photos can be put off with "I'll add them later" and come back last. The last card lists every answer with a change link and
offers **Preview my ad**. A change link on Preview opens that one question, then "Done, back to preview".

**Optional questions come before Preview** (changed 2026-12-12). The last card used to offer "Add more details" beside "Preview my ad", and
the owner was worried that sellers would go straight to Preview. Now each optional card (1 to 4 of them) is shown once after the required
ones, with **Skip**, and the last card lists what was left out with an "Add" link. Next on an empty optional card is recorded as skipped, so
the admin table shows which ones sellers answer. A draft already on the last card is not sent back.
Making every field mandatory was considered and not done: an India apartment for rent would go from 8 required fields to 31, on the step most
sellers already leave, and questions that do not apply would get made-up answers. Decide from the skip numbers whether a few, such as
security deposit and available from, should become required. The full form is unchanged.
Deployed 2026-12-12, web only, `sha-4054fea7`, India then the US. On both live sites the first optional card was seen with its Skip button;
no ad was posted.

**Title and description.** The title is written from the answers. The description is the seller's own sentence, or tapped ideas such as
"On a quiet street", followed by the facts; without any words of theirs nothing is written, so ads do not share one template text. The AI
writer is on the same card, with sign-in as before. It now also receives the seller's sentence as `sellerNote`, quoted as their statement,
not as instructions. It is offered while photos are still to come. Text the seller or the AI changed is never overwritten.

**Admin.** Settings → Post form has a second percentage (`PostFormSetting.guidedPercent`, migration
`20261212120000_post_form_guided_percent`, default 0) and shows the resulting split. Where the two percentages overlap, guided wins.
Post funnel has a guided filter and a table by question: reached, answered, skipped, went back, median time.

**Different from the plan**
- The typed-sentence box ("Or just type...") is phase 3, so it is not shown.
- The location card uses the existing map picker. Once there is a pin, its button reads "Yes, that's the spot". There is no
  far-from-city warning.
- No ad thumbnail in the phone's top bar; "See your ad" opens the sheet.
- US school fields are asked only in the full form.
- The browser's Back during the questions leaves the page (the draft is kept). The card's own Back goes to the previous question.

**Fixed on the way:** a change link on Preview was treated as leaving it, so it showed the "Post for just ₹50" message and took
Featured off, in every version of the form. See [fee-and-featured-payment-dropoff-2026-12.md](fee-and-featured-payment-dropoff-2026-12.md).

**Checked:** unit tests for every category, deal and country; browser tests in `apps/web/e2e/post-ad-guided.spec.ts` on desktop and a
390 px phone (first question to Preview, change links, reload, full form and back, the phone sheet, descriptions) and the older post-ad
tests, against a stand-in server; the first US questions by eye.

**Not checked**
- The real AI writer with a seller's note, and the admin screens in a browser.
- A real Android phone and iPhone, and a real publish, free and paid. Do these with `/post?form=guided` before raising the percentage.

**Deployed 2026-12-12**, web, bff and admin, `sha-f6ecb8a5`, India then the US, with the migration applied on both databases.
Checked after: sites, APIs and admin return 200, no errors in the API logs, `guidedPercent` is 0 in both (`v2Percent` is 100 in
India and 50 in the US), an ordinary visit to `/post` gets the full form, and `/post?form=guided` works in both with no console
errors. In India the pin was placed on the real map and filled in city, area and title. No ad was created.

**Separate, fixed afterwards:** the full form accepted an apartment with 0 bedrooms, because the counter started at 0 and that passes the checks.
See [required-counters-start-blank.md](required-counters-start-blank.md).
