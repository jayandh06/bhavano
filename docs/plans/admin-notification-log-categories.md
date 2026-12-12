# Admin notification log: grouped by what each message was for

Admin → Moderation → Notification log (`/notification-log`). Built 2026-12-12. It extends Part D of
[owner-win-back-notifications-and-mobile-email-capture.md](owner-win-back-notifications-and-mobile-email-capture.md), which showed
only per-day channel counts and raw kind names such as `boost_promo`.

## What the page shows

1. **Filters:** date range, channel (SMS and "Not sent" added), message type (readable names, grouped), user.
2. **Group tiles**, each with its count, share, read rate, failures and a small daily trend. Clicking one filters everything below.
3. **Totals** for the current filters: messages, people messaged, read, failed, not sent.
4. **By message type:** name, what it says, channels, sent, read, failed, last sent. Clicking one filters to it.
5. **Most messaged people** (top 10, with how many were promotions), to spot someone we message too often.
6. **By day**, newest first. Clicking a day loads its messages; an in-app message also shows its opening words.

The listing page's "Notification history" uses the same names.

## Groups

Defined in `packages/types/src/notificationLog.ts` (`KIND_INFO`, `notificationKindInfo`).

| Group | Kinds |
|---|---|
| Welcome | `welcome` |
| Promotions | `boost_promo`, `boost_followup_*`, `listing_posted_reminder`, `featured_ended_1d` |
| Requests to users | `post_feedback_request`, `move_to_mobile`, `claim_verification` |
| User activity | `new_message`, `liked`, `listing_interest`, `contact_revealed`, `daily_activity_digest` |
| Search alerts | `saved_search_match` |
| Reminders | `pending_checkout_reminder` (and `_2`, `_3`), `listing_stale_reminder`, `featured_expiry_*d` |
| Ad status | `posted`, `approved`, `flagged` |
| Purchases | every `*_activated` kind |
| Other | anything not listed; its tile appears only when there is something in it |

- `listing_posted_reminder` is under Promotions because its usual text asks the owner to make the ad Featured.
- `featured_ended_1d` sells a new period, so it is a promotion; `featured_expiry_*d` is about a period already paid for, so it is a
  reminder.
- **A new kind needs a line in `KIND_INFO`.** A BFF test reads the kinds written in the source and fails if one would land in Other.

## Counting rules

- **A staged Featured follow-up counts once.** `BoostFollowupJob` sends through `sendBoostPromotion`, which logs `boost_promo`, then adds
  a `boost_followup_*` row to remember the stage. The old page counted both. The marker rows are now left out (`isDuplicateMarker`).
- **Channel `skipped` is not a message.** Jobs write it when they decide not to send. It is shown as "Not sent" and is in no total.
- **SMS is counted.** Owner alerts can go by SMS; the old page had no column for it.
- **Read rate** is out of WhatsApp and in-app messages only. Email, push and SMS do not report being read.
- The tiles ignore the group and message type filters, so the other groups stay comparable while one is picked.

Because of the first two rules, totals for past days are lower than the old page showed.

## API

`GET /admin/notifications/overview` replaces `GET /admin/notifications/daily-summary`; the counting is in
`apps/bff/src/admin/notification-overview.ts`. `/admin/notifications/daily-summary/detail` also takes `category`. No schema change.
Deploy `bff` and `admin` together, `bff` first: between the two, this one admin page fails to load.

## Not covered

- Login codes, referral alerts (`ReferralNotificationsService`) and outreach campaigns are not written to these tables. The page says so.
- Only in-app messages have stored text; for other channels the log has the type, not the words.

## Status

- Checked 2026-12-12: unit tests, typecheck, and in a browser against made-up data (light, dark, phone width).
- Deployed 2026-12-12 to India and the US: `bff` and `admin`, `sha-ec0bb993`, no migration (PR #306). Health checks pass on both and the
  new endpoint answers. Nobody has compared the counts with the live database yet.
