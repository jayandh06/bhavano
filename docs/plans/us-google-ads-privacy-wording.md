# US Privacy Policy: proposed wording for Google Ads

## Status: approved by the owner 2026-12-04 and applied in the us-ads-privacy pull request; counsel has not reviewed it.

Applies to `apps/web/src/components/legal/UsPrivacy.tsx` (`www.bhavano.com/us/privacy`), which is still marked as a draft for counsel.
Must be live **before** any US ad tag or conversion upload is switched on. India's policy is unchanged.

## 1. "Information we collect": add one item
> **Advertising attribution:** if you reach Bhavano by clicking one of our ads, we store the ad click identifier and the campaign it came
> from, with your visit and, if you sign up, with your account, so we can tell which ads lead to sign-ups, listings and purchases.

The website already stores this for US visits (since the home page fix of 2026-12-03), so this item is due whether or not ads start.

## 2. "How we use it": change one line
> to understand how the Platform is used, to measure how well our advertising works, and to improve both;

## 3. "Who we share it with": add after "Service providers"
> **Advertising and analytics (Google):** when you sign up, post a listing or make a purchase after clicking one of our Google ads, we
> send Google Ads the ad click identifier together with your email address and/or phone number in hashed (one-way encrypted) form, so
> Google can attribute that result to the ad. In the iPhone app we do this only if you allow tracking when the app asks.

The opening sentence ("We do not sell your personal information, and we do not share it for cross-context behavioral advertising") stays
**only if** the settings below are kept.

## 4. "Cookies and analytics": replace the analytics sentence
> The website also loads Google Tag Manager, which runs Google's analytics and advertising measurement tags (Google Analytics and Google
> Ads). These may set cookies that measure visits and link a sign-up or purchase back to the ad that led to it. We do not use them to show
> you ads on other websites based on your activity here. You can block or delete cookies in your browser settings.

## Settings the wording depends on
- No remarketing or Customer Match audiences, and Google signals / ads personalisation off in GA4 and Google Ads.
- Google's restricted data processing switched on for US traffic.

## For counsel
- Whether sending hashed email or phone for conversion measurement counts as "selling" or "sharing" under California or other state law,
  even with the settings above. If it does, the opening sentence must change and an opt-out is needed.
- The apps also include Firebase Analytics; check the policy's analytics section covers it.
