# Layout shift reporter

PageSpeed field data (1 Nov 2026, mobile, 28 days): CLS 0.59 (fails), LCP 2.2 s, INP 183 ms. Lab runs and a phone-size scripted scroll of the
homepage show CLS about 0, so the shift only happens to real visitors (a late sign-in prompt, an in-app browser, another page, ...).

## What it does
`LayoutShiftReporter` (client leaf in the root layout) sums non-input layout shifts. When a visitor leaves a page with a total of 0.1 or more
it `sendBeacon`s `{cls, path, width, shifts[{value, at, sources}]}` to `/api/web-vitals/cls`, which writes one `[cls] {...}` line to the web
container log (shipped to Loki by Alloy). Path only (no query string), element selectors only (tag, id, 3 classes), no text.

## Reading it
Loki: `{container="bhavano-web-1"} |= "[cls]"`; or `docker logs bhavano-web-1 | grep "\[cls\]"` on the host. Group by `path` and by the first
`sources` entry, fix the biggest, then confirm in PageSpeed's field data (it lags: 28-day window).

## Remove
Delete the component, its layout line and the route once the cause is fixed.

## INP reporter (2026-12-05)
Same pattern for interaction latency. Mobile field INP was 242 ms (fails) while a desktop browser shows nothing slow.
`InteractionReporter` (client leaf next to `LayoutShiftReporter` in the root layout) keeps the slowest Event Timing entry with an
`interactionId` and the last 50 long animation frames. When a visitor leaves a page whose slowest interaction took 200 ms or more it
`sendBeacon`s `{inp, type, target, at, inputDelay, processing, presentation, path, width, scripts[{src, invoker, ms}]}` to
`/api/web-vitals/inp`, which writes one `[inp] {...}` line. `scripts` are the scripts of the long frames that overlapped the
interaction, biggest first: file name only (host added for third parties, never a query string). The report is built in
`lib/inpReport.ts` (unit-tested); selectors only, no text.

Reading it: Loki `{container="bhavano-web-1"} |= "[inp]"`. Group by `path` + `target`, and look at `inputDelay` (main thread busy
before the handler ran: usually third-party or hydration, see `scripts`) vs `processing` (our handler) vs `presentation` (rendering).
Remove with the CLS reporter once field INP is back under 200 ms.
