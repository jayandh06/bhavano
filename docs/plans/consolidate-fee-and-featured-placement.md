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
| Featured options | optional, 15 days pre-selected | optional, 15 days pre-selected |
| Button | "Pay ₹N and publish" | "Post ad", or "Pay ₹N and publish" with Featured chosen |
| After | confirmation | confirmation |

- iPhone's button reads "Pay and publish" (App Store prices are listed above it) and takes two purchases: fee, then
  Featured, until the [combined App Store products](ios-in-app-purchase.md) exist; then one. Featured is hidden for a category with no App Store product.
- The offer screen no longer opens by itself. Since 2026-12-05 the same offer sits on the confirmation itself
  ([post-preview-confirmation-ux-plan.md](post-preview-confirmation-ux-plan.md), section 10).
- **Changed 2026-12-05, owner's decision: Featured 15 days is pre-selected on the website's Preview** (the first
  duration offered when 15 is switched off). It stays until the seller picks another duration or skips ("Skip — post without
  featuring", confirmed in the recovery dialog). **A skip lasts only for that visit to Preview (changed 2026-12-06,
  owner's decision):** every time the seller arrives on Preview, from a new form, a category change, a restored draft or
  after going back to edit, Featured 15 days is selected again with the platform fee, and the Pay button sums both. Drafts
  therefore do not record a skip. Deployed to India web 2026-12-08, `sha-cea6246a`;
  not checked in a browser after the deploy; US web not deployed. With `allowSkippingBoost` off, the
  default duration is selected and cannot be removed, as before. **The apps do the same from the next store
  release** (Android and iPhone; on iPhone only where the category has an App Store Featured product, and the
  combined fee-and-Featured products must be submitted with that build).
  - Before this, nothing was pre-selected, because a pre-selected 15-day boost had led to hesitation and unpaid ads
    ([post-first offer](post-first-featured-upsell.md)). Raised before the change, and accepted: that history, and
    that India's 2023 dark-pattern guidelines name paid extras added by default ("basket sneaking").
  - **Watch:** Preview to posted, the number of unpaid Preview saves (Awaiting payment), and Featured bought on
    Preview, two weeks against the two weeks before. If posting drops, go back to nothing pre-selected.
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
  no log row and retries hourly, so once the template is configured every unpaid Preview of a phone-only seller from
  the last 7 days gets one reminder. **2026-12-07:** the two values were missing from `docker-compose.prod.yml`, so the
  container never saw them; added. The job now looks only at ads 3 h to 7 days old, so a long-abandoned ad never gets
  a late first reminder ([sequence plan](unpublished-preview-reminder-sequence.md)).

## Admin

- New **Awaiting payment** tab: all `pending_checkout` ads, no default date window, badged "previewed, not posted" or
  "payment pending". These ads also appear under "Needs review" like other new ads.
- Nothing deletes or expires them. Force-publish works; the owner's note says when they had never posted it.

## Release

1. Database migration `20261205090000_add_listing_preview_only`, then BFF, then web and admin. Do **not** use
   `-SkipMigrate`.
2. New iPhone build and Android release. Released apps keep today's behaviour and create no previews.
3. No URL or SEO change.
