# Trimming the GTM container (GTM-N46D868W)

Status: **done 2026-12-06.** Meta Pixel removed (GTM version 18, by `gtm_remove_meta_pixel.py`),
then one gtag.js for GA4 and Ads (GTM version 19 plus Google tag version 2, below). The user asked
Claude to publish both and watched the second. Follow-up to the desktop TBT note in
[homepage-modernization.md](homepage-modernization.md) ("PageSpeed after Phases 1–2"): GTM/gtag
cost 642 ms of the 1.3 s of JS CPU in Lighthouse desktop. Meta ads are not running (user,
2026-12-06), so everything Meta goes.

### Version 19: one gtag.js (2026-12-06)

Not the "combine Google tags" route in steps 6–7: the `G-XZ2TDGSKMS` Google tag had already
been upgraded to its own small Tag Manager container ("Bhavano-Web"; open it from Analytics →
Admin → Data streams → Bhavano-Web → Configure tag settings). Settings → **Add destination** →
`AW-18351718445` created a **Google Ads** tag inside that container, firing on Initialization -
All Pages, published as that container's version 2. Then `Google Tag AW-18351718445` was deleted
from GTM-N46D868W, published as version 19.

- **Reversible**, unlike a combine: delete that Google Ads tag in the Google tag container and
  publish, and `python gtm_publish.py --rollback-to 18` here.
- The `Ads - …` conversion tags (`save_search` live, six paused) are untouched. When one fires,
  GTM loads the Ads library on demand if needed; normal page views no longer load
  `gtag/js?id=AW-…`.
- Checked on the live site: only `gtm.js` and `gtag/js?id=G-XZ2TDGSKMS` load. Ads remarketing hits
  for 18351718445 still go out (`viewthroughconversion`, `rmkt/collect`, `1p-user-list`,
  `ccm/s/collect`).
- PageSpeed desktop (one run): **85, TBT 340 ms** (77 / 550 ms before the trim, 81 / 400 ms
  after version 18).
- **Watch in 1–3 days:** Google Ads → Goals → Conversions → the Google tag status, and the
  Performance Max campaign status. Neither should show "missing a Google tag" / "Misconfigured";
  if one does, roll back both as above. The destination shows "External account link: Not
  linked" in the Google tag settings, which is not required for tracking.
- **2026-12-08 check (scheduled, read-only): OK.** Live site loads `gtm.js` and
  `gtag/js?id=G-XZ2TDGSKMS` only (no `gtag/js?id=AW-`); `viewthroughconversion`, `rmkt/collect`
  and `1p-user-list` hits for 18351718445 still go out. Ads API: conversions 25 / 24 on 12-06 /
  12-07 (13–23 a day on 12-01..05), offline uploads still arriving. Leads-Performance Max-1 is
  paused, so the August "missing a Google tag" status cannot show there. The 8 enabled Search
  campaigns are "Limited", but the API (v25) returns their reasons as `UNKNOWN`, and the Ads UI
  needed a sign-in, so the reason text and the Goals → Conversions tag status were not read.

### Version 18 (2026-12-06)

- Deleted: `…-Web-Tag-Pixel_Template`, the `Meta Pixel` gallery template, `…-Web-Tag-GA4_Config`,
  `…-Web-Trigger-DOM_Ready`, `…-Web-Variable-Pixel_ID`, `POST_AD_OR_SIGNUP`. 33 → 30 tags.
- Renamed: `…-Web-Tag-GA4_Event` → `GA4 - forward other events`, `…-Web-Trigger-Custom_Event` →
  `CE - any event (GA4 forwarding)`.
- **Kept, unlike step 3 as first written:** `…-Event_ID_Constant`, `…-Get_Event_ID`,
  `…-FBEventName`, `…-FBP_Cookie`, `…-FBC_Cookie`. The script's reference check found the
  forwarding tag reads them as event parameters, so removing them would have meant editing that
  tag. They are a few bytes each.
- Backup of version 17: `gtm_live_v17_backup.json` (main checkout, untracked like the other
  backups). Rollback: `python gtm_publish.py --rollback-to 17` (and roll back the privacy
  deploy with it).
