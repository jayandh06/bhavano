# Photo formats: stop turning sellers away at the photo step

Status: **Phase 1 implemented on branch `photo-formats-phase1`** (2026-12-03, from `master`, SDK 57); not deployed, no new app
build, not tried on any device. Phases 2 and 3 are not started. "Current behaviour" below is how things were **before**
Phase 1. It was read from `expo-sdk-58` and compared with `master`; the mobile photo code and `expo-image-picker`'s relevant
native code behave the same on both.

## Summary

- The server accepts JPEG, PNG, WebP and GIF, up to 4 MB, judged only by the **declared** MIME type.
- **iPhone app:** a normal iPhone photo (HEIC) is handed over unconverted, then refused by the app.
- **Android app:** a HEIF or AVIF photo is converted to JPEG by the picker, then refused anyway because the app checks the
  *source* file's type. The 4 MB check also measures the *original* file, not the compressed one that would be uploaded.
- **Website:** the type is checked *before* the browser gets a chance to convert, so formats the browser can open (AVIF,
  BMP, HEIC in Safari) are refused.
- Rejections at pick time are **not recorded anywhere**, so we cannot say how often this happens.
- Recommendation: **convert on the seller's device**, fix the three checks above, record rejections, and do not add HEIC
  decoding to the server.

## Current behaviour

### Where photos are picked, checked and processed

| Place | Code | What it does |
| --- | --- | --- |
| Web, posting | `apps/web/src/components/home/PostAdWizard.tsx` (`ALLOWED_PHOTO_TYPES` :153, `accept` :1426, `onPhotosSelected` :1337) | Type allow-list on `file.type`, then `shrinkPhoto`, then 4 MB check |
| Web, editing | `apps/web/src/components/home/EditListingPhotos.tsx` (:16, :97) | Same rules, its own copy of the list |
| Web, resizing | `apps/web/src/lib/shrinkPhoto.ts` | Over 1.5 MB: JPEG, long edge 2560/2048/1600. GIF and small files untouched; undecodable files returned as they are |
| Web, upload | `apps/web/src/app/actions/listings.ts`, `apps/web/src/lib/bff.ts`; Server Action body limit 12 MB (`next.config.ts`) | |
| Web, contact form | `apps/web/src/components/home/ContactForm.tsx` | 3 files, 5 MB each, 10 MB total; no type check, no resizing |
| App, posting | `apps/mobile/src/components/home/PostAdWizard.tsx` (:252, `pickPhotos`) | Gallery only, `quality: 0.8`; checks `asset.mimeType` and `asset.fileSize` (4 MB) |
| App, editing | `apps/mobile/app/my-listings/[id]/edit.tsx` (:41, `pickAndAddPhotos`) | Type check only, **no size check** |
| App, upload | `apps/mobile/src/lib/bffClient.ts` (`MIME_BY_EXT`, `uploadPhoto`, `addListingPhoto`) | MIME type guessed from the extension; **unknown becomes `image/jpeg`** |
| Admin site | `apps/admin/src/components/RotatablePhotoGrid.tsx` | No photo upload; rotate and set cover only. Admin-assisted posting uses the web wizard |
| Server, multer | `apps/bff/src/uploads/photo-upload.config.ts` (used by `POST /uploads` and `POST /listings/:id/photos`) | Declared MIME in the four types, 4 MB. Contents are not checked |
| Server, hash | `apps/bff/src/uploads/photo-hash.ts` | First decode; any failure says "This photo looks damaged or incomplete" |
| Server, storage | `apps/bff/src/uploads/photo-keys.ts` | Original stored as sent in R2; variants are WebP 480 px and 1600 px |
| Server, variants | `apps/bff/src/photo-processing/photo-processing.service.ts` | Background poller; 5 attempts, then `PhotoVariantJob.status = failed`. Animated GIFs become a still |
| Server, support | `apps/bff/src/support/support-attachments.ts` | Checks real file bytes, lets HEIC/AVIF through, re-encodes to WebP |
| Server, outreach and imports | `apps/bff/src/outreach/outreach.service.ts` (`uploadLocalPhotos`), `bulk_upload_listings.py`, `import_us_agent_listings.py` | Staff paths with JPEG/PNG/WebP inputs |
| Shared | `packages/types/src/photoLimits.ts` (count, 4 MB), `support.ts` (attachment types) | **No shared list of listing photo types**: it is written out five times |

### What happens to each kind of file

