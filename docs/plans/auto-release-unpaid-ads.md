# Nudge unpaid sellers, then put the ad live on its own after a wait (2026-12-21)

Status: **built and deployed to India 2026-12-21** (PR 357, `sha-cbd355b6`, `bff` and `admin`; migration applied). Everything is switched by admin settings. Automatic release is **off** until an
admin turns it on, so deploying changes nothing about when ads go live. **In India it is on since 2026-12-23, and covers ads saved at
Preview since 2026-12-30** (last two sections).

Asked 2026-12-21 by the owner: nudge sellers whose ad is waiting for payment, tell them it will not go live for three days,
then take it live automatically after three days. Whether to release unpaid ads, how often to nudge and the rest must be
configurable in admin.

## Why this exists

Staff already put unpaid ads live by hand with the bulk "Publish without payment" tool (built 2026-12-12). From 13 to 21 Dec,
215 ads were released that way, typically 14 to 31 hours after posting, and nothing told sellers it would happen
([revenue-per-visitor-2026-12-21.md](revenue-per-visitor-2026-12-21.md)). This makes that wait a stated rule, applied by the
server instead of by hand.

## Conflicts with an earlier decision

[fee-and-featured-payment-dropoff-2026-12.md](fee-and-featured-payment-dropoff-2026-12.md) records the owner's decision of
2026-12-12 not to offer sellers a free path, and not to say in the reminders that one exists. The owner has now asked for this
on 2026-12-21, so that decision is superseded for the reminders and the doc says so. What the earlier doc warned about still
holds and is not tested: once the reminders say an ad goes live without payment, some sellers will wait rather than pay.
Measured so far, ads released by staff got fewer enquiries than Featured ads and about the same as fee-only ads, so the waiting
route costs less than it looks, but the fee line (₹99) is the revenue at risk. Measure after a fortnight (section "Measure").

## Settings (admin, Settings, Plans, "Unpaid ads")

Stored in one row, `UnpaidAdReleaseSetting` (singleton), read live by the hourly jobs. Limits are checked on the server and in the
form (`packages/types/src/unpaidAdRelease.ts`).

| Setting | Default | Limits |
|---|---|---|
| Send payment nudges | on | |
| First, second, third nudge: hours after the ad is saved | 3, 24, 72 (what runs today) | first 1 or more, each at least 6 hours after the one before, last within 168 (7 days) |
| Put unpaid ads live automatically | **off** | |
| Hours before it goes live | 72 | 24 to 720 |
| Include ads saved at Preview that the seller never posted | **off** | |

The server also keeps `autoReleaseFrom`: the moment automatic release was last switched on. Only ads saved after it are
released, so turning it on never puts the ads already waiting live in one go. Those stay with the bulk tool.

## What the server does

- **Nudges** (`PendingCheckoutReminderJob`, hourly at :20, 09:00 to 21:00 only): the three hours come from the settings instead
  of being fixed. A nudge still only follows the one before it that reached the seller, and stops when the ad is paid,
  released, deleted, flagged, marked sold, or the seller posted a different ad. Ads older than 7 days get none.
- **When automatic release is on, the email and push copy say so**: "If you do not pay, we will put it live on <date>."
  It states the date that applies to that ad. The WhatsApp templates are approved by Meta as status-only and are unchanged, so
  they do not mention it.
- **Release** (`UnpaidAdAutoReleaseJob`, hourly at :40, 09:00 to 21:00 only, India only because the US has no payments): an ad
  goes live when it is still waiting for payment, active and approved, its owner's account is not deleted, it was saved
  at least the set hours ago and after `autoReleaseFrom`, the seller opened no payment window in the last 30 minutes, and the
  seller has not posted another ad since. Preview-only ads need the include switch. At most 50 ads a run; beyond 5 in a run
  the Facebook Page post is skipped, as in the bulk tool.
- It uses the same publish step as staff, closes the seller's open unpaid order, writes an ad history row
  `published_automatically` (actor type `system`; staff releases stay `published_by_staff`), records the live page view as
  `by=auto`, and sends the seller the existing "your ad is live" email or WhatsApp. A payment the seller completes after
  that is still honoured by the webhook.

## Not done, not verified

