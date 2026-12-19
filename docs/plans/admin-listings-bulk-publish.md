# Admin Listings: publish several unpaid ads at once, and make the page easier to work from

**Status: Phase 1 deployed 2026-12-12 to India, then the US (`bff` and `admin`, `sha-051dffdf`, PR 296, no migration). Phase 2 deployed the same day to both (`bff` and `admin`, `sha-5dd1626a`, PR 297, no migration). Phase 3 deployed 2026-12-19 to both (`bff` and `admin`, `sha-6de1131a`, PR 331, no migration). Phase 4 deployed 2026-12-19 to both (`bff` and `admin`, `sha-9e6167d7`, PR 335, no migration). Not checked on the live admin signed in, and no export has been made from live data.** Asked for: "Listing page need to be enhanced to allow taking to live multiple
listings pending payment and other features". Read as the **admin** Listings page (`/`, "Listing moderation"), where staff
already put unpaid ads live, not the seller's My listings. Admin is `noindex`, so there is no SEO impact.

Related: `listing-platform-fee-and-checkout-gate.md` (force-publish), `fee-and-featured-payment-dropoff-2026-12.md` (why
sellers stop at payment, and the decision not to offer sellers a free path), `unpublished-preview-reminder-sequence.md`,
`admin-remembered-filters.md`, `admin-numbered-pagination.md`.

## Today

- The **Awaiting payment** tab lists unpaid ads, but publishing one means opening it, pressing "Publish without payment",
  confirming, and going back. Staff did this for 36 ads between 5 and 8 December.
- Rows can be selected, but the bar only sends messages (posted notification, Feature promo, Feature message).
- The tab mixes two kinds of ad. On 8 December, 15 of the 18 waiting ads had only been **saved at Preview** (`previewOnly`:
  the seller never pressed Pay). The other 3 were posted and not paid.
- The table doesn't show what is owed, how long the ad has waited, whether a payment was tried, or which reminders went out.

## Phase 1: publish selected ads (about 1 day)

**On the page.** Select rows, then **Publish without payment (N)**. A confirmation lists:
- how many will go live, by kind: payment pending, saved at Preview, scheduled;
- the total platform fee being waived;
- how many will be skipped, and why;
- that each owner gets the "ad is live" message and a note in the ad's thread.

Saved-at-Preview ads are **left out unless staff tick "Include N ads the seller never posted"**, because the seller never
asked for those to go live. The single-ad screen already warns about this.

Afterwards: "12 published, 2 skipped", naming each skipped ad. Ads that failed stay selected.

**On the server.** `POST /admin/listings/force-publish` with `{ listingIds, includePreviewOnly }`, 50 ads at most.
- It calls the existing `forcePublishListing` for each ad, one after another, so a bulk publish can't behave differently from
  a single one. One failure doesn't stop the rest. It returns a result per ad, in the same shape as the other bulk actions.
- Rules are checked on the server for each ad. Skipped: already live, awaiting claim, flagged, not `active`, owner deleted,
  saved at Preview without the tick.
- The same ad published twice (two admins, double click) is already safe: `completePendingPublish` only acts for the call
  that changes the row.
- Page visits marks each one "Staff: Ad went live, published by staff" (shipped with the trail change of 2026-12-12).

