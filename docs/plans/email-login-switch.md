# Email login switch (2026-10-28)

## Why
Suspicion that people create throwaway email accounts and sign in with Google to collect owners' contact details (each new account gets free contact reveals). Data check on prod, last 30 days, real users:

| Signed up with | Users | Posted an ad | Revealed a contact | Messaged |
| --- | --- | --- | --- | --- |
| Phone only | 533 | 345 | 18 (3%) | 19 |
| Email only (Google / Apple, no phone) | 150 | 3 | 38 (25%) | 5 |
| Phone and email | 126 | 113 | 5 | 8 |

The ten email-only accounts with the most reveals each used exactly their full free allowance (5) with no ads and no messages. That pattern fits harvesting; it is not proof (some may be genuine seekers). Email-only sign-ups run at about 20 to 50 a week (`google_no_phone` in the weekly cut).

## What it does
A single setting, **Admin -> Settings -> Login methods** (`LoginSetting`, id `default`), with three modes (`@bhavano/types/loginSettings`):
- **all** (default, no change in behaviour): Google / Apple work as before.
- **existing_only**: someone who already has an account can still sign in with Google / Apple (including taking over a phone account whose email is verified); a **new** account cannot be created that way. Stops new throwaway accounts without locking out real returning users.
- **off**: Google / Apple closed to everyone. Buttons hidden. People who only ever signed in with email cannot log in until it is reopened.

Phone OTP is never affected. **Staff always get through** (an existing admin, or an address on `ADMIN_EMAILS`), because the admin app signs in with Google and closing it for everyone would lock the team out of the screen that reopens it.

## How
- Enforced in `AuthService.loginWithGoogle` / `loginWithApple` (`assertEmailLoginOpen`), before any account is created or touched. Refusal is a 403 with `code: EMAIL_LOGIN_DISABLED` and the message "Please sign in with your mobile number."
- A read failure of the setting falls back to **all** (a settings fault must not lock people out), same stance as the other settings.
- Public `GET /auth/login-methods` returns the mode; the website login dialog, Google One Tap (only runs on **all**) and the app login sheet use it to hide Google / Apple, and show "Google sign-in is for existing accounts. New here? Continue with your mobile number." on existing_only. The server enforces the setting whatever the screens show; the screens only decide what is offered. The website looks it up only when the login dialog opens.
- Admin `GET` / `PATCH /admin/login-settings`.

## Cautions
- **Existing email-only users** (about 150 from the last month, more before) cannot log back in under **off**, and have no phone to fall back on. Under **existing_only** they keep access. Prefer existing_only first.
- **iOS App Review:** the iOS app is in review. If the reviewers' test account signs in with Google / Apple, switching to **off** would break their review. Keep **all** or **existing_only** until it is through, or confirm the review account uses a phone OTP.
- Spammers can still sign up with a phone number. The stronger fix for harvesting itself is to require a verified phone to reveal a contact; that is separate and not done here.
- The mobile app needs a store build / OTA to pick up the hiding of the buttons; the server-side check works for every app version immediately.

## Mobile app (2026-10-28)
- **Enforcement already covers every app version.** The check is on the server, so an app build that predates this still cannot sign in with Google / Apple (or create a new account that way) when the switch is closed to that account. It just still *shows* the button, and the refusal appears as the raw 403 text.
- **New builds** read `GET /auth/login-methods` (cached a minute) and hide the Google / Apple buttons, show the "existing accounts only" note, and turn a refused attempt into "Please sign in with your mobile number." and re-read the setting.
- All of this is JavaScript only (no new native module), so it can ship as an EAS Update on the current runtime version; no store build is needed unless the runtime version is bumped.

## Moving existing email-only accounts to mobile (2026-10-28)
Goal: new users mobile-only, existing Google / Apple users ported to a mobile number, then email sign-in closed.

**The group (prod, 2026-10-28):** 236 real accounts with no phone (about 20% of 1,199), 229 with an email, 141 logged in within 30 days, 35 own ads, 17 look like harvesting (5+ reveals, no ads, no messages), 228 created in Sept / Oct.

