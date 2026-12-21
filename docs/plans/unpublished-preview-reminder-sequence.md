# Remind sellers who saw the fee and Featured price on Preview but never published

Status: **R2 and R3 (4.2) built 2026-12-07, with quiet hours; deployed to India 2026-12-08 (PR 237, `sha-49367107`).** The India `.env` has `preview_saved_reminder_v1` and the shared MSG91 namespace; the owner confirmed the template exists in MSG91 (its template API refuses our key, so it can't be checked by script). 4.3–4.5 still proposals. See section 9 for what was built. Builds on [`pending-checkout-payment-reminder.md`](pending-checkout-payment-reminder.md)
(the one reminder that exists today), [`consolidate-fee-and-featured-placement.md`](consolidate-fee-and-featured-placement.md)
(Preview saves the ad as `pending_checkout` + `previewOnly`, Featured 15 days pre-selected) and
[`recover-sellers-who-leave-without-posting.md`](recover-sellers-who-leave-without-posting.md) (sellers who leave *before*
Preview). India only: the US has no payments, so no Preview save. `/my-listings` is not indexed; no SEO impact.

## 1. What already happens

- Reaching Preview saves the ad (`publishState: 'pending_checkout'`, `previewOnly: true`). Pressing Pay and not completing
  leaves `pending_checkout` with `previewOnly: false`.
- `PendingCheckoutReminderJob` (hourly, `:20`) sends **one** reminder, 3 h after `createdAt`, never again:
  push if the seller has the app, email if they have one. WhatsApp:
  - payment started (`previewOnly: false`): `pending_checkout_reminder_v3`, always.
  - preview only: `preview_saved_reminder_v1`, **only when push and email both did not go**.
- Link: `/my-listings?openPublishCheckout=<id>`. That dialog starts with **only the platform fee** selected (Featured
  is not pre-selected there unless admin made it required), so the price the seller lands on is lower than what
  Preview showed.
- Admin has an **Awaiting payment** tab. Nothing expires these ads.

## 2. Gaps found in the code

1. **Fixed in code 2026-12-07** (compose now passes both values; the job ignores ads older than 7 days, so the
   catch-up is bounded). Still needed: confirm the values are set in the India host's `.env`, then deploy.
   **Phone-only sellers got nothing before this.** `MSG91_WHATSAPP_PREVIEW_SAVED_REMINDER_TEMPLATE_NAME` and `_NAMESPACE` are in
   `.env.production.example` but **not passed to the bff container in `docker-compose.prod.yml`** (only the
   `PENDING_CHECKOUT_REMINDER` pair is). So even with the values set in `.env`, `sendPreviewSavedReminder` skips. Because
   the job writes no log row when nothing was sent, those listings are retried every hour and will all get one reminder
   the moment this is fixed (could be a backlog burst; see 4.1).
2. **One touch only.** Most cart-recovery gains come from the 2nd and 3rd touch; we stop after the first.
3. **No quiet hours.** The cron runs 24 h, so an ad previewed at 23:30 is reminded at ~02:20 by push / WhatsApp.
4. **WhatsApp is a fallback for previews**, so an email-only seller (low open rates) is never reached on the channel with
   the best read rate, though we have their verified phone.
5. **Same copy for every reason.** Someone who stopped at the total (fee + pre-selected Featured), someone whose UPI
   failed, and someone who was just looking get the same "finish posting".
6. **No attribution.** The link carries no source, so we cannot tell a reminder-driven publish from a seller who came
   back on their own.

## 3. Proposed sequence (max 3 touches, stop as soon as the ad is published or deleted)

| Touch | When (after the Preview save) | Channels | Message angle |
|---|---|---|---|
| **R1** (exists) | 3 h | push + email + **WhatsApp** (no longer fallback-only) | Status: "Your ad is saved, not live yet. Nothing to fill in again." |
| **R2** (new) | 24 h | push + email; WhatsApp only if R1 was not read/clicked | Remove price shock: "Publish for just the ₹N platform fee — Featured is optional." Payment-failed variant: "Try UPI, card or net-banking again." |
| **R3** (new) | 72 h | push + email (WhatsApp only if the seller never got one) | Last nudge + human help: "Need help? We can post it for you" (the existing `POST_FOR_ME_PATH` contact form) and a one-line "not selling any more? delete the draft". |

Rules for all touches:

- **Quiet hours 09:00–21:00 IST.** A touch that comes due outside it waits for 09:20. (Push/WhatsApp at night hurts
  more than it helps.)
- **Stop conditions** checked at send time: ad no longer `pending_checkout`; ad deleted; the same owner published another
  ad since the Preview (they likely re-posted); owner opted out of that channel (`owner-notification-channel-preferences.md`);
  admin force-published or rejected it.
- **Measure age from the last Preview save**, not `createdAt` (a seller who returned to Preview yesterday should not get
  the 72 h message today). Use `updatedAt` on the listing, or add `previewSavedAt` if `updatedAt` moves for other reasons.
- **No discounts** in the sequence. A coupon on R3 trains sellers to abandon and wait. Revisit only as a controlled test
  (section 7), owner's call.
- WhatsApp copy stays **status-only** (no price, no benefits, no "pay"): three of our templates were reclassified
  MARKETING for exactly that. Price wording lives in push/email only. If R2/R3 need WhatsApp, they reuse the approved
  status-only `preview_saved_reminder_v1` rather than new templates (**owner confirmed 2026-12-07**; v1 is APPROVED as
  UTILITY in Meta).

## 4. Build steps

### 4.1 Fix the WhatsApp gap first (half a day, highest value)
- Add the two `MSG91_WHATSAPP_PREVIEW_SAVED_REMINDER_*` lines to `docker-compose.prod.yml` (the `:-` empty-default form,
  like the OTP pair). Confirm `preview_saved_reminder_v1` is approved as UTILITY in Meta and synced in MSG91, set both values
  on the India host.
- **Backlog guard:** before deploying, count unreminded `previewOnly` ads; add a one-off cap (e.g. only ads previewed in the
  last 7 days get the catch-up) so a two-week-old draft does not suddenly get a message.
- Send WhatsApp for previews whenever the seller has a phone, not only as fallback (one line change in
  `notifyPendingCheckoutReminder`). Cost: utility message ≈ ₹0.12 each in India; volume is tens a day.

### 4.2 Sequence job (2 days)
- Extend `PendingCheckoutReminderJob` with stages instead of a second job: kinds `pending_checkout_reminder` (R1, kept
  so existing logs still dedupe), `pending_checkout_reminder_2`, `pending_checkout_reminder_3` in `ListingNotificationLog`.
  R2 requires an R1 row ≥ 21 h old; R3 an R2 row ≥ 48 h old. No migration (kind is a string).
- Quiet-hours check and stop conditions in the job's query/loop.
- `NotificationsService.notifyPendingCheckoutReminder(..., stage)`; new email folders
  `preview-saved-reminder-2`, `-3` and `pending-checkout-reminder-2`, `-3`; push copy per stage.
- R2 email/push quote the platform fee for the listing's category (from plan pricing), since the landing dialog shows that
  amount.

### 4.3 Attribution (half a day)
- Links become `/my-listings?openPublishCheckout=<id>&src=reminder_<stage>_<channel>`. `AutoOpenPublishCheckout` already
  ignores extra params; the PageView row records the query string, and the payment / publish can be tied back via the
  listing's notification log (reminder sent before publish, within 7 days).
- Admin funnel: add "Previewed → published within 7 days" and "… after reminder R1/R2/R3" counts to the Awaiting payment
  tab header.

### 4.4 In-app, no message needed (half a day, app needs a store build)
- App home: a "Finish posting your ad" card while the user has a `pending_checkout` ad (web already has `getSellerAttention`
  on `/my-listings`; surface it on home and in the web header avatar menu as a dot).

### 4.5 Human follow-up (no code)
- Ads still unpublished after R3 with a verified phone: staff call from the Awaiting payment tab (short script: "anything
  stopping you? we can post it for you / answer about the fee"). Cap at what staff can do per day; also teaches us the
  real reasons.

## 5. Measure first (run read-only on the India DB host; ask before touching it)

```sql
-- Preview saves since the one-screen release, and what happened to them
SELECT l."previewOnly",
       COUNT(*)                                                         AS ads,
       COUNT(*) FILTER (WHERE l."publishState" = 'live')                AS published,
       COUNT(*) FILTER (WHERE l."publishState" = 'pending_checkout')    AS still_waiting,
       COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM "ListingNotificationLog" n
                                      WHERE n."listingId" = l.id AND n.kind = 'pending_checkout_reminder')) AS reminded
FROM "Listing" l
WHERE l."createdAt" >= '2026-12-05'
  AND (l."previewOnly" OR l."publishState" = 'pending_checkout' OR l."publishState" = 'live')
GROUP BY 1;

-- Who we can reach: still-waiting ads by owner channel
SELECT (u.email IS NOT NULL) AS has_email,
       EXISTS (SELECT 1 FROM "PushToken" p WHERE p."userId" = u.id) AS has_app,
       (u.phone IS NOT NULL) AS has_phone,
       COUNT(*)
FROM "Listing" l JOIN "User" u ON u.id = l."ownerId"
WHERE l."publishState" = 'pending_checkout'
GROUP BY 1, 2, 3;
```

The second query sizes gap 2.1: rows with `has_email = false, has_app = false` are the sellers who get nothing today.

## 6. Success measures (2 weeks after each step vs the 2 weeks before)

- **Preview → published within 7 days** (overall), and the share published after a reminder, by stage and channel.
- Featured bought among ads published from a reminder (R2 deliberately de-emphasises Featured; check it does not cut
  boost revenue more than it adds fees).
- Complaints / WhatsApp blocks / unsubscribes per 100 reminders (stop R3 on WhatsApp if blocks rise).
- Watch together with the pre-selected-Featured experiment in the one-screen plan: if unpaid Preview saves rise, the
  default may be the cause and the fix is there, not in more reminders.

## 7. Decisions needed

1. OK to send WhatsApp for every preview reminder (not only as fallback)? Small cost per message.
2. Three touches (3 h / 24 h / 72 h) or stop at two?
3. Should R2 say "Featured is optional, publish for ₹N" (likely more publishes, maybe fewer Featured sales)?
4. Staff calls after R3: yes, and how many a day?
5. Any discount test on R3 later, or never?

## 8. Suggested order

1. 4.1 (WhatsApp fix + backlog cap) and the queries in 5 — this week.
2. 4.2 + 4.3 together (sequence + attribution), then measure 2 weeks.
3. 4.4 with the next app store build; 4.5 whenever staff time allows.

## 9. As built (2026-12-07): the 24 h and 72 h follow-ups

**Changed 2026-12-21** ([auto-release-unpaid-ads.md](auto-release-unpaid-ads.md), not yet deployed): the three times are admin
settings (default 3, 24 and 72 hours after the save), a follow-up needs the one before it at least 6 hours old instead of the
fixed windows below, and when automatic release is on the email and push copy give the day the ad goes live.

- `PendingCheckoutReminderJob` (same hourly run) now sends three stages. Stage 1 is unchanged (3 h to 7 days after
  `createdAt`). **Stage 2** (`pending_checkout_reminder_2`) goes when the stage-1 log row is 21–48 h old; **stage 3**
  (`pending_checkout_reminder_3`) when the stage-2 row is 48–96 h old. So a stage only follows one that actually
  reached the seller, and ads reminded long ago (before this existed) get no follow-up. Each stage re-checks at
  send time that the ad is still `pending_checkout`, `status: active` and `moderationState: approved`: publishing
  (by the seller or an admin's force-publish), deleting, an admin flag (reject) or deactivation, or the owner marking it
  sold/rented ends the sequence (stop rule added 2026-12-08). Also skipped (2026-12-08): the owner has published a
  different ad since this one was created (usually "Start over", which takes a new id); the skip is not logged, so it is
  re-checked each run until the ad ages out.
- **Sent by staff (deployed 2026-12-19):** admin Listings can send an ad's next stage now, whatever its age. It is logged like any other,
  so each stage still goes once and the next is timed from it. See [admin-listings-bulk-publish.md](admin-listings-bulk-publish.md), phase 3.
- **Quiet hours:** no stage sends before 09:00 or from 21:00 market time; the next daytime run catches up.
- **Email:** new folders `preview-saved-reminder-2/-3` and `pending-checkout-reminder-2/-3`. Stage 2: "Featured is
  optional" for a preview, "try UPI, card or net banking" after a started payment. Stage 3: last reminder, with the
  post-it-for-you contact link (`POST_FOR_ME_PATH`) and "delete it from My listings". No price amounts quoted.
- **Push:** `pendingCheckoutPushCopy` in `push.service.ts`, one title/body per stage.
- **WhatsApp:** stages 2 and 3 reuse the approved templates (`preview_saved_reminder_v1` for previews,
  `pending_checkout_reminder_v3` after a started payment) and go **only when push and email both did not**. Stage 1
  is unchanged (payment-started always gets WhatsApp; preview only as fallback).
- **Channel switches (2026-12-08):** an owner who switched email or WhatsApp off in Profile / Account gets no reminder on it; see [owner-channel-off-switches.md](owner-channel-off-switches.md).
- **Not built:** the `src=` attribution
  param, R1 WhatsApp-for-everyone (still an open decision). Measure follow-up effect from the log: ads published
  after a `_2` / `_3` row.