**What every publish sets off, so a batch multiplies it:** the owner's posted message (WhatsApp costs money), alerts to
matching buyers, a Facebook Page post, the Google Ads "ad posted" conversion (and Meta's), and referral credit. Doing them one
after another spreads the load, but two need a choice: see Decisions 2 and 3.

**Open payments.** A seller may still have a Razorpay window open when staff publish. If they then pay, the money is taken for
an ad that is already live. Phase 1 marks the ad's unpaid `listing_publish` order `failed`, as the seller's own cancel does.
That doesn't stop Razorpay taking the payment, so the confirmation also warns when an order was opened in the last 30 minutes.

**Also needed:** an audit line per ad. Today only the thread note records it; write a `ListingEditLog` row (`admin`,
`publishState` pending → live), so "who waived this fee" can be answered.

**Tests:** each skip rule, one failure in the middle of a batch, the Preview tick, the 50 limit, and the confirmation counts.

**As built (2026-12-12):**
- Two endpoints: `POST /admin/listings/bulk-publish/check` (read-only, feeds the confirmation) and
  `POST /admin/listings/bulk-publish` (`{ listingIds, includePreviewOnly }`, 1 to 50 ads). Both use the same rules
  (`apps/bff/src/admin/bulk-publish-rules.ts`), and the publish checks them again.
- The confirmation is a panel under the selection bar. Changing the selection closes it.
- The single-ad button and the bulk one share `AdminService.publishAsStaff`, so **the single-ad button now also** writes the
  history row (`published_by_staff`) and closes the unpaid `listing_publish` order. A failed thread note no longer makes a
  publish that worked look failed, and a double click leaves one note.
- If the seller still completes a payment for a closed order, the webhook honours it (it goes by the Razorpay order). Featured,
  if bought, is activated. The platform fee is taken for an ad already live, so refund it by hand.
- Facebook is skipped when more than 5 ads are going live, not when more than 5 are selected.

## Phase 2: see what needs doing (about 1 day)

1. **Split the tab:** within Awaiting payment, a filter for *All / Payment pending / Saved at Preview*.
2. **Columns for that tab:** fee owed, waiting since ("6 h"), payment tried (never / opened / failed), reminders sent (1 to 3),
   owner's other live ads. These are off elsewhere, and use the existing column chooser (`?cols=`).
3. **Counts on tabs:** "Awaiting payment (18)". Loaded separately, so the list never waits for them.
4. **Oldest first** by default on Awaiting payment, so nobody is forgotten.

**As built (2026-12-12):**
- The split is `?unpaid=payment|preview`, shown as chips under the tabs. It applies to this tab only and is dropped on a tab switch.
- **Payment tried** counts how often the seller opened a payment window, with the last time. It does not say "failed": an order is
  marked `failed` only when the seller tries again or cancels, and nothing records a declined card.
- **Reminders sent** counts stages (0 to 3), not messages: one stage can go out on push, email and WhatsApp.
- **Waiting** runs from when the ad was saved, and sorts as Created does.
- This tab keeps its own column choice, `?payCols=`, and starts with nine columns. With the shared `?cols=`, anyone with a saved
  choice would never have seen the new ones.
- Counts come from `GET /admin/listings/count`, which takes the list's own filters, so a tab's number is what clicking it shows
  (Needs review counts the last day by default). A failed count shows no number. Each render gives its counts new `Suspense` keys;
  reused ones held the list back until every count had loaded.
- The extra facts are looked up only for the unpaid ads on the page being shown.
- Fixed on the way: "Only bulk imports" replaced the tab's own filter, so Awaiting payment listed every bulk import.

## Phase 3: more bulk actions (about 1 day)

Same bar, same per-ad results. The bar shows only actions that fit the selected ads, so it doesn't become a row of eight.

1. **Mark reviewed**: the most common action on Needs review, today one ad at a time.
2. **Send payment reminder**: the existing reminder, sent now. It keeps the existing rule that each stage goes once.
3. **Deactivate**: for batches of junk. Reversible, unlike delete. **No bulk delete**: it can't be undone.

**As built (2026-12-19):**
- `POST /admin/listings/bulk-review`, `bulk-deactivate` and `bulk-payment-reminder`, each `{ listingIds }`, 1 to 50 ads, with a
  result per ad. What the bar offers is decided by `apps/admin/src/lib/listingBulkActions.ts`; the server checks every ad again.
- Every button shows how many of the selected ads it fits, and sends only those. This covers the older buttons too: the posted
  notification is now offered only for ads that are live. Before, staff could send "your ad is live" for an unpaid one.
- **Mark reviewed** runs at once (nothing is sent). **Reminder** and **Deactivate** ask first.
- **Payment reminder** sends the next of the three stages, for an ad of any age, through the same code as the hourly job
  (`PendingCheckoutReminderJob.sendNow`). Both re-check the log just before sending, so they can't send one stage twice. The
  hourly follow-ups then count from the reminder staff sent.
- New limits, not in the original plan: only 09:00 to 21:00 market time, as the job; not within 12 hours of the last reminder; not
  within 30 minutes of the seller opening payment. The job's "has posted another ad since" rule applies too.
- **Deactivate** acts on active ads only, so it never overwrites sold or rented. The ad leaves search, but its own page stays up
  marked Deactivated, and the owner can make it active again. The confirmation says so, points to Flag for keeping an ad down,
  and names any ad that is Featured now.
- Fixed on the way: the job that publishes "Going live" ads ignored the ad's status, so one deactivated while it waited was still
  announced to its owner and to buyers with matching alerts. It now stays held until it is active again.
- A status change whose note to the owner fails is no longer reported as failed, for one ad or many.

## Phase 4: comfort (about half a day)

1. Sticky header and first column, as on Page visits.
2. Select a range with Shift-click, and keep the selection when moving between pages.
3. Filter chips with a remove link, reusing Page visits' `activeFilterChips`.
4. CSV export of the current filter, without names, phones or emails, as decided for Page visits.

**As built (2026-12-19):**
- **Sticky:** the header, the tick box column and, from 900 px wide, the title. The table scrolls in its own box, as on Page visits.
- **Selection** lives in the browser tab (`sessionStorage`, `apps/admin/src/lib/listingSelection.ts`), because the page buttons reload
  the page. It holds each ad's title and states, nothing about the owner. It lasts across pages, page size and sorting, and is dropped
  when the tab or any filter changes. The bar says how many ticked ads are not on this page, and has a Clear button.
- Ads on other pages are judged by their state when they were ticked. The server checks each one again before acting.
- The three message buttons now stop at 100 ads (a full page, the most one could select before).
- **Chips:** `listingFilterChips` in `lib/listingTabs.ts`. It shares the link building with Page visits (`lib/filterChips.ts`) rather
  than `activeFilterChips` itself, which only knows Page visits' filters. Created is a chip only when it differs from the tab's
  own default. They replace the "Still filtering on" note about hidden columns.
- **CSV:** `GET /admin/listings/export`, with the list's own filters and order, every page, up to 50,000 ads
  (`apps/bff/src/admin/listing-csv.ts`). It has the account id but no owner name, phone or email, and phone numbers and emails typed
  into a title are replaced with `[phone]` and `[email]`.

## Decisions

Answered by the user on 2026-12-12 ("Yes, build it", on the suggested answers): 1. allowed behind the tick. 2. skip Facebook
above 5. 3. keep counting them as conversions. 4. every admin. The questions as they were put:

1. **Saved-at-Preview ads:** allow them in bulk behind the tick (recommended), or only one at a time?
2. **Facebook posts:** post every ad in a batch (today's behaviour for single ads), or skip Facebook for batches over 5?
   Recommended: skip, so the Page doesn't get 30 posts in a minute.
3. **Google Ads:** staff-published unpaid ads are reported as "ad posted" conversions today. Keep it that way
   (recommended, so the numbers stay comparable), or stop for unpaid ads? A large batch will show as a spike either way.
4. **Who can do it:** every admin can waive fees today. Keep that, or limit bulk publish to certain people?

## Risk to keep in mind

Of the 77 ads in the 8 December analysis, 23 were paid for and 36 were put live free by staff. One-click publishing makes
waiving easier still. The waived total in the confirmation, and the audit row, are there to keep that visible.

## Order

Phase 1 first and on its own. Then 2, 3 and 4, each in its own PR. No phase needs a database change.
