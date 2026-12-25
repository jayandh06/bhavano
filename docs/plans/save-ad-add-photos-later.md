# Save the ad now, add photos later

Status: **deployed to India and the US 2026-12-25**, `sha-951f1444` (PR 433): website, server and admin, with the migration. The mobile
app's posting form is unchanged.

Checked after the deploy: both sites, APIs and admins answer, and the button shows on both live posting pages when only photos are missing
(signed out, nothing saved). **Not checked in production:** saving a real ad, uploading its photos, or receiving the link. The US server also
took callback requests with this release, which stay off there.

Decided by the owner on 2026-12-24, from three choices: save offline without photos and send a link (chosen), lower the minimum to
one photo, or let ads go live with none.

## Why

India, 7 days to 23 December 2026, guided form, known bots left out: 498 visits opened the questions, 232 did not reach Preview, and 87 of
those had set the location but never added photos. Of 57 visits that tapped "I'll add them later" and never added any, 1 reached Preview; of 244
that added photos when asked, 216 did. Most leave before signing in, so there was nobody to remind. This gives them a way to finish,
and us a way to reach them. It is item 1d of
[recover-sellers-who-leave-without-posting.md](recover-sellers-who-leave-without-posting.md).

## What the seller sees

- "I'll add them later" still moves photos to the end. When photos are the only thing left, the photo question also offers **"Save my ad,
  add photos later"**. The full form shows the same button when only photos are missing.
- It asks for sign-in, and a verified phone in India, as Preview does. Any one or two photos already picked are saved too.
- They land on `/my-listings/<id>/photos` (not indexed): photos only, "1 of 3 added". A link is sent at the same moment.
- **With the third photo:** the ad goes live at once if it owes nothing. If its category has a fee, the page shows "Finish posting" and it is
  settled as for any ad saved at Preview. Nothing is charged before the photos are there.

## How it works

- `Listing.photosPending`, true together with `publishState: pending_checkout` and `previewOnly`. It takes no ad slot
  until it is posted, but a seller already at their ad limit cannot save one, as at Preview.
- `POST /listings/photos-later` saves it (`ListingsService.saveForPhotosLater`). `addPhoto` calls `finishPhotosPending`.
- **Nothing can put it live early:** `completePendingPublish`, which every held ad goes through, refuses it. Payment orders (Razorpay, Stripe,
  Apple, Featured) refuse it before taking money. Staff publishing, bulk publishing and the automatic release skip it.
- **After the third photo it stays `previewOnly` until the seller finishes**, so the 72-hour automatic release leaves it out, as it does any
  Preview-only ad. The release counts from when the ad was saved, so otherwise a late photo could release it before the seller saw the fee.

## The link

- Sent on saving: push, email, and WhatsApp to anyone with a phone. It is logged as `pending_checkout_reminder`, so the existing job sends
  the second and third at 24 and 72 hours with their own photo wording. Those use WhatsApp only when push and email did not go.
- WhatsApp reuses the approved `preview_saved_reminder_v1` ("saved but not published yet"). It cannot mention photos; its button opens My
  listings, which goes on to the photos page. A template that says "photos" needs Meta's approval.
- Email and push link to `/my-listings/<id>/edit?add=photos`, because the Android app opens every bhavano.com link and has that screen. The
  website sends it on to the photos page.

## Limits

- An older app shows such an ad as "Not posted yet"; "Finish posting" there answers "Add at least 3 photos first". Adding them from
  the app's edit screen works.
- If the seller has reached their ad limit when the third photo arrives, the ad stays hidden, and "Finish posting" says why.

## Measure, two weeks after deploy

`/post/field?event=saved_without_photos` (admin: "Saved the ad to add photos later"); how many of those ads got three photos, went live, and
paid. Watch that visits adding photos during posting do not fall: the button could tempt people who have photos with them.
