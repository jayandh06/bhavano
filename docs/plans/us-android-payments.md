# US payments in the Android app: Razorpay under Google's alternative billing

## Status: proposed 2026-11-29, nothing built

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