| File | Web | iPhone app | Android app | Server if it arrives |
| --- | --- | --- | --- | --- |
| JPEG, PNG, WebP | Works | Works; JPEG/PNG re-encoded, WebP as is | Works | Accepted |
| GIF | Works; over 4 MB refused | Works if under 4 MB | Works if the original is under 4 MB | Accepted, shown as a still |
| HEIC/HEIF | Refused on Android and desktop. iPhone Safari normally converts it to JPEG first (not tested here) | **Refused** | **Refused** although already converted | Refused by type. Mislabelled as JPEG: "damaged or incomplete" |
| AVIF | Refused, though modern browsers can open it | Refused | Refused although converted | Refused by type, though `sharp` can decode it |
| BMP | Refused, though browsers can open it | Refused | Refused | `sharp` cannot decode it |
| TIFF | Refused | Refused | Refused | Refused by type, though `sharp` can decode it |
| SVG | Refused | n/a | Refused | Refused by type; **mislabelled as JPEG it is decoded and stored** |
| Empty or wrong MIME type | Refused even if the bytes are a good JPEG | Type missing: passes the check, sent by extension, unknown as JPEG | Same | Trusts the label |
| Over 4 MB | Resized first. If it cannot be opened (damaged, or out of memory on a huge photo): "couldn't be made small enough" | Posting: refused if still over after compression. Editing: server error | Posting: **refused on the original's size**. Editing: server error | 413 "File too large" |

The hint on the web says "up to 10 MB each" (`apps/web/src/lib/uploadLimits.ts`) and the server limit is 4 MB; this is
intentional (the browser shrinks in between). The app has no resize step, so it shows no equivalent promise.

How the app rows were established (read from library source, **not tested on a device**):

- iOS: `expo-image-picker` defaults `preferredAssetRepresentationMode` to `current` since 17.0.0 (its CHANGELOG), and
  `ios/ImageUtils.swift` returns the raw bytes for HEIC, TIFF and AVIF even with `quality: 0.8`. We do not pass the option.
  The type comment in the library still says the default is `Automatic`; the native default is what runs.
- Android: `MediaHandler.kt` writes a compressed JPEG for HEIC/AVIF but returns `mimeType` from the source and
  `fileSize` from the source (`fileData?.fileSize ?: outputFile.length()`).

Server decoding was tested with the installed `sharp` 0.35.3 on Windows: AVIF, TIFF and SVG decode, BMP fails, and the
`heif` loader lists only `.avif`. Prebuilt `sharp` has no HEVC decoder, so HEIC cannot be read. This was not tried with a
real HEIC file or on the production arm64 Linux image.

Consequence for the contact form: it advertises HEIC (`ACCEPTED_ATTACHMENT_MIME_TYPES`), the byte check passes it, and
`sharp` then fails with "could not be read as an image". A seller who gives up on posting and takes "Post it for me"
can hit the same wall again.

### What the seller is told

| Case | Message | Problem |
| --- | --- | --- |
| Web, wrong type | `"IMG_1.heic" isn't a supported format — use JPEG, PNG, WebP, or GIF.` | No way forward offered; only the last bad file is named |
| Web, edit screen | `"…" isn't a supported image format.` | Does not say which are |
| Web, edit screen, server refusal | `BFF add photo failed (400): {"message":…}` | Raw technical text |
| App, wrong type | `One of the selected photos isn't a supported format…` | Does not say which one; to the seller it was an ordinary photo |
| App, posting, any upload refusal | `Failed to create listing` | `xhrJsonOnce` throws a plain `Error`, and `friendlyErrorMessage` replaces anything that is not a `BffError`, so the server's reason and the photo number are lost |
| App, edit screen | `BFF add photo failed (413): {…}` | Raw technical text |

Desktop file dialogs also hide files not in `accept`, so a HEIC or AVIF photo simply does not appear.

### Is it recorded?

| Failure | Recorded? |
| --- | --- |
| Web or app refusal at pick time (the common one) | **No** |
| Web, publish-time failure | Yes: GA4 `post_error`, a `/post/error` page visit, a `client_error` log line |
| Web, edit screen | Only the server's own log line |
| App, publish-time failure | Yes, but usually as "Failed to create listing" |
| Server refusal | Request log (400/413) plus an `Unhandled exception` line carrying the message. India: Loki, kept 30 days (`observability/loki-config.yaml`). US: log files only, no Loki in `docker-compose.us.yml` |
| Variant job failure | `PhotoVariantJob.error` |
| Seller's own account | The web exit question offers "Photos" as a reason (`PostExitPrompt.tsx`), which does not say it was the format |

So **the frequency is unknown**. Production was not queried for this plan. With approval, two read-only looks would give a
lower bound: the Loki query `{service="bff"} |~ "Only JPEG|File too large|damaged or incomplete|could not be read"`, and a
count of `/post/error` and `/post/exit-reason?reason=photos` page visits.

