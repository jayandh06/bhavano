# US payments in the Android app: Razorpay under Google's alternative billing

## Status: ON in production since 2026-12-08 (`sha-a7d606c7`, PR 148)
`androidPaymentsEnabled` is `true` for the US and live on the US server (checked after deploy). The owner chose to merge and deploy on
2026-12-08 once Google accepted the server's key; the other checks below were **not** confirmed done at that point. Users get it only
with an Android release that carries the offers, but Featured nudges, reminders and pushes for US users started with the deploy.

- **2026-12-08:** from the US server, `voidedpurchases` answered 200 and `externalTransactions` 404 for a made-up id (authorised);
  the 401 is gone. Both financial grants (app-level and account-wide) are still in place.

**Originally required before merging (status 2026-12-08):**
- Google accepts the server's key. On 2026-12-03 `externalTransactions` and `voidedpurchases` both still answered `401 insufficient permissions`;
  selling now would miss the 24-hour reporting duty.
- `refund.processed` is added to the US Razorpay webhook (owner). **Done 2026-12-23.**
- Accountant confirms the reported amounts; the US privacy policy says sales are reported to Google (it does not yet).
- A licence-tester purchase works and is reported. There is no US test deployment and the US server holds live Razorpay keys, so agree how first.

**Merging and deploying also turns on, for US users:** Featured nudges, follow-ups, expiry reminders, the admin Boost message and the
"Feature your ad" push (both apps then sell), before any Android release carries the offers. The US refund page then names the Android app
(date moved to 3 December 2026; move it to the day it goes live).