- Checked on the live site: no `fbevents.js`, jsdelivr, `facebook.com/tr` or `mpc-pilot`
  request and `fbq` undefined; Ads remarketing hits still sent; a forwarded event
  (`zz_gtm_check`) and a client-side navigation `page_view` each reach `G-XZ2TDGSKMS` once. Two
  gtag.js files still load (G- and AW-) until steps 6–7.
- `/privacy` without the Meta Pixel paragraphs deployed to India and US right after
  (`sha-4bb1dcb0`), checked live on `/privacy` and `/us/privacy`.
- **PageSpeed after version 18** (pagespeed.web.dev, one run each, 2026-12-06 07:12 IST):

  | | Before (Phases 1–2 run) | After |
  |---|---|---|
  | Desktop score / TBT | 77 / 550 ms | **81 / 400 ms** |
  | Mobile score / TBT / LCP | 90 / 130 ms / 3.4 s | **94** / 190 ms / **2.5 s** |
  | CLS desktop / mobile | — | 0 / 0.001 |

  Single lab runs vary; mobile TBT 130 → 190 ms is within that noise, while desktop TBT fell by
  the size of the Pixel's share. Field (28 days, mostly before the fixes): desktop passes (LCP
  1.5 s, INP 105 ms, CLS 0.02); mobile still fails on INP 240 ms (LCP 1.9 s, CLS 0.01). The
  2026-12-19 scheduled check re-reads it.

Related, and not to be contradicted without reading first:
- [organic-traffic-plan-2026-12.md](organic-traffic-plan-2026-12.md) section 7: GTM versions
  14–17 reworked the `FB_CONVERSIONS_API-…` tags. Its `GA4_Event` tag is **not Meta**: it is
  what sends events with no GA4 tag of their own (`post_step_view`, `ad_card_click`, …) to GA4,
  and `Exception - already sent to GA4` stops it double-counting the 18 that have one. Both stay.
- [consolidate-analytics-and-ads-on-gtm.md](consolidate-analytics-and-ads-on-gtm.md): why
  `Google Tag AW-18351718445` exists (Performance Max showed "missing a Google tag", fixed in
  container version 5) and why it was a separate tag.
- [server-side-google-ads-conversion-upload.md](server-side-google-ads-conversion-upload.md) and
  `gtm_disable_ads_tags.py`: why six `Ads - …` tags are paused rather than deleted.
- [meta-facebook-instagram-ads-test.md](meta-facebook-instagram-ads-test.md): the bff's
  server-side Conversions API (`apps/bff/src/ads/meta-capi.ts`). Checked 2026-12-06: neither prod
  `.env` sets `META_PIXEL_ID` / `META_CAPI_ACCESS_TOKEN`, so it is off and sends nothing; the code
  stays for if Meta ads come back.
- [defer-tracking-scripts.md](defer-tracking-scripts.md): GTM loads after `load` + idle. Loading
  it on first interaction was tried and raised field INP 159 → 242 ms; not this.

## What loads today (measured 2026-12-06, live version 17)

Every page view, after `load` + idle:

| Script | Loaded by | gzip | raw |
|---|---|---|---|
| `gtm.js?id=GTM-N46D868W` | `layout.tsx` | 164 KB | 494 KB |
| `gtag/js?id=G-XZ2TDGSKMS` | `Google Tag G-XZ2TDGSKMS` (also configured a second time by `…-GA4_Config`) | 198 KB | 604 KB |
| `gtag/js?id=AW-18351718445` | `Google Tag AW-18351718445` | 167 KB | 501 KB |
| `fbevents.js` (Meta Pixel) | `FB_CONVERSIONS_API-…-Pixel_Template` (the `layout.tsx` pixel is off: `NEXT_PUBLIC_META_PIXEL_ID` unset) | 99 KB | 433 KB |
| `clientParamBuilder.bundle.js` (cdn.jsdelivr.net) + POST to `mpc-pilot-…run.app/events` | same Pixel_Template | 18 KB | 57 KB |
| `analytics.ahrefs.com/analytics.js` | `ahrefs tag` (kept) | 3 KB | 7 KB |

Read with `python gtm_audit.py` (workspace) and by decoding the public `gtm.js` (live). The US
container (GTM-KX9BNXVJ) has no Meta tags.

## What changes, and why