## Options

| | A. Fix the checks | B. Convert on the device | C. Convert on our server | D. Hosted image service |
| --- | --- | --- | --- | --- |
| What | Stop refusing what is already usable | App: ask iOS for JPEG, resize. Web: decode then re-encode; WebAssembly HEIC decoder only when the browser cannot | Accept HEIC and others, normalise to JPEG in the BFF | Upload to Cloudflare Images or similar, which converts |
| Fixes | Android HEIF/AVIF and size, iPhone app HEIC, web AVIF/BMP, messages | Also HEIC on Android/desktop browsers and large photos in the app | Any client that sends the file | Most formats |
| Server CPU/memory/disk | None | None; smaller originals save R2 space | Significant, see below | Small |
| Other cost | Small | About 0.5 to 1.5 MB decoder download, only for sellers who pick HEIC; seller's CPU and battery | Image or build change | Monthly fee per image, new dependency, photos go to another processor |
| Risks | Low | Low-memory phones may fail on huge photos; LGPL and HEVC patent questions for the decoder | HEVC patents; out-of-memory on a 4 GB host; larger uploads on weak connections | Lock-in; changes the upload and privacy story |

### Why not server conversion (C) now

- **It would not help the installed apps or the current website.** All of them refuse HEIC before uploading, so clients
  must change in any case.
- Prebuilt `sharp` cannot decode HEIC. The routes are a custom libvips build, `libheif` tools or `ffmpeg` added to the
  image (iPhone HEIC is tiled, so the `ffmpeg` version would need testing), or a WebAssembly decoder in Node.
- Estimates, not measured: a 12 MP decode needs roughly 50 MB of pixels alone, a 48 MP one 150 to 200 MB, and software
  HEVC decoding takes in the order of a second or more of CPU. The app host is a `t4g.medium` (2 burstable vCPU, 4 GB)
  that also runs the web, the video transcoder and the variant poller; India's has no swap.
- The 4 MB multer limit would have to rise, with files held in memory (`memoryStorage`).

If measurements later show HEIC still arriving from somewhere we cannot change, the safest form is a single-concurrency
background step with a pixel limit, behind the byte check.

## Recommendation

**A now, then B**, with the server staying a strict gate that reads the real bytes and explains itself. Keep R2 and the
variant pipeline as they are.

## "Unreadable" photos on Android browsers (2026-12-23; fix live in India and the US, not tried on a phone)

**Size (India, 14 days to 23 Dec, read-only query):** 14 of 523 Android browser visits that reached Details had a photo refused as
`unreadable` (2.7%); none on iPhone or desktop. 6 of the 14 created no ad in that visit. The refusals came one at a time, seconds
apart, and most visits had several.

**What the event hides:** `unreadable` is recorded both when the browser cannot read the file at all (`preparePhoto` throws) and when
it reads bytes that are not a usable photo (empty, not an image, or over 4 MB and not decodable). No cause is recorded, so which one
these visits hit is **not known**.

**Likely cause (not reproduced on a phone):** every type in `PHOTO_ACCEPT` starts with `image/`, so Chrome on Android 13+ opens
Android's own photo picker (`SelectFileDialog.isSupportedPhotoPickerTypes` and `preferAndroidMediaPicker`, checked in Chromium main).
Other projects report that files from that picker sometimes cannot be read, notably cloud-only photos or ones whose reported size
is wrong. Chromium fails a read whose size differs from the reported one (`FileReaderLoader`, `kReadSizesIncorrect`, giving
`NotReadableError`). Reports: RyRy79261/noble-notations PR 64, g4stein/pocketlab PR 37, crbug 41452449 (search summary only).
Picking the same photo again would then fail the same way, which is what our message advises.

**Checked in desktop Chromium:** valid 12, 50 and 200 MP JPEGs (5, 12 and 24 MB) all pass `preparePhoto`, so large photos are not
refused by our own logic. Empty, all-zero and non-image `.jpg` files give `unreadable`. Phone memory limits were not tested.

**What was built:**

1. After an `unreadable` refusal on Android, a "Choose from Files instead" button (`PhotoFilesFallback.tsx`) on the posting form, the
   edit screen and the contact form. Its `accept` (`PHOTO_ACCEPT_FILES`) adds a made-up non-image type, so Chrome skips Android's photo
   picker and opens the Files app (`SelectFileDialog.showExternalPicker`); Chrome may ask for camera permission first. The usual picker
   stays the first choice, since about 97% of Android visits have no such refusal.
