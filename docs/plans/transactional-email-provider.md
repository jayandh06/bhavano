# Moving app email to a transactional provider

Status (2026-12-21): code live on India (bff `sha-0ffd837d`, 21:08 IST) and **still sending through Zoho**; not on the US. Provider
**not chosen by the owner yet**. No account, DNS record, credential or production `.env` has been changed and no SES email was sent. Background: the Zoho block of 2026-12-21 in
[email-bounce-suppression.md](email-bounce-suppression.md).

## Recommendation: Amazon SES, in the India AWS account (`ap-south-1`), for both stacks

The deciding point is what each provider allows, not price. The app sends more than receipts: boost promotions
(`boost-promotion`, `boost-promotion-offer`), "your ad is waiting" reminders and saved-search alerts. ZeptoMail's terms allow
only transactional mail and rule out promotional mail, so moving there would keep the risk that caused this move. SES
allows both, provided recipients asked for the mail.

| | ZeptoMail (now "Zoho CPaaS") | Amazon SES |
| --- | --- | --- |
| Price | ₹150 per 10,000 emails + tax, valid 6 months, first credit free | $0.16 per 1,000 (Essentials, the default for new use), $0.12 per GB of attachments, no monthly fee |
| Our cost (about 2,900 a month) | about 2 credits per 6 months: ₹300 | about $0.50 a month |
| Promotional mail | Not allowed | Allowed to people who asked for it |
| Cold outreach | Not allowed (scraped addresses and no proof of permission are named) | Not allowed ("only addresses that specifically requested your mail") |
| Limits | Bounces under 5%, complaints under 0.1%, or the account may be closed without notice | Review at 5% bounces or 0.1% complaints; may pause at 10% or 0.5% |
| India and US | Email in all regions; one SMTP host documented, `smtp.zeptomail.com` | Mumbai and N. Virginia, where the two stacks already run; one region can serve both |
| Domain setup | DKIM TXT + bounce CNAME, no SPF record | 3 DKIM CNAMEs, plus MX and TXT on a bounce subdomain |
| SMTP | 465/587, user `emailapikey`, 15 MB | 465/587, credentials per region, 40 MB |
| Bounce webhook | HMAC-signed; the exact payload is not published | SNS over HTTPS, signed, fully documented |
| Before sending | Account review not documented | New regions start in a sandbox (200 a day, verified recipients only); AWS answers a request within 96 hours |

ZeptoMail is simpler to set up and would be fine if the promotional emails were dropped. Using it needs a webhook reader for its
format, which is not built. Its SMTP would work with this code today.