1. **Remove the Meta Pixel from GTM.** Delete `FB_CONVERSIONS_API-1112805525054100-Web-Tag-Pixel_Template`
   (custom template `cvt_5RM3Q`), the template itself, and the variables only it used. That stops
   `fbevents.js`, the jsdelivr parameter builder and the `mpc-pilot` POST: about 117 KB gzip /
   490 KB raw per page. With Meta ads off, nothing reads that data.
2. **Remove the second GA4 Google tag.** `FB_CONVERSIONS_API-…-Web-Tag-GA4_Config` configures
   `G-XZ2TDGSKMS` again on DOM Ready, on top of `Google Tag G-XZ2TDGSKMS` on Initialization. The
   `GA4_Event` tag sets its own measurement ID, so it does not need it. Section 7 of the organic
   plan measured one `page_view` per load with both present (gtag merges a repeated config for the
   same ID), so this saves a config pass, not a duplicate count. Check the count anyway (step 5).
3. **Keep, and rename, the GA4 forwarding.** `FB_CONVERSIONS_API-…-Web-Tag-GA4_Event`, its
   `…-Web-Trigger-Custom_Event` trigger, `Exception - already sent to GA4` and the
   `…-Custom_Data_*` / `…-User_Data` variables it reads all stay. Renaming them (for example
   `GA4 - forward other events`) stops the next person deleting them as "Meta". Renaming changes
   nothing that serves.
4. **Load one gtag.js instead of two.** Combine the Ads Google tag into the GA4 one in the Google
   tag settings, so `AW-18351718445` becomes a destination of the `G-XZ2TDGSKMS` tag. Then delete
   `Google Tag AW-18351718445` in GTM: one 167 KB gzip / 501 KB raw script fewer per page.

   This is different from what `consolidate-analytics-and-ads-on-gtm.md` rejected: that note is
   right that a GTM `googtag` carries exactly one `tagId`. Combining happens one level up, in the
   Google tag itself, where one tag can have several destinations. **Risks:** Performance Max went
   "Misconfigured" once already when Ads couldn't see a base tag, so step 6 re-checks that.
   Combining Google tags may not be undone easily: the GTM side rolls back with one command, but
   the combine itself may not.
5. **Delete the redundant conversion linker** `POST_AD_OR_SIGNUP` (`gclidw` on
   post_ad_success/signup_complete). `Conversion Linker` on All Pages already covers every page.
6. **Paused Ads tags: keep them.** The six paused `Ads - …` tags are a few hundred bytes each in
   `gtm.js`. They were paused on purpose when the bff started uploading those conversions
   server-side, and `gtm_disable_ads_tags.py --unpause` is the documented revert. Deleting them
   saves little and removes that revert. Delete only if server-side upload is settled for good,
   after the export in step 0.

## Steps

0. **Back up.** GTM, container `www.bhavano.com` (GTM-N46D868W), **Admin → Export Container**,
   choose the live version (17), and save the JSON next to the other `*_backup.json` files.
   `python gtm_publish.py --dry-run` prints the live version number.
1. **Meta Pixel.** GTM → **Default Workspace → Tags** → `FB_CONVERSIONS_API-1112805525054100-Web-Tag-Pixel_Template`
   → **⋮ → Delete**. Then **Templates** → the custom tag template it used → **⋮ → Delete**.
2. **Second GA4 Google tag.** **Tags** → `FB_CONVERSIONS_API-1112805525054100-Web-Tag-GA4_Config`
   → **⋮ → Delete**. Then **Triggers** → `FB_CONVERSIONS_API-1112805525054100-Web-Trigger-DOM_Ready`
   → **⋮ → Delete** (only those two tags used it).
3. **Unused variables.** **Variables** → filter `FB_CONVERSIONS_API`. Delete these, which only the
   Pixel used: `…-Pixel_ID`, `…-Event_ID_Constant`, `…-Get_Event_ID`, `…-FBEventName`,
   `…-FBP_Cookie`, `…-FBC_Cookie`. **Keep** `…-Custom_Data_Currency`, `…-Custom_Data_Items`,
   `…-Custom_Data_Transaction_ID`, `…-Custom_Data_Value` and `…-User_Data`: `GA4_Event` reads
   them. GTM refuses to delete a variable that is still referenced, which is the safety net if
   this list is off.
4. **Rename what stays** (optional, recommended): `…-Web-Tag-GA4_Event` → `GA4 - forward other
   events`, `…-Web-Trigger-Custom_Event` → `CE - any event (forwarding)`.