2. The message says the photo may not be fully downloaded, instead of "try picking it again".
3. `preparePhoto` reads the whole file first and never throws. A small photo used to be only sniffed there, so the edit screen and the
   contact form could find it unreadable only at upload.
4. `photo_rejected` carries the cause: `unreadable:read_<error>`, `unreadable:empty`, `unreadable:not_image`, `unreadable:undecodable`
   or `unreadable:convert_<error>`. Older events say only `unreadable`, so count with a prefix match. New events `photo_files_opened`
   and `photo_files_used` (`worked` or `failed`) cover the button on posting and editing; the contact form records nothing.

**Tests:** `shrinkPhoto.test.ts`, `pageTrail.test.ts` and `e2e/post-ad-photo-files-fallback.spec.ts`, which makes the read fail, as no
desktop browser does it by itself.

**Deployed:** India and US web and admin, 2026-12-23, `sha-5435f6fc` (PR 427).

**Still to check on an Android 13+ phone:** that the button opens the Files app, and that a photo that exists only in Google Photos can
be picked there. Deploy admin with web, or its page trail shows the new events as raw paths. The Android and iPhone apps are unchanged.

## Damaged photos on the website (2027-01-01; live in India and the US, not tried on a phone)

**Problem:** an Android browser seller got "Photo 1: This photo looks damaged or incomplete" on Preview. Only the server looked for
damage: photos of 1.5 MB or less skipped the browser's check, and larger ones up to 4 MB were sent even when the browser could not open
them. A cut-off JPEG still draws in an `<img>`, so the thumbnail can look normal. The message sat at the bottom of Preview with the photo
not marked, and the save made on reaching Preview failed without saying anything.

**What was built:**

1. `preparePhoto` opens every photo, small ones included, with `createImageBitmap`, and refuses a broken one as `damaged` when it is
   added (posting, editing and the contact form; `photo_rejected` records `damaged`). Checked in desktop Chromium: JPEGs cut to 98%, 60%,
   20% and 1% all fail to open this way. A photo that opens is still sent untouched if it is small.
2. A photo of 1.5 to 4 MB that cannot be opened may only be too much for the phone's memory, so it still goes to the server unless it is a
   JPEG with no end marker. A browser without `createImageBitmap` leaves the check to the server.
3. When the server refuses a photo (400 or 413, `PhotoRefusedError`), on Post or on Preview's own save, the seller is taken back to the
   photos, as for a duplicate. Each bad photo is outlined in red with its message, and the mark follows the photo until it is removed. One
   bad photo no longer stops the others, so all bad ones are named at once.
4. A refusal found by Preview's own save is recorded as `/post/error?stage=preview`; before, it left no trace on the website.

**Tests:** `shrinkPhoto.test.ts` and `e2e/post-ad-damaged-photo.spec.ts`. The apps are unchanged. Nothing tells us whether a damaged file
came from the phone's picker or was cut off on the way.

**Deployed:** India and US web, 2027-01-02, `sha-9f3caa4f` (PR 445). No server, admin or app change was needed for it. The running
container was checked against that image in India; in the US the deploy output showed the container recreated and started. The previous
web release on both was `9b44a9ae`.

**Still to check on an Android phone:** that normal gallery photos are all accepted and Preview does not send the seller back. Watch "Photo
refused (damaged)" in admin's page visits: many of them would mean good photos are being refused.

## Phase 1 as built

- Shared rules: `packages/types/src/photoFormats.ts` (accepted types, byte check, messages).
- Server: `apps/bff/src/uploads/listing-photo.pipe.ts` replaces the declared-type filter. The server still stores only JPEG,
  PNG, WebP and GIF: **AVIF was not added**, because the website converts it and the app receives JPEG. A refusal logs
  `photo_rejected` with a reason, declared type and size.
- Web: `shrinkPhoto.ts` is now `preparePhoto`, used by posting, editing and the contact form. The picker also offers AVIF and
  BMP.
- Contact form: HEIC is no longer offered; the server explains it if one arrives. Attachments are shrunk like listing photos.
- App: `apps/mobile/src/lib/pickedPhoto.ts`. iOS is asked for a compatible copy. On Android any returned file is sent (the
  server reads its bytes). Upload errors name the photo and show the server's reason.
- Counting: field event `photo_rejected` from web posting and editing and from both app screens; admin's page trail labels
  it. The contact form and server-side duplicate refusals are not counted as field events.

Checked before merge: typecheck of all four apps, the BFF, web, admin and app test suites, a website build and an Android
JavaScript bundle. `preparePhoto` was also run in headless Chromium: AVIF and BMP became JPEG, a JPEG with no type was
accepted, a 12 MB JPEG shrank to 2.8 MB, and HEIC, SVG and TIFF were refused by name. The upload screens themselves were not
clicked through against a running server.

