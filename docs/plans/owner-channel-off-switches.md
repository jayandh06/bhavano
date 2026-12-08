# Owner on/off switches for WhatsApp, SMS and email

Status: **built 2026-12-08 (PR 243, `56524fcd`). India: bff (with the migration) and web deployed 2026-12-08 about 08:13 IST, `sha-56524fcd`.
US: bff deployed with the migration 2026-12-08 about 08:16 IST, `sha-56524fcd`; US web was not redeployed for this (it runs `9320965e`,
deployed minutes earlier for the listing-page layout, which predates this change; the US has no alert card, so nothing is missing). Admin not
redeployed on either stack (no admin change).** Extends [`owner-notification-channel-preferences.md`](owner-notification-channel-preferences.md)
(which listed "a way to switch a channel off entirely" as not built) and applies to the reminders in
[`unpublished-preview-reminder-sequence.md`](unpublished-preview-reminder-sequence.md). No URL or SEO change (Profile and Account are signed-in pages).

## What the owner sees

In the existing "How should we alert you?" card (web Profile, app Account tab), a new section **Messages about your ads** with an on/off
switch each for WhatsApp, SMS and Email. All start on. A switched-off channel is shown as "Switched off" in the first-channel list (and in the
Preview step's picker) and cannot be picked as first. App notifications have no switch here: the copy says to turn them off in the phone's settings.

**Every market (2026-12-08):** the card shows in India and the US. Where `MarketConfig.phoneAlerts` is off (US) it offers only the app and
email as first channel, an Email switch only, and the note "App notifications and email are free." (`ownerAlertChannelsFor`,
`switchableChannelsFor`, `ownerAlertNoteFor` in `@bhavano/types/ownerAlerts`). Before this the web card was hidden in the US and the app card
showed there with WhatsApp and SMS listed. Deployed to the US web 2026-12-08 (PR 248, `sha-92310ff8`); India's web did not need it (its card is unchanged).

## What a switch does

Stored as `OwnerAlertPreference.offChannels` (`String[]`, default empty; migration `20261208100000_owner_alert_off_channels`, additive).
`PUT /users/me/alert-preferences` takes `channels` and/or `offChannels`; either left out keeps what is stored, so released apps that send only
`channels` are unaffected. `GET` returns `offChannels` (absent on older servers, read as none).

A switched-off channel is never used for:

- **Owner alerts** (message, "interested", number revealed): `OwnerAlertsService.alert` passes over it and tries the next channel left on.
- **Reminders and nudges about the owner's ads**, through `NotificationsService.withChannelSwitches(userId, user)`, which blanks the email
  (email off) or phone (WhatsApp off) before sending, so each sender's existing fallback picks the next channel:
  unpublished-ad reminders (3 h / 24 h / 72 h), ad-posted reminder, Featured daily digest, listing expiry reminder, a liked-ad email,
  boost promotion (admin and automatic), and the Featured ending/ended email.

Not affected (account messages): login codes, payment receipts and activations, moderation (flagged / approved), welcome, the same-day
"your ad is live" confirmation, and seeker-side alerts (saved searches, requirements). The SMS switch matters only for owner alerts, the only
owner messages sent by SMS. The lookup fails open: if it errors, the message goes as before.

With email and WhatsApp both off and no app, an unpublished-ad reminder reaches nobody, writes no log row, and is re-checked hourly until the
ad ages out (cheap; no message is sent).

## Admin (2026-12-08)

The Admin user page shows "Switched off for alerts and reminders: WhatsApp, Email" (red) under "Alerts them by", or "none (WhatsApp, SMS and
email all on)". From `UserActivityDto.user.offChannels` (`AdminService.getUserActivity`). The Users list is unchanged.

## Not done / not verified

- Not clicked through in a browser or on a phone: no local database was available (Docker off). Covered by unit tests (bff) and typechecks
  (bff, web, admin, app).
- The app shows the switches only after the next store build; until then app users can use web Profile.
- The US app shows the corrected card after the next store build; released apps still list WhatsApp and SMS there.