5. **Conversion linker.** **Tags →** `POST_AD_OR_SIGNUP` **→ ⋮ → Delete**. Keep `Conversion
   Linker`.
6. **Combine the Google tags.** Open tagmanager.google.com, switch to the **Google tag** view (or
   in Google Ads: **Tools → Data manager → Google tag**), and open the tag for `G-XZ2TDGSKMS`.
   Under **Manage Google tag / destinations**, use **Combine with another Google tag** (or **Add
   destination**) to bring in `AW-18351718445`. The page should then list both IDs as
   destinations of one tag. If that screen offers only to make a new combined tag ID, stop: that
   would mean changing the GTM `Google Tag G-…` tag ID too, so ask before doing it.
7. **Then delete the Ads base tag in GTM.** **Tags →** `Google Tag AW-18351718445` **→ ⋮ →
   Delete**. Leave every `Ads - …` conversion tag and `Google Tag G-XZ2TDGSKMS` alone.
8. **Preview before publishing.** GTM **Preview** on `https://www.bhavano.com/`. In Tag
   Assistant and DevTools **Network** check:
   - exactly one Google tag fires (`G-XZ2TDGSKMS`) and its destinations include `AW-18351718445`;
   - one `page_view` per page load;
   - no `gtag/js?id=AW-…`, `fbevents.js`, `jsdelivr`, `facebook.com/tr` or `mpc-pilot` request;
     `googleadservices` / `ad.doubleclick.net/ccm` remarketing hits still go out;
   - an event with no GA4 tag of its own (open the post-ad form for `post_step_view`) still
     reaches GA4 once, and a dedicated one (save a search) fires its `GA4 - …` and `Ads - …` tags
     once each.

   Then publish: `python gtm_publish.py --dry-run` to see the diff against live, then
   `python gtm_publish.py --name "Trim: remove Meta Pixel, one gtag, extra linker"` (or
   **Submit → Publish** in the UI).
9. **Privacy wording, right after publishing.** Merge and deploy the web change that drops the
   Meta Pixel paragraphs from `/privacy` (`metaAds` now follows `NEXT_PUBLIC_META_PIXEL_ID`
   only). Deploy it **after** the publish, not before: while GTM still loads the Pixel, the page
   must keep saying so. The app's copy (`apps/mobile/app/privacy.tsx`) ships with the next app
   release. Saying more than is true until then is fine; saying less is not.
10. **After publishing.**
    - Same day: re-run PageSpeed desktop and mobile on `https://www.bhavano.com/` and compare TBT
      (desktop 550 ms, mobile 130 ms before); record the result here.
    - Within 1–3 days: Google Ads, **Goals → Conversions** and the Performance Max campaign status
      must not show "missing a Google tag" / "Misconfigured", and conversions keep arriving.
    - Within a week: GA4 page_view and `post_step_view` counts in line with the week before.

**Rollback (GTM side):** `python gtm_publish.py --rollback-to 17` republishes the current live
version. If you roll back, also roll back the privacy deploy, because the Pixel would be loading
again. The Google tag combine (step 6) is not undone by a GTM rollback. If Ads loses its base tag,
the rollback still restores `Google Tag AW-18351718445` inside GTM, which is what fixed it in
version 5.

**If Meta ads come back:** set `NEXT_PUBLIC_META_PIXEL_ID` (GitHub variable) for the
`layout.tsx` pixel, which also brings the `/privacy` wording back, and `META_PIXEL_ID` /
`META_CAPI_ACCESS_TOKEN` in the bff `.env`. Do not re-add a Pixel through GTM as well, or page
views count twice. Re-add the app privacy paragraph.

## Expected effect

- About 285 KB gzip / 1 MB raw less third-party script on every page (one gtag.js, `fbevents.js`
  and the jsdelivr bundle), `gtm.js` a little smaller (one custom template, two tags, a trigger,
  six variables), and two fewer cross-origin requests (`facebook.com/tr`, `mpc-pilot`).
- Lab TBT on desktop should drop noticeably: the Pixel alone was 278 ms, and one gtag.js is
  roughly a third of GTM/gtag's 642 ms. Not measured until step 10.
- Field INP: little direct effect, since the scripts already run after load and idle. Less
  main-thread work still lowers the chance that a visitor taps while GTM is busy.
