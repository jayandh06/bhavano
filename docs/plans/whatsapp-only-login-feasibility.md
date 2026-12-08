# WhatsApp-only login for India and the US: feasibility (2026-12-02)

Question: make the mobile number the only way to sign in, with the code sent only on WhatsApp, in India and the US.

## How login works today
- **India:** phone code, WhatsApp first and SMS as the fallback (`docs/plans/whatsapp-otp-primary-sms-fallback.md`; `OTP_DEFAULT_CHANNEL`),
  plus Google, Apple and email. Sent through Meta's Cloud API directly (`docs/plans/whatsapp-direct-meta-transport.md`).
- **Admin switches that already exist** (admin site, Login methods; `packages/types/src/loginSettings.ts`):
  `emailLogin` = `all` | `existing_only` | `existing_no_phone` | `off` (closes Google / Apple), and `phoneRequirement` =
  `off` | `ask` | `required` for accounts with no number. `existing_no_phone` is the built migration: such an account must add
  and verify a number, after which Google / Apple are refused for it. The login screens read these from the public
  `GET /auth/login-methods`, so changing them needs no app release.
- **US:** no phone login at all. `phoneOtpAvailable: false`, `phoneLoginPrimary: false`. Sign-in is Google, Apple, email.
  `docker-compose.us.yml` deliberately leaves out MSG91 and WhatsApp, so the US server cannot send a code today.
- A test account (`TEST_OTP_PHONE` / `TEST_OTP_CODE`) sends nothing and uses a fixed code, for App Review.

## India
- **Mobile only, WhatsApp first, SMS kept:** feasible today, no code. Set `emailLogin` to `existing_no_phone` (migrates
  accounts that have no number), then `off` once they are moved. Phone-only login does not need Sign in with Apple (App Review
  4.8 applies to apps offering third-party sign-in).
- **WhatsApp only, SMS removed:** a small code change (drop the fallback in `AuthService.sendOtp` and the "Send the code by
  SMS instead" link on web and app) plus a deploy and an app build. Not recommended: on 2026-11-17 no WhatsApp message
  reached any phone for about a day while Meta accepted every send, and the doc notes WhatsApp can accept a message the user never
  sees. With no fallback every login would have been down. People without WhatsApp could not sign in.
- Unknown from here: the sender's current Meta messaging limit (display name was pending review on 2026-11-18), and daily
  code volume against it.

## United States
- **WhatsApp only:** a build, not a switch: turn on US phone codes (`phoneOtpAvailable`, phone-first screens), give the US server
  the Meta keys and webhook, a US-ready template, test purchases of the flow, plus move existing Google / Apple accounts.
  The sender would be the Indian +91 number.
- **Reach:** Pew's 2025 survey puts WhatsApp use among US adults at about 32% (23% in 2021), so most would be unable to sign in.
  The plan for the US stays email, Google and Apple first (`docs/plans/us-market-expansion.md`); a US phone code would use
  SMS (Twilio, with 10DLC registration).
- **Cost:** the US is not an authentication-international market, so US recipients are billed the US authentication rate
  (about $0.0034 a message on the cards third parties quote; confirm in Meta's rate card). India recipients are billed the
  domestic rate (about ₹0.11).

## Built 2026-12-02: a US sign-in code on WhatsApp (Google, Apple and email stay open)
Decided with the owner: **WhatsApp only first, SMS later**, sent from the existing +91 number and its approved `whatsapp_otp` template. Because WhatsApp
reaches about a third of US adults, Google / Apple / email stay open; closing them waits for an SMS service.

- **Market:** `otpChannels` in `packages/types/src/market.ts` (India `["whatsapp","sms"]`, US `["whatsapp"]`). `GET /auth/login-methods` now also returns
  `phoneCodeChannels`: India's list as before; elsewhere a channel counts only once the server can send by it, so the US answers `[]` until
  `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` are set on the US server.
- **Server:** `Msg91Provider.sendWhatsappOtp` sends straight to Meta outside India (template `WHATSAPP_OTP_TEMPLATE_NAME`, default `whatsapp_otp`; the code is
  the body variable and the copy-code button). `AuthService.sendOtp` refuses `sms` where it is not an allowed channel (400), ignores `OTP_DEFAULT_CHANNEL`, and where
  WhatsApp is the only channel answers 503 "The number needs WhatsApp" instead of falling back to the India SMS provider (which the US does not have; before this
  the US site's phone button ended in an error). India's path is unchanged.
- **Abuse cap:** `OTP_UNVERIFIED_DAILY_CAP` (US compose default 100; unset elsewhere = none) refuses new codes once that many unused codes were asked for in
  24 hours. Each costs a WhatsApp message on a number whose allowance of new recipients each day is shared with India's messages. The App Review test account is
  exempt.
- **Screens:** the website and the app read `phoneCodeChannels`; the phone option shows only when it is non-empty, the SMS wording and "send by SMS instead" only
  when `sms` is in it, and a WhatsApp-only market says the number needs WhatsApp. Until the server answers, India shows what it always showed and other markets
  show no phone option. The website works at once; the app needs a new build (older US builds never showed the option).
- **Not built:** US SMS (a provider account, sender registration and consent wording, all the owner's), per-number limits, closing Google / Apple / email in the US,
  and any change to the prompts that ask for a phone number (`phoneOtpAvailable` stays false in the US).

### Switched on 2026-12-02
PRs 141 and 142 deployed to the US (`sha-1dc89f09`). With the owner's approval, `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` were copied from India's `.env` to the US `.env`
host to host without being printed (the earlier file is `.env.bak-before-whatsapp`) and `bff` recreated. From the US server Meta reports the number `CONNECTED`, `CLOUD_API`, quality
GREEN; `login-methods` offers `["whatsapp"]` and the live `/us` login dialog shows the WhatsApp option. A test send of `whatsapp_otp` from the US server (a dummy code, to the owner's Indian number) arrived, so the US keys, sender and template work. Delivery to a US number and a real sign-in on the US screen are still untested.

### To switch it on (owner-approved steps, after the deploy)
1. Put `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` from India's `.env` into the US `.env` (host to host, never printed), then recreate the US `bff`.
2. Sign in on the US site with a real WhatsApp number and confirm the code arrives. Delivery reports for US sends go to India's webhook, which ignores them.
3. Watch Meta's messaging limit for the number; lower `OTP_UNVERIFIED_DAILY_CAP` if needed.
Rollback: remove the two values and recreate; the option disappears from the site and app.

## Recommendation
1. India: move to mobile-only login with the existing switches and keep SMS as the safety net.
2. US: keep email, Google and Apple; the WhatsApp code is built as an extra (above); add SMS before closing anything.

## Sources
- Meta: authentication-international rates (US not listed; eligibility rules).
- Pew Research Center, Americans' Social Media Use 2025 (WhatsApp 32%).
- Authgear and WATI rate summaries for India and US authentication rates (third-party; check Meta's card).
