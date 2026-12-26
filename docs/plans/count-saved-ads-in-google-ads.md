# Tell Google Ads about an ad when it is saved, not when it goes live

## Status: deployed to India and switched on 2026-12-26, 09:30 IST (`sha-ddb4e2ae`, PR 437). US not deployed

Asked by the owner after the first weekly ads review. Spend figures are kept out of this file because the repository is public.

## Problem

"Post ad success" (`7750575968`) is uploaded by `ListingsService.runPostLiveSideEffects`, so only when an ad goes live. Until 22 December staff put
nearly every held ad live, so nearly every saved ad was counted sooner or later. Since 23 December many ads stay held, most of them at Preview.

Ads saved by people with a Google Ads click on file (production, read 26 December):

| Saved on | Saved | Live, so counted |
|---|---|---|
| 12 to 18 Dec | 255 | 255 |
| 23 to 25 Dec | 72 | 22 |

The owner campaigns bid towards a target cost per conversion (posts and purchases together). Spend per saved ad has not risen, but Google sees a cost
per counted ad far above that target.

A held ad is a real ad: all 42 left at Preview on 23 to 25 December have photos, a price and a description, and 41 different people wrote them.

## Proposal

Send the **same** "Post ad success" conversion when the ad is first saved, once per ad. This restores what the number meant before 23 December.

| Moment | Today | Proposed |
|---|---|---|
| Saved at Preview, or posted and waiting for the fee | nothing | sent |
| Posted and live at once | sent | sent, unchanged |
| Saved to add photos later | nothing | sent once it has its photos |
| Saved again after an edit | nothing | nothing |
| Goes live later (fee paid, released by staff or by the job) | sent | sent only if not already sent |
| Typed by staff and claimed by the seller, or bulk import | as today | unchanged |

Buyer alerts, the "ad posted" message, the Facebook post and the Meta report stay at go-live. Sellers and visitors see no difference.

### Rejected

- **A new conversion action for saved ads.** As a secondary action bidding ignores it. As a primary one, an ad that is saved and later goes live counts twice.
- **Publishing Preview ads automatically.** A switch exists, but it puts ads online that the seller never posted. That is a product decision, not a measurement fix.
- **Raising the target.** It would treat the wrong count as right.

## How it is built

- **Two columns on `Listing`** (migration `20261226180000_listing_post_ad_reported`, additive): `postAdReportedAt`, when Google accepted the conversion, and
  `adsTrackingRefused`, below. The plan had one column; two are needed because Meta must also respect a refusal, and "sent to Google" does not mean "sent to Meta".
- **`ListingsService.reportPostAd`** sends the conversion unless the ad is already reported. Called from `create` for a held ad, from `finishPhotosPending` when an
  ad saved without photos gets them but still owes its fee, and at go-live.
- **`uploadClickConversion` returns whether Google accepted it.** Only then is `postAdReportedAt` set, so a report that failed at saving is tried again at go-live.
- **`GOOGLE_ADS_COUNT_SAVED_ADS=true`** switches on reporting at saving. India only. Unset or anything else: reported at go-live only, as before.
- An ad already held when the setting is switched on is reported if its seller saves it again; otherwise when it goes live.

### A privacy fault this fixes, whatever the setting

The iPhone app says when its user refused tracking (`x-tracking-authorized: false`). For a held ad that answer was lost: the Preview and "add photos later" routes
did not read it, and nothing stored it. So when staff or the job later put the ad live (a payment carries its own answer) it was reported to Google, or to Meta for a seller from a Meta ad, in spite
of the refusal. Now the refusal is stored on the ad and never cleared, and neither is told about it. Ads saved before this is deployed have no stored answer.

## Effect to expect

- Counted posts go from about 7 a day to about 24 on the 23 to 25 December level.
- **Spend will probably rise** as Google bids more, perhaps back to the level of 12 to 18 December. Budgets and the click cap stay as limits.
- **Main risk:** Google learns to find people who save an ad but do not pay. Purchases still count as well, and this was already so before 23 December.
- Counts before and after the switch are not comparable for 23 December to the switch date. Note the date in the weekly review.

## Timing

Best switched on soon. "No changes before 2 January" is about account edits, and this changes none, but it does change what Google learns from. Waiting means
more days of learning from a count that is about two thirds too low. The cost: the checks on 4 to 6 January will include its effect. They compare payments per saved ad, which
this does not change directly.

**No catch-up for ads already saved.** For the roughly 50 held since 23 December we did not store who refused tracking. They count when they go live, as today.

## Switching it on (done 2026-12-26)

1. Deploy `bff` to India with the migration, and copy the updated `docker-compose.prod.yml` to the server: it passes the setting to the program.
2. Add `GOOGLE_ADS_COUNT_SAVED_ADS=true` to the server's `.env` and recreate `bff`.

The US needs the migration when its `bff` is next deployed. The setting does nothing there.

## Check after switching on

1. Same day: uploads accepted in the log, one per new ad; no second upload when one goes live.
   **Result, 26 December, 12:55 IST:** the first ad saved after the switch (12:31:54) was sent 3 seconds later, still unpaid, and Google answered 200; one upload.
   An ad saved on 23 December, before the switch, was sent once when it was paid for at 11:51. Still to see: a new ad going live without a second upload, and
   these uploads in Google's own figures, which ran to 25 December when checked.
2. After 3 days: "Post ad success" against ads saved with a Google click, within about 10%.
3. After 7 and 14 days: spend, cost per saved ad, and **payments per 100 saved ads** (28 on 23 to 25 December, 35 the week before).

**Undo** if spend is up by half or more for 7 days and payments are not up: set the setting to `false` and restart the server program. No account change is needed.

## Not verified

- Only one real ad has been reported on saving so far (26 December).
- That Google ignores a repeat with the same `transactionId`. The code comments say so; the new column means we do not depend on it.
- How much of the fall since 23 December is this and how much is Christmas and the learning period.