The owner wants US payments on the website **and the Android app**. Part of [us-stripe-payments.md](us-stripe-payments.md) (Razorpay
chosen). The iPhone app stays without offers: Apple requires in-app "boosts" to use Apple's own purchases
([guideline 3.1.3(g)](https://developer.apple.com/app-store/review/guidelines/)). India does not change.

## What Google requires
From [the US programme page](https://support.google.com/googleplay/android-developer/answer/16497028) and the
[developer guides](https://developer.android.com/google/play/billing/alternative), read 2026-11-29:
- Enrol in **Alternative billing** in Play Console (Monetization settings) and opt the app in for the United States.
- Use Google's billing calls in the app: check availability, show Google's information dialog before a purchase, and get a
  **transaction token** for it.
- **Report every authorised US transaction to Google within 24 hours**, and refunds, through the Play Developer API
  (`applications/{package}/externalTransactions`), with a service account allowed to manage orders.
- Pay Google's service fee: 10% on the first US$1 million a year (other rates apply above it and to some purchases). Reporting and
  fees have applied since 1 October 2026.
- Customer support, a dispute process, and links for order history and refunds.

**Not stated:** whether paid listing promotion (Feature) counts as "digital content or services". **Ask Google before release.**

## As built (2026-11-30)
- **Switches** (`market.ts`): `androidPaymentsEnabled` (India on, US off) and `androidReportsToGoogle` (US on, India off).
  `appPaymentsEnabled` became `iosPaymentsEnabled`, independent of Android ([US iPhone payments](us-ios-payments.md)):
  Apple purchases go by it, and Featured messages need both apps to sell (`bothAppsSell`). The app reads
  `appMarket(id, platform)`.
- **App:** a local Expo module (`apps/mobile/modules/play-alternative-billing`, Billing Library 8.3.0) calls Google's
  alternative-billing-only steps: availability, information screen, token. `expo-iap` stays excluded on Android: version 6.0.2 has no
  calls for this programme. Every order goes through one function, which sends the token (`X-Google-Billing-Token`) and
  `X-App-Platform`; a cancelled notice shows nothing, any other failure stops the purchase.
- **No website pointers** on US Android: "complete payment" opens the in-app Plans checkout, and nothing says to buy credits on
  the website. So **contact credits cannot be bought in the US Android app** (it has no purchase screen for them).
- **Order history** gains "Refunds and support" (the refund policy page).
- **Server:** an app order is judged by `appSale`; US Android orders need the token, which is kept on the payment
  (migration `20261130150000_google_play_reporting`). After the Razorpay webhook marks it paid, the sale is reported to Google;
  `refund.processed` reports refunds (table `PaymentRefund`). Unsent reports retry every 10 minutes and log `OVERDUE` after 12 hours.
- **Reported amounts:** the whole price as pre-tax, tax 0, region US. **Confirm with the accountant.**
- **Not verified:** nothing has run against Google or on a phone. Google's guide names Billing Library 6.1+ or 6.2.1+ for these
  calls and later release notes list no removal; whether Featured ads qualify is still not stated by Google.

## To switch on
1. Enrol in alternative billing in Play Console for the US, and ask Google whether Featured ads, plans and credits qualify.
   - **Enrolled 2026-12-03:** account setup finished, monthly invoicing approved, and Bhavano is on **Alternative billing only** for the **United States**
     (owner accepted Google's terms). Subscription and order management addresses: `https://www.bhavano.com/us/purchases`. No other country is enrolled.
     Whether Featured ads, plans and credits qualify has still not been asked. Play lists India only under *user choice billing*; the India app takes
     Razorpay payments without that enrolment, which the owner should check.
   - **Service account (2026-12-03):** Google Play Android Developer API enabled in project `bhavano`; `bhavano-play-orders@bhavano.iam.gserviceaccount.com`
     created with no Cloud roles, invited in Play Console for Bhavano only (view app information, financial data, manage orders). Its key is
     `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` on the US server (base64; previous `.env` is `.env.bak-before-play-key`); the downloaded file was deleted. From the US server
     Google sign-in with the key works, but an `externalTransactions` request still answered `401 insufficient permissions` right after the invitation: check
     again later before relying on it. Step 2 below is done.
2. Create a service account with "Manage orders and subscriptions"; put its key file, base64 on one line, in
   `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` in the US server's `.env`.
3. In the Razorpay dashboard, add the `refund.processed` event to the US webhook.
4. Test on a build with `androidPaymentsEnabled: true` against a test deployment, with licence testers; check the report arrives.
5. Set it `true`, deploy the US, release the Android app.

## Choice: alternative billing only
Google also offers "user choice billing" (Google's screen offers Play or Razorpay). That needs every product set up in Play too.
**Recommendation: alternative billing only**, so one price list and one payment system.

## Owner's steps (Claude cannot)
1. Razorpay international payments approved; keys and webhook on the US server (see the website checklist).
2. Enrol in alternative billing in Play Console; ask Google whether Feature, plans and contact credits qualify.
3. Create the service account, give it the orders permission, and put its key on the US server. Never in chat or the repository.
4. Accountant: the pre-tax amount, tax amount and buyer's region to report for US sales.
5. Approve the [refund and delivery policy](refund-and-delivery-policy-draft.md).

## Work

| Area | Change |
|---|---|
| Market settings | Split `appPaymentsEnabled` into Android and iPhone. US: both off until release; India both on |
| App build | Include `expo-iap` on Android (it is excluded today). Version 6.0.2 has Google's billing-programme calls, so no native code of our own; confirm which calls Google now requires, as the guides describe older names |
| App purchase flow (US, Android) | Check availability, show Google's dialog, get the token, send it with the order, then open Razorpay. Any step failing stops the purchase |
| Database (both) | `Payment` gains the transaction token and when it was reported. Additive; India's rows stay empty |
| Server | Refuse a US app order without a token; after the Razorpay webhook marks it paid, report it to Google; retry until accepted, with an alert if a report nears 24 hours; report refunds |
| Screens | Feature, plans and credits show in the US Android app once its switch is on; order history and refund links |
| Tests | Reporting amounts and timing, retries, a refused order without a token, India unchanged |

## Risks
- **India:** one app serves both countries, so including Google's billing library changes the India app too (a billing permission,
  new native code). India's purchases keep using Razorpay as today; **check India's own Play payment rules** before the release, which
  this plan has not verified.
- Missing a 24-hour report breaks the programme's terms.
- Older installed apps stay without offers.

## Phases
| Phase | Work | Needs |
|---|---|---|
| 1 | Website payments on | Razorpay approval, keys, policy, terms, prices |
| 2 | Android code, switched off | Nothing |
| 3 | Test with licence testers on a test build | Enrolment, service account, Razorpay test keys |
| 4 | Release and switch the US Android app on | Google's answer on eligibility, accountant's tax answer |