Still to check on real devices: an iPhone HEIC in the app (does `Compatible` return JPEG?), iPhone Safari with the wider
`accept` list, a Samsung HEIF in the app, and reading the picked file's size on Android.

Deploy order: **server before the app update** (the app now relies on the byte check). Deploy admin with it, or its page trail
mislabels `photo_rejected` events.

## Phases

### Phase 1: fix what is wrong and start counting (no new libraries)

App (JavaScript only):

1. Pass `preferredAssetRepresentationMode: Compatible` in both pickers, so iOS hands over JPEG.
2. Stop judging by `asset.mimeType`. Judge the file actually returned (its extension), which is JPEG on Android for HEIF/AVIF.
3. Measure the size of the returned file, not `asset.fileSize`, and apply the same check on the edit screen.
4. Make photo upload errors carry the server's message and the photo number (`BffError`), on both screens.

Web:

5. Decide by "can the browser open it", not by `file.type`: allow images with an empty or unexpected type into
   `shrinkPhoto`, and always re-encode anything that is not JPEG, PNG, WebP or GIF, whatever its size.
6. Add AVIF and BMP to `accept`. Check on a real iPhone that Safari still converts HEIC to JPEG afterwards.
7. Separate messages for "cannot open this file" and "too large"; list every failed file; for HEIC say what works today
   ("share or screenshot it as JPEG"). Show the server's message, not raw JSON, on the edit screen.

Server and shared:

8. One accepted-type list and one set of messages in `packages/types`, used by web, app and BFF.
9. In the BFF, identify the type from the bytes (move `sniff` out of `support-attachments.ts` and tell AVIF from HEIC),
   use that for the stored extension and content type, and name the format in the refusal. This accepts a good JPEG with a
   wrong label and refuses SVG or TIFF wearing a JPEG label. AVIF may be accepted here, since `sharp` reads it.
10. Contact form: stop promising HEIC until it can be converted, and shrink attachments as listing photos are.

Counting:

11. Record each pick-time refusal as a field event (`packages/types/src/postFieldEvents.ts`, e.g. `photo_rejected` with a
    reason such as `heic`, `avif`, `too_large`, `unreadable`) from web and app, including the edit screens. No file names.
12. Log one structured `photo_rejected` line in the BFF (reason, sniffed type, size). Add the event to admin's page trail.

Cost: no server load. Tests: `shrinkPhoto` and the byte check with fixture files; BFF specs for the filter; device checks
with a real iPhone HEIC and a Samsung "high efficiency" photo.

Release: web and server deploy as usual (build locally, deploy remote). Items 1 to 4 and the app half of 11 are
JavaScript only, so `eas update` could reach installed SDK 57 builds (`runtimeVersion` is the app version). Confirm first
that the shipped binaries are on the `production` channel and receive updates. An update for them must be built from
SDK 57 code (`master`), not from the SDK 58 branch (draft PR 145).

### Phase 2: HEIC in the browser, resizing in the app

Decide after about two to four weeks of Phase 1 numbers.

- Web: if the browser cannot open a HEIC, load a WebAssembly decoder (for example `heic-to` or `libheif-js`) on demand in
  a Web Worker, one file at a time, then continue through `shrinkPhoto`. Add `.heic,.heif` to `accept`. No change to the
  initial bundle, so no Core Web Vitals or SEO effect; check the built output to prove it. Review the LGPL terms and the
  HEVC patent position before shipping.
- App: `expo-image-manipulator` to resize to the same 2560 px JPEG as the web, replacing "over the 4MB limit". It is a
  native module: new builds and store releases, best after SDK 58 lands.
- Contact form: offer HEIC again, converted the same way.

### Phase 3: only if the numbers demand it

Server-side HEIC conversion (constraints above), or option D. Raising the forced-update minimum version is the cheaper
lever if the remaining failures come from old app builds; that is the owner's call after a store release.

## Open questions

- May the two read-only production looks above be run to size the problem?
- Is an over-the-air update acceptable for the app fix, or should it wait for the next store build?

## Related finding, not part of this plan

Originals are uploaded to the same R2 bucket the CDN fronts, under a predictable name
(`photos/<listingId>_<n>_original.<ext>`). Web files of 1.5 MB or less skip re-encoding, and the Android picker copies
EXIF, so an original can carry the seller's GPS position. `support-attachments.ts` states objects in this bucket are
publicly readable; whether a CDN rule blocks `_original` was **not checked**. Worth its own check.

## SEO

No routes, metadata, rendering strategy or crawlable content change. The components touched are already client components.
