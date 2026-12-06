# Email bounce suppression

Status: implemented (2026-12-06), branch `email-bounce-suppression`.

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
- **Permanent (5xx) bounces never expire. Temporary (4xx) bounces block for 30 days** from the
  latest bounce (`createdAt` is moved forward on each new one), then the address is tried again.
- **Reading bounces: `EmailBounceJob`, hourly at :17.** Opens INBOX of the sending mailbox over
  IMAP *read-only* (nothing is marked read, moved or deleted), fetches messages from
  `mailer-daemon` since 30 days ago on the first run after a start and 3 days ago after that, and
  parses each with `parseBounce`. Each run is idempotent, so the overlap is harmless.
  - `decodedMessageText` appends any base64/quoted-printable MIME parts decoded, so the parser sees
    the report whatever transfer encoding the sender used.
  - Only `Action: failed` counts; `delayed` is a warning (Zoho retries for days and sends a final
    `failed` report if it gives up).
  - Zoho writes `Status: 452` rather than RFC 3464's `4.2.2`; both are handled.
  - Addresses on bhavano.com are ignored.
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
| `IMAP_HOST` | `SMTP_HOST` with `smtp.` → `imap.` | e.g. `imap.zoho.in` |
| `IMAP_PORT` | `993` | implicit TLS |
| `IMAP_USER` / `IMAP_PASS` | `SMTP_USER` / `SMTP_PASS` | a Zoho app password works for both |
| `EMAIL_BOUNCE_SCAN_ENABLED` | on | `false` turns the scan off |

IMAP access must be enabled for the mailbox (Zoho Mail → Settings → Mail Accounts → IMAP). If it is
not, the job logs `Bounce scan failed (will retry next hour)` each hour and sending is unaffected.

## Rejected alternatives

- **Moving to a transactional provider with bounce webhooks (ZeptoMail, SES).** The right long-term
  answer if volume grows, but a new vendor, DNS changes and new credentials for a problem a mailbox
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
