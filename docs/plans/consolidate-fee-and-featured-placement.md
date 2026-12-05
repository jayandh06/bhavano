# One screen for the platform fee and Featured, and ads saved at Preview

## Status: merged (PR 183) and deployed to India 2026-12-05. Automated browser tests only; not clicked through by hand or on a phone.

Request: the platform fee and the Featured price showed on two screens (Preview, and "Show your ad to more …"). Show
them on one screen on desktop, mobile browser and both apps. An ad whose seller does not pay is still saved, stays off
the site, and admin decides what to do with it. Then: reaching Preview itself stores the ad; going live depends on
payment.

## The bug this fixed

With "Show the Feature selector on the ad Preview step" off, a platform fee still made Preview show the Featured
options, but the choice was thrown away and only the fee charged.

## Preview is the only money screen

| | Fee on | Fee off |
|---|---|---|
| Platform fee line | shown, required | hidden |
| Featured options | optional, none pre-selected | optional, none pre-selected |
| Button | "Pay ₹N and publish" | "Post ad", or "Pay ₹N and publish" with Featured chosen |
| After | confirmation | confirmation |

- iPhone's button reads "Pay and publish" (App Store prices are listed above it) and takes two purchases: fee, then
  Featured, until the [combined App Store products](ios-in-app-purchase.md) exist; then one. Featured is hidden for a category with no App Store product.
- The offer screen no longer opens by itself. It remains behind "Make it Featured" on the confirmation.
- Nothing is pre-selected, because a pre-selected 15-day boost led to hesitation and unpaid ads
  ([post-first offer](post-first-featured-upsell.md)). With `allowSkippingBoost` off, the default duration is
  selected and cannot be removed.
- The Featured recovery dialog now appears only on "Skip" and after a cancelled payment. Its idle and "Post ad"
  triggers assumed a default selection and are gone.
- A draft saved before this change loses its Featured choice, which was usually the unseen default.
- `showSelectorOnPreview` stays in the database and in admin, relabelled: only released app versions read it.
- Risk: the offer screen converted about 4.4% of posted ads. Compare boost sales a few weeks after release. The
  "Featured offer screen" funnel row will drop.

## Saving at Preview

Only where payments are enabled (not the US), and not for admin-assisted posting or admin test scenarios.

- `POST /listings/preview` saves the ad as `pending_checkout` with `previewOnly = true`, whatever is or is not due.
  A separate route, so an older server answers 404 instead of publishing.
- The publish button calls `POST /listings` with the same id. For an unpaid, never-published ad of the same owner the
  server now saves the new content over it (it used to return the old copy unchanged), then holds or publishes it as
  it would a new one. Only added or swapped photos are processed again. `adminReviewed` goes back to false.
- The save runs behind the Preview screen; the button waits for it. A failed save is silent, except duplicate photos
  and the ad limit; posting tries again and reports.
- Preview needs sign-in (as before). Where the market verifies phones, saving also needs a verified phone: the web asks
  for it once Preview is showing (closing the prompt leaves the ad unsaved until posting), the apps before Preview.
- On the web, nothing may await a server call between pressing Preview and showing it: doing so broke the browser's
  Back button from Preview.
- The draft keeps the ad's id, so a reload does not create a second ad. "Start over" takes a new id.
- A `previewOnly` ad takes no ad slot, does not block others from using its photos, and does not send its seller to
  the payment screen after login. Paying or publishing from My listings checks the slot limit and clears the flag.
- My listings shows "Not posted yet" / "Finish posting". With nothing due, the apps publish it through
  `POST /payments/listing-publish-order/:id/cancel`.
- Reminder, once, after 3 hours: email (`preview-saved-reminder`) and push. The approved payment-reminder WhatsApp is
  never used, since it says a payment was not received. A seller with no email and no app (most WhatsApp sign-ins) gets
  its own status-only WhatsApp instead, `preview_saved_reminder_v1`
  (`apps/bff/notification-templates/whatsapp/preview-saved-reminder/`, submitted with
  `whatsapp_create_preview_saved_reminder_template.py`). It goes only when push and email both did not, and is skipped
  until `MSG91_WHATSAPP_PREVIEW_SAVED_REMINDER_TEMPLATE_NAME` and `_NAMESPACE` are set; with nothing sent the job writes
  no log row and retries hourly, so once the template is configured every older unpaid Preview of a phone-only seller
  gets one reminder.

## Admin

- New **Awaiting payment** tab: all `pending_checkout` ads, no default date window, badged "previewed, not posted" or
  "payment pending". These ads also appear under "Needs review" like other new ads.
- Nothing deletes or expires them. Force-publish works; the owner's note says when they had never posted it.

## Release

1. Database migration `20261205090000_add_listing_preview_only`, then BFF, then web and admin. Do **not** use
   `-SkipMigrate`.
2. New iPhone build and Android release. Released apps keep today's behaviour and create no previews.
3. No URL or SEO change.
