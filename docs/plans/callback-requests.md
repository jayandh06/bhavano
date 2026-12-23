# Request a callback (PG, Rent and Sell ads, India website)

**Status, 2026-12-23:** deployed to India (`sha-cd48fe84`: API, web and admin, with the migration). Off for every kind of ad until an admin turns it on.
Not deployed to the US, where it would do nothing. Why it was built:
[pg-owner-low-enquiries-2026-12.md](pg-owner-low-enquiries-2026-12.md).

## The problem

PG owners say they get few enquiries. Most visitors who open an ad have no account, and both "View contact" and "Message" stop at the sign-in. A
callback request needs a name and a mobile number, no account, and the owner calls.

## What a seeker sees

- "Request a callback" is the first button on the ad's contact panel. "View contact" (now the lighter button) and "Message" stay. In the pinned bar on a
  phone it takes Message's place, because three buttons do not fit beside the price; Message stays in the panel.
- Required: name and 10-digit mobile number. The number is confirmed with the same one-time code as sign-in (WhatsApp first, SMS as fallback). Someone
  signed in with that same verified number is not asked for a code.
- Optional: visit day (today, tomorrow, or any day within 60 days) and time of day. Also, by kind of ad: PG asks sharing and move-in date; Rent asks
  move-in date; Sell asks when they plan to buy.
- The visit day is a wish, not a booking. The last screen says so, and warns against paying before seeing the place.
- The button is hidden from the owner, on closed ads, on imported ads nobody has claimed, on furniture and interiors, and once the seeker has the owner's number.

## What an owner gets

- An app notification **and** one message on their next channel (WhatsApp, else SMS, else email, following the channels they switched off). Free on every
  ad, Featured or not. The other owner alerts stop at the first channel that works; this one does not, because a person is waiting for a call.
- My listings: the requests under the ad, with the number, the answers, and Call and WhatsApp buttons.
- One reminder, 18 to 72 hours later and between 9 am and 8 pm, if they have not opened the list. Several waiting requests on one ad make one reminder.

It uses no reveal credit and does not count against the owner's 3 free lead contacts.

## Limits

5 requests an hour and 10 confirmed a day per number; one per ad per 24 hours; 5 submissions a minute per address; a hidden field for bots; a name cannot
hold a link or a long number. A request can be confirmed for 15 minutes. Confirmed requests are deleted after 180 days, unconfirmed ones after 7.

## Where it is

| Part | File |
| --- | --- |
| Shared rules and wording | `packages/types/src/callbackRequest.ts` |
| API, limits, alerts, reminder, clean-up | `apps/bff/src/callback-requests/` |
| Tables `CallbackRequest`, `CallbackRequestSetting` | migration `20261224090000_add_callback_requests` (only adds) |
| Form and button | `CallbackRequestDialog.tsx` (loaded when opened), `ListingDetailActions.tsx` |
| Owner's list | `CallbackRequestsPanel.tsx`, counts from `ListingsService.listMine` |
| Admin switches and 30-day counts | Settings -> Callback requests |

Counted: button tapped, code sent, request sent, opened by the owner, Call or WhatsApp tapped in My listings. A call made straight from a notification is
not counted. Logged-out taps on "View contact" and "Message" are now recorded too, on every ad, whether or not callbacks are on. All appear in admin Page
visits under `/callback-request?event=...`; Google Tag Manager gets `callback_request_open` and `callback_request_sent`.

SEO: no page address, title, canonical or structured data changed. The ad page stays server-rendered; the form is a separate chunk loaded on tap.

## Decisions

- **Same code as sign-in, not a new one.** The template is already approved. The code is used up when it confirms a request, and does not sign anyone in or create an account.
- **WhatsApp wording.** Until Meta approves `owner_alert_callback` (text in `apps/bff/notification-templates/whatsapp/owner-alert-callback/`), the alert goes
  out on the approved "shared their interest" template, which opens My listings. It does not say "callback" or show the number; the app notification and the email do.
- **Not in this build:** the mobile apps, the US site (it has the email version, [us-fix-first.md](us-fix-first.md)), the PG ad campaign.

## Checked, 2026-12-23

Unit tests, type-checks and the browser suite pass. In a local browser: the PG request from form to owner's list (wrong code, right code, second request the
same day refused), the owner's Call button, and the admin switches. Not checked: a real WhatsApp or SMS code, a real owner alert, and the Sell and Rent forms
filled in on screen (their rules are unit-tested).

## To do

1. Submit `owner_alert_callback` in MSG91, then set `MSG91_WHATSAPP_OWNER_CALLBACK_TEMPLATE_NAME`.
2. Owner's decision: turn on PG, Rent and Sell in admin, after one real request on a test ad (real code, real owner alert).
3. Two weeks after that, compare requests and owner responses per kind of ad.
