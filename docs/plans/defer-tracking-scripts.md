# Defer tracking scripts (Meta Pixel, GTM)

PageSpeed (desktop, 1 Nov 2026): score 69, Total Blocking Time 1,390 ms while FCP/LCP/CLS were good and real-user Core Web Vitals passed.
Tracking scripts were the main cause: GTM (with the GA4 and Ads tags) 511 KiB / ~970 ms blocking, Meta Pixel 270 KiB; our own chunks ~557 ms.

## Change
`apps/web/src/app/layout.tsx` defines `window.__bhavanoAfterIdle(fn)`, which runs `fn` on the first pointerdown / keydown / scroll / touchstart
or after 3.5 s. The Meta Pixel and GTM loaders still set up their queues immediately (`fbq` stub, `dataLayer`) but insert the remote script
through it. Events pushed before the script loads replay when it does, so none are lost (`lib/gtm.ts` only pushes to `dataLayer`).

## Caveats
- A visitor who leaves within 3.5 s without interacting is not seen by GA4 / Ads / Meta browser tags. Attribution used for conversions is
  server side (`bhavano_acq` cookie, `User.acquisition*`, Data Manager upload), so it is unaffected.
- Not done: removing duplicate tags inside the GTM container (needs the GTM console), trimming Pixel events.

## Caching (same PageSpeed pass)
"Use efficient cache lifetimes" (~252 KiB): optimised listing photos were cached 4 h and `/public` images (`/logo.png` etc.) had `max-age=0`.
`next.config.ts` now sets `images.minimumCacheTTL` to 30 days and a 30-day `Cache-Control` on `/logo.png`, `/badges`, `/app-qr`, `/blog/covers`
and `/photos`. Replacing one of these files under the same name will show the old copy for up to 30 days, so rename on change.

## Update 2026-12-05: load after page load + idle, not on first interaction
Mobile field INP (PageSpeed, 28 days) went from 159 ms (25 Oct) to 242 ms (5 Dec), failing Core Web Vitals; the whole window
is after this change shipped on 1 Nov. Firing on `pointerdown` / `touchstart` / `scroll` / `keydown` meant ~780 KiB of GTM + Pixel
started downloading and then running (~1.4 s of main-thread work on a mid phone) exactly while the visitor was tapping and
scrolling, so their next interactions waited behind it.

`__bhavanoAfterIdle(fn)` now waits for the window `load` event, then runs `fn` on the next `requestIdleCallback` (timeout 2 s;
`setTimeout` 1 s where idle callbacks are missing). No interaction trigger. Locally against production data: load at 1.23 s,
`gtm.js` requested at 1.76 s, `fbevents.js` at 1.86 s, without any input, and the queued `dataLayer` events replay.

Trade-offs:
- Visitors who stay without touching the page are now tracked sooner (about 1.5-2.5 s instead of 3.5 s), so slightly more bounces
  are seen by GA4 / Ads / Meta than with the 3.5 s timer.
- Lab Total Blocking Time may rise again (GTM now runs earlier in the PageSpeed window, as before 1 Nov). TBT is lab-only; INP is
  the field metric Google uses. Judge by field INP, and by the `[inp]` reports below.
- Confirming the cause: `InteractionReporter` (see `layout-shift-reporter.md`) logs the slowest interaction with the scripts that
  were running during it. If `gtm.js` / `fbevents.js` still show up there, move GTM later again (e.g. only after the first
  interaction has been painted), not back to on-interaction.