**Admin -> Settings -> Login methods** now has a second setting, *Accounts with no mobile number* (`LoginSetting.phoneRequirement`):
- **Don't ask** (default).
- **Ask:** a skippable "Add your mobile number" dialog on the website and app, once a day (a one-day snooze, no lifetime cap), copy: "Bhavano is moving to mobile-number sign-in and Google sign-in will end soon."
- **Required:** the dialog cannot be dismissed (only verify a number, or log out), it appears as soon as the site / app opens, and **`revealContact` returns 403 `PHONE_VERIFICATION_REQUIRED`** for an account with no phone, which is the server-side lock that matters against harvesting. A number already on another account goes through the existing merge approval, which also folds duplicate accounts together.
It reuses `ProfileCompletionDialog` (web and app) and `GET /users/me/profile-nudge` (`blocking: true`).

**In-app message (step 3):** an in-app message is a thread about one ad (`Conversation.listingId`), so only accounts that own a live ad can receive it (Admin shows how many). It is sent as a plain message from "Bhavano Admin" with a push if the owner has the app, once per person (`ListingNotificationLog.kind = move_to_mobile`), from a button on the same page that asks to confirm and takes an optional deadline. Accounts with no ad cannot be messaged this way; they get the dialog on their next visit.

**Suggested sequence:** *Existing accounts only* now; *Ask* straight away; send the in-app message; after about two weeks *Required*; after about four weeks switch email login to *Off*. A real user who misses it can log in with their mobile and ask support to merge (admin merge tool).

**Email nudge for phone-only accounts:** the same dialog's email step now says an email gives free listing notifications by email (someone messages, shows interest or views the number); a verified email is also what unlocks the free email alert channel (see owner-notification-channel-preferences.md).

**Caveat:** the prompt and the lock are enforced by the server for contact details, but the dialog itself is a screen: an app build without the update does not show it. The reveal lock still applies to every build.

## One-time migration mode: "Move existing accounts to mobile" (2026-10-28)
A fourth login mode, `existing_no_phone`, for the exact flow wanted: existing email users may sign in with Google / Apple **once more**, are forced to verify a mobile number, and sign in with the mobile OTP from then on.
- **Google / Apple allowed** only for an existing account that has **no** mobile number. A new account, or an existing account that already has a number, is refused ("Please sign in with your mobile number."). Staff are always allowed.
- **The number is forced:** this mode counts as phone requirement "required" (`effectivePhoneRequirement`): the undismissable "Add your mobile number" prompt appears as soon as the site / app opens, and contact reveals are locked server-side until a number is verified. A number already on another account goes through the usual merge approval.
- **Next login** is therefore by mobile OTP, because Google / Apple are now refused for that account. Accounts that never add a number stay locked out of contact details and are the fake / abandoned ones.
- The login screens keep the Google button with the note "Google sign-in is for existing accounts" and One Tap stays off outside "all".
- Order to use it: switch to this mode, send the in-app message to owners (button on the same page), later set **Off** to close email sign-in for good.

## One switch per way of signing in (2026-12-02)
**Admin -> Settings -> Login methods** now has four switches (`LoginSetting.google`, `apple`, `whatsappCode`, `smsCode`; migration
`20261202090000_login_method_switches`), all on by default, so nothing changes until one is turned off. Each country's admin site sets its own.
The older statements above that phone OTP is always available no longer hold.

- **Form:** the switches replace the "Off: mobile number only" choice (turn Google and Apple off instead; a saved `off` is shown that way and still works).
  The mode radios now say who may use whichever of Google / Apple is on. A channel the country cannot send by (US SMS) is locked off.
- **Refused on save** (`loginSettingsProblem`, both in the form and the server): no way left to sign in, or both codes off while accounts are asked or required to
  add a number.
- **Server:** a switched-off Google / Apple answers 403 `EMAIL_LOGIN_DISABLED` (staff still get through). A switched-off channel is never sent on, nor fallen back
  to; asking for it answers 400. With both codes off, sending a code and signing in by code answer 403 `PHONE_CODE_DISABLED`, which also stops adding a number to
  an account.
- **`GET /auth/login-methods`** returns `google`, `apple` (what is really open), `whatsappCode`, `smsCode` and `phoneCodeChannels`; `emailLogin` reads `off` once
  neither Google nor Apple is open, for apps from before the switches.
- **Website and app** show only what is open. **Apps installed before this** still show a switched-off code button or one of Google / Apple until updated; the server
  refuses it. A new app build is needed for the app to follow the switches.
- **Apple App Review:** the iPhone app should keep Apple on while Google is on, and the review test account needs a code channel left on.
