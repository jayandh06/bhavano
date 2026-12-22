# Email bounce suppression

Status: live on India and US since 2026-12-06. The first working scan (22:47 IST, after IMAP was turned on for the
mailbox) read 102 reports, 53 failed deliveries, and recorded 15 addresses on each stack. Both stacks read the same
support mailbox, so both block the same addresses.

Since 2026-12-21 the code also accepts bounce reports from Amazon SES by webhook, for when app mail moves off Zoho (not switched
yet): [transactional-email-provider.md](transactional-email-provider.md). The scan below stays in use after that move.

## Problem

The bff sends account email (welcome, saved-search alerts, reminders, moderation notices) through
Zoho SMTP from support@bhavano.com. On 2026-12-06 the support mailbox held 26 bounce reports, all
for app email:

- Most were full Gmail inboxes (`452 4.2.2`), led by one saved-search subscriber whose alerts kept
  bouncing day after day.
- Three addresses can never receive mail: a `gamil.com` typo, a malformed Gmail address, and a
  `@example.com` test account.

The app had no idea: SMTP accepts the message and the failure only comes back later as a report
from mailer-daemon. Repeatedly mailing dead or full inboxes hurts bhavano.com's sender reputation
for everyone else's mail, and Zoho Mail's SMTP has a daily cap these sends waste.

## Design

- **Storage: the existing `SuppressionEntry` table.** No migration. Bounce rows have
  `channel = email`, `value` = lowercased address, and a `reason` that starts with
  `email bounce:` (e.g. `email bounce: temporary (452 4.2.2)`). That prefix keeps them apart from
  outreach opt-outs and DND rows, which never stop account email: an outreach opt-out is about cold
  messages, not alerts a registered user asked for.
- **Permanent (5xx, except the cases listed under "Reading bounces") bounces never expire. Temporary (4xx) bounces block for 30 days** from the
  latest bounce (`createdAt` is moved forward on each new one), then the address is tried again.
- **Reading bounces: `EmailBounceJob`, hourly at :17 UTC (:47 IST; the servers run on UTC).** Opens INBOX of the sending mailbox over
  IMAP *read-only* (nothing is marked read, moved or deleted), fetches messages from
  `mailer-daemon` since 30 days ago on the first run after a start and 3 days ago after that, and
  parses each with `parseBounce`. Each run is idempotent, so the overlap is harmless.
  - `decodedMessageText` appends any base64/quoted-printable MIME parts decoded, so the parser sees
    the report whatever transfer encoding the sender used.
  - Only `Action: failed` counts; `delayed` is a warning (Zoho retries for days and sends a final
    `failed` report if it gives up).
  - Zoho writes `Status: 452` rather than RFC 3464's `4.2.2`; both are handled.
  - Addresses on bhavano.com are ignored.
  - Failures caused by our own sending address (`5.1.7`, `5.1.8`, e.g. Zoho's `554 5.1.8 Sender Address Blocked`) are
    not recorded, and policy refusals (`5.7.x`) count as temporary (30 days). Added 2026-12-21, see the incident below.
  - A permanent bounce replaces a temporary row; nothing replaces a permanent row or a non-bounce
    row.
- **Sending: `EmailProvider.send` checks the table** and skips (returns `false`, logs) an address
  whose bounce still applies. The check fails open: if the lookup errors, the mail goes out.
- **Verification codes ignore bounces** (`ignoreBounces: true`): the person is waiting for the code,
  maybe having just emptied their inbox. **A successful verification deletes the bounce row** — the
  code arrived, so the inbox works.

## Configuration

| Variable | Default | |
| --- | --- | --- |
| `IMAP_HOST` | `SMTP_HOST` with `smtp.` → `imap.`, only when it is `smtp.zoho.*` | e.g. `imap.zoho.in` |
| `IMAP_PORT` | `993` | implicit TLS |
| `IMAP_USER` / `IMAP_PASS` | `SMTP_USER` / `SMTP_PASS`, only when `SMTP_HOST` is `smtp.zoho.*` | a Zoho app password works for both |
| `EMAIL_BOUNCE_SCAN_ENABLED` | on | `false` turns the scan off |

IMAP access must be enabled for the mailbox (Zoho Mail → Settings → Mail accounts → IMAP Access; turned on
2026-12-06, Auto-expunge left off). If it is not, the job logs `Bounce scan failed (will retry next hour): Command failed
— login rejected — You are yet to enable IMAP for your account` and sending is unaffected.

Every run logs one line: `Bounce scan of <mailbox> on <host> (last N days): R report(s), F failed recipient(s), C row(s)
changed`, so a quiet scan is distinguishable from one that did not run. The bff log is in the `bff_logs` Docker volume
and in Loki (`{service_name="bff"} |~ "EmailBounceJob"`).

## Incident 2026-12-21: Zoho blocked our sending address

- **Timeline (IST).** The mailbox sends roughly 60 to 95 app emails a day for India. Between about 15:50 and 16:45 three outreach
  batches went through the same Zoho login: 10 builder invitations, 33 US agent emails (8 bounced) and a test plus one refused
  library pitch. Zoho first refused a send at about 16:24 (`550 5.4.6 Unusual sending activity detected`). `554 5.1.8 Sender Address
  Blocked` reports followed at 16:46 (two) and 17:45 (one), all retries of mail queued earlier.
- **Cause.** Most likely the outreach batches; no block report predates them. Zoho has not confirmed a reason.
- **Impact.** The India app logged 7 refused sends to 5 people from 17:20 to 18:20, 4 of them verification codes (2 people). No app
  email had been accepted since 16:20 when checked at 18:32.
- **State at 18:32.** A test from support@ was accepted at 18:31 and arrived, but at a mailbox in the same Zoho organisation, so
  outside delivery was still unproven. The Admin Console's Blocked Accounts list was empty even while mail was being refused, so it
  is no evidence. Zoho's refusal text points to https://mail.zoho.com/UnblockMe, opened as the blocked mailbox (support@ is an
  address of the info@ mailbox).