Prices and terms were read on 2026-12-21: [ZeptoMail pricing](https://www.zoho.com/cpaas/pricing.html),
[ZeptoMail terms](https://www.zoho.com/zeptomail/terms.html), [SES pricing](https://aws.amazon.com/ses/pricing/),
[SES enforcement FAQ](https://docs.aws.amazon.com/ses/latest/dg/faqs-enforcement.html),
[SES production access](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html). SNS delivery of the reports
falls in its free tier (100,000 HTTPS deliveries a month, [SNS FAQ](https://aws.amazon.com/sns/faqs/)).

**One SES setup for both stacks.** The US sends almost nothing, and both send as `support@bhavano.com`. One setup means one
approval and one set of DNS records. Each stack gets its own SMTP credentials and its own subscription to the reports, so both keep
blocking the same addresses, as they do now. The cost is that an SES pause would hit both. A US setup in `us-east-1` can be
added later with the same variables; it needs its own DKIM records and a different bounce subdomain.

## What the code does

- **Provider = `SMTP_*`.** `EmailProvider` has no Zoho-specific sending code. On any port but 465 it refuses to log in without
  STARTTLS. Empty values from docker compose count as unset.
- **Replies.** The From address stays `support@bhavano.com` and the domain's MX stays at Zoho, so replies reach the support inbox.
  `SMTP_REPLY_TO` is only for the day the From address changes.
- **Bounces and complaints: `POST /webhooks/ses`** (`ses-webhook.controller.ts`). SES publishes to an SNS topic, SNS posts here.
  A message counts only if SNS signed it and its topic is in `SES_SNS_TOPIC_ARNS`. The subscription confirms itself. If the
  row cannot be saved the answer is 500 and SNS retries.
  - Same table and rules as the mailbox scan (`EmailBounceJob.record`, `bounceKindFor`): permanent blocks for good, temporary for
    30 days, sender faults are ignored, policy refusals are temporary. Auto-replies and "message too large / content / attachment
    rejected" are ignored.
  - The status comes from `status`, or from `diagnosticCode` when that is missing or a generic x.0.0, so a policy refusal or a
    fault of ours is not taken for a dead address.
  - A spam complaint blocks account mail for good (`email bounce: permanent (spam complaint)`). It also stops verification codes,
    with a message to use another address or contact support, because SES accepts such mail and drops it. To lift it when someone
    asks: remove the address from the SES account suppression list, and delete its `SuppressionEntry` row on both stacks.
- **The hourly mailbox scan stays.** Mail sent by hand or by one-off scripts from the Zoho mailbox still bounces to it. IMAP settings
  are now derived from `SMTP_*` only while `SMTP_HOST` is `smtp.zoho.*`, so **`IMAP_*` must be set at the cut-over** or the
  scan stops (it logs `no mailbox to read`).
- **Cold outreach has its own account, `OUTREACH_SMTP_*`, and is off without one.** This changes behaviour on deploy, before any
  provider switch: the claim-your-listing email in `outreach.service.ts` goes to scraped addresses, which Zoho, ZeptoMail and SES
  all forbid. It no longer uses the account that carries verification codes. The WhatsApp half of that flow is unchanged, and a
  skipped email writes no "failed" row. If the outreach account is a Zoho mailbox, the scan reads its bounces too.

| Variable | Value for SES |
| --- | --- |
| `SMTP_HOST` / `SMTP_PORT` | `email-smtp.ap-south-1.amazonaws.com` / `587` |
| `SMTP_USER` / `SMTP_PASS` | SES SMTP credentials, one pair per stack (not an AWS access key pair as-is) |
| `SMTP_FROM` | unchanged: `"Bhavano <support@bhavano.com>"` |
| `IMAP_HOST` / `IMAP_USER` / `IMAP_PASS` | today's Zoho values: `SMTP_HOST` with `smtp.` → `imap.`, `SMTP_USER`, `SMTP_PASS` |
| `SES_SNS_TOPIC_ARNS` | the topic's ARN (comma-separated if several) |

## DNS records (Cloudflare, all "DNS only")

Checked 2026-12-21: apex SPF is `v=spf1 include:zohomail.com ~all`, MX is Zoho, there is no `_dmarc` record, and `bounce` is unused.

| Type | Name | Value |
| --- | --- | --- |
| CNAME × 3 | `<token>._domainkey` | copy each from the SES console (`<token>.dkim.….amazonses.com`) |
| MX | `bounce` | `feedback-smtp.ap-south-1.amazonses.com`, priority 10 (the only MX on that name) |
| TXT | `bounce` | `v=spf1 include:amazonses.com ~all` |
| TXT | `_dmarc` | `v=DMARC1; p=none;` |

Do not change the apex MX or SPF. Both SPF (through `bounce.bhavano.com`) and DKIM then line up with the From domain. `p=none` only
declares a policy and blocks nothing; tighten it later, after confirming that Zoho also signs with DKIM (no key was found at its
two usual selectors, so check Zoho Mail admin → Domains → DKIM).

## Steps

### A. Owner, ahead of time (nothing switches)

1. Approve SES, then in the India AWS account, region `ap-south-1`, SES → Identities → create `bhavano.com` with Easy DKIM (2048) and
   custom MAIL FROM `bounce.bhavano.com` (on MX failure: use the default domain). Add the DNS records above.
2. Request production access: type **Marketing** if boost promotions stay, website `https://www.bhavano.com`. Describe it plainly:
   account mail, alerts and offers to registered users, bounces and complaints handled automatically, no purchased lists.
3. SES → account suppression list: complaints only. With bounces on it, SES would silently drop a verification code to someone who
   has fixed their inbox; the app keeps its own bounce list and lets codes through.
4. Create SMTP credentials twice (India, US). Create a standard SNS topic `bhavano-ses-feedback` in `ap-south-1`, and set it for
   Bounce and Complaint on the identity. Leave email feedback forwarding on: those copies land in the support inbox, where the scan
   reads them, a second path while the webhook is new.

### B. Deploy the code, still on Zoho

5. Deploy `bff` to India with `SES_SNS_TOPIC_ARNS` set in `.env`. The US `bff` is several features and four migrations behind, so its
   cut-over waits for its next normal release.
6. Subscribe `https://api.bhavano.com/webhooks/ses` to the topic (HTTPS, raw message delivery **off**), and
   `https://api.us.bhavano.com/webhooks/ses` once the US is deployed. Each should turn "Confirmed" by itself and log `Confirmed the
   SNS subscription`. If it was added before the variable was live, use "Request confirmation".

### C. Cut over (after production access), one stack at a time, India first

7. On the host: `cp .env .env.before-ses`, then set the variables in the table above, `IMAP_*` included.
8. Recreate only the API: `docker compose -f docker-compose.prod.yml up -d --no-build bff`
   (US: `docker compose -p bhavano-us -f docker-compose.us.yml --env-file .env up -d --no-build bff`).
9. Check, with the owner's OK to send:
   - Request an email verification code to a Gmail address. In "Show original", SPF, DKIM and DMARC pass; reply, and it arrives in
     the support inbox.
   - Submit the Contact Us form: it is mail from support@ to support@, now arriving from outside, so confirm Zoho does not file it
     as spam.
   - Send one message to `bounce@simulator.amazonses.com` and one to `complaint@simulator.amazonses.com` from the SES console. The log
     shows `SES report … 1 failed recipient(s)`.
   - At the next :17, the log shows `Bounce scan of support@bhavano.com …`.
   - Sign in with Apple "hide my email" users: confirm `bhavano.com` is still a verified email source in the Apple developer portal,
     and add `bounce.bhavano.com` if Apple asks for the return-path domain.
10. Watch SES → Reputation metrics daily for a week. Then email feedback forwarding can be turned off.

### Rollback (about a minute)

`cp .env.before-ses .env` and repeat step 8. Mail goes through Zoho again, if Zoho is accepting it. Leave the DNS records, topic and
subscription: they do nothing on their own, and late SES bounces still get recorded. The code does not need rolling back.

## Outreach

No provider here accepts cold email, so it stays off account mail entirely. Options, for the owner to decide: leave it off and use
WhatsApp or phone (the default now), or a separate mailbox on a separate domain, used by hand in small numbers. A separate domain
matters because a complaint against `bhavano.com` affects every customer email. One-off scripts must not use the SES
credentials or the support mailbox.

## Tests

Unit tests cover the provider settings, the outreach separation, the mailbox choice and the SES rules. The webhook test posts signed
messages over real HTTP to a Nest app set up as in `main.ts`, including forged, foreign-topic and oversized ones.
Checked on India after the deploy: Zoho SMTP and IMAP logins work, `/webhooks/ses` refuses an unsigned message (403), and the bff
container reaches `email-smtp.ap-south-1.amazonaws.com:587`.
**Not verified:** a real SES send, a real SNS delivery, and reaching port 587 from the US host. Steps 6 and 9 cover them.

## Rejected

- **ZeptoMail**: see above.
- **The SES API instead of SMTP**: SMTP keeps one code path, and going back to Zoho stays an environment change.
- **Only the mailbox scan, using SES's forwarded reports**: works for bounces, but up to an hour late and it does not read complaints,
  which have the stricter limit.
- **The `sns-validator` package**: signature checking is about 20 lines on Node's `crypto`.

## Known gaps

- Promotional emails have no unsubscribe link or `List-Unsubscribe` header. Worth adding before volume grows, since complaints are
  what would get SES paused.
- An address that already has an outreach opt-out row is not given a bounce or complaint row on top of it (existing rule), so account
  mail to it continues. SES's own complaint list still covers complaints.
- Rows wrongly stored during the Zoho block: the two customers' rows on India were changed to temporary on 2026-12-21 with the owner's
  OK. The US database is unchanged and still has the eight agents marked undeliverable; changing them needs the owner's OK.