- US not deployed: it has not run the migration, and the jobs would do nothing there.
- The admin screen has not been checked signed in.
- Not tried against real ads. Unit tests cover the settings limits, the nudge schedule and the release rules.
- The Awaiting payment tab does not yet show when an ad will go live.
- Nothing yet shows the seller the go-live date on the Preview or My listings screens, only in the nudges.

## Measure (two weeks after switching it on)

Paid fee and Featured purchases per ad posted, against the fortnight before; the share of released ads that were paid before the
deadline; enquiries per ad for auto-released ads against paid ones; seller complaints. If fee payments fall by more than the
enquiries and later Featured sales recover, turn it off in the same screen.

## Switched on in India (2026-12-23)

**On since 2026-12-23 14:49 IST**, at the owner's word, ahead of the review planned for 2027-01-04: 72 hours, ads saved at Preview left out, nudges at
3, 24 and 72 hours as before. Written straight to the settings row (there was none, so the defaults were in use), with the same values the
admin form saves. To undo: Admin, Settings, Plans, "Unpaid ads", untick automatic release.

- **Why now:** staff releases stopped after 21 Dec, and "Post ad success" in Google Ads fell with them
  ([figures](fee-and-featured-payment-dropoff-2026-12.md)).
- **First release:** 26 Dec from 15:40 IST at the earliest. No ad has been released by the job yet.
- **Not covered** (Preview ads were added on 2026-12-30, below)**:** the 71 ads already waiting (13 posted, 58 stopped at Preview), which need releasing by hand. With Preview ads left out, most unpaid ads
  still stay off the site.
- **Released by hand 2026-12-23, about 14:50 to 15:00 IST:** the 11 ads saved on 19 Dec (5 posted, 6 at Preview), then the 9 posted ones saved from 20 to 23 Dec, through admin Listings, at the owner's word.
- **Released by hand 2026-12-24, about 10:40 IST:** the 10 ads left at Preview for over 72 hours (saved 20 Dec to 21 Dec 00:29), at the owner's word.
- **Released by hand 2026-12-24, about 10:50 IST:** 15 more ads left at Preview, saved 21 Dec (12:56 to 23:51), a few hours before their 72 hours, at the owner's word. Held back: the Bagnan plot (same owner, price, size and map position as an ad already live; deleted the same day at the owner's word) and the [TEST] ad.
- **Released by hand 2026-12-26, about 09:00 IST:** 20 of the 23 ads left at Preview for over 72 hours (saved 22 Dec to 23 Dec 01:39), through admin Listings, at the owner's word. Held back: the [TEST] ad (removed from the site the same morning), a second copy of a T. Dasarahalli house by the same seller, and a plot titled Kalaburagi but pinned in Bengaluru.
- **Baseline for the comparison:** 29% of ads saved by Google Ads visitors on 19 to 22 Dec were paid for. Compare around 2027-01-06.

## Preview ads included in India (2026-12-30)

The owner ticked "Also release ads saved at Preview that the seller never posted" in admin and reported it saved on 2026-12-30. The
saved row was not checked from the session that wrote this. No code change or deploy.

- **Covers:** Preview ads saved since `autoReleaseFrom` (2026-12-23 14:49 IST, unchanged as long as automatic release itself was not
  switched off and on), once 72 hours old. Those already past 72 hours start going live at the next hourly run, up to 50 a run.
- **Still by hand:** Preview ads saved before 2026-12-23 14:49 IST.
- **Sellers:** the email and push nudges now give the go-live date for Preview ads too. Ads already past 72 hours may go live without
  their seller having seen a date.
- **Risk:** nobody looks at these ads first. The batches released by hand held back a test ad, duplicates and a plot pinned in the wrong
  city; the job only skips an ad whose seller has published another since saving it, and does not check the location.
- **Comparison:** the review around 2027-01-06 now spans two rules, so split ads saved before and after this change.
- **Released by hand 2026-12-30, between about 09:00 and 09:35 IST:** the owner reported publishing the waiting Preview ads through admin
  Listings, before the 09:40 run. How many, which ones and whether any were held back were not given, and production was not checked.
  Leave these out when counting what the job released: their history says `published_by_staff`, the job's says `published_automatically`.