- **Zoho's reason.** Its "Email Outgoing Blocked" notice to info@ (17:59 IST) says the sending rate exceeded the allowed limit, and
  recommends ZeptoMail for welcome and OTP mail. The same notice came on 12 October 2026.
- **Recovery.** Two more sends were refused at 18:44 and 18:47. The owner reported unblocking it from Zoho's page by 18:52, and
  Zoho accepted the next app email, a welcome, at 19:14.
- **Where to look.** App logs are files in `/app/apps/bff/logs`, not `docker logs`: search those for `Failed to send email`.
- **Side effect.** The scan turned the two 16:46 addresses, previously temporary bounces, into permanent ones; an upgraded row keeps
  its older `createdAt`, so that date is not the date of the block. It also stored 7 US agents refused with `550 5.7.1` and one with
  a bare `554`, all caused by a malformed From header in a one-off script. The rows are in both databases. The code change above
  stops new ones (the 17:45 report was correctly ignored) but does not remove these.
- **Cleanup (2026-12-21, owner approved).** The two customers' rows in the India database were set back to
  `email bounce: temporary (452 4.2.2)`, their real state (full Gmail inboxes), so mail resumes about 19 and 20 January 2027. Their
  US rows were left: neither has a US account, and the old US scan would change them back. The 8 US agent rows are unchanged.
- **Deployed.** India bff `sha-8b961e02` on 2026-12-21, about 17:04 IST, health check passing. Not on the US: its bff is several
  features and four migrations behind, so it still stores such bounces until its next release.
- **Policy.** Zoho Mail's usage policy excludes bulk, marketing and automated/transactional mail, so this can recur at
  normal volume. Moving app mail to a transactional provider is now the recommended fix (prepared in
  [transactional-email-provider.md](transactional-email-provider.md), needs the owner's choice of provider). Until then, do not send outreach batches through this login.

## Rejected alternatives

- **Moving to a transactional provider with bounce webhooks (ZeptoMail, SES).** The right long-term
  answer if volume grows (recommended since the 2026-12-21 incident above), but a new vendor, DNS changes and new credentials for a problem a mailbox
  scan solves today.
- **A new `EmailBounce` table.** `SuppressionEntry` already has the shape (unique value, channel,
  reason, timestamp) and is what outreach checks; a second table would mean two places to look.
- **Deleting or moving bounce reports after reading.** Keeping the scan read-only means it can
  never lose mail support wants to see.

## Caveats

- An address that bounced temporarily and was then fixed waits out the 30 days unless the user
  re-verifies it in the app.
- One `value` row per address: if an address already has an outreach opt-out row, a bounce is not
  recorded on top of it (account email to it keeps going out). Rare enough to accept.

## Dropped connection crashed the API (fixed 2026-12-12)

On 2026-12-12 at 04:17 UTC, Zoho closed the connection while the US scan was logging in, and the whole US API restarted.
ImapFlow reports a dropped connection twice: the call in progress rejects (which `run` already caught), and the client emits an
`error` event. Nothing listened for the event, and Node ends the process on an unhandled one. `readBounces` now listens for it,
so only that scan fails, and the next hour tries again. Reproduced against a fake IMAP server that hangs up during login, opening
the mailbox, search and fetch: no crash and no hang at any of them.
Deployed 2026-12-12 to India, then the US: `bff` only, `sha-71e8684e` (PR 295).
