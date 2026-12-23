# Why some sellers pay the fee, some buy Featured, and some stop (2026-12-08)

## Status: analysis 2026-12-08. One fix built 2026-12-11: the fee-only message on leaving Preview (below).

Asked 2026-12-08: why do some sellers pay the platform fee, some buy Featured, and some stop when they see any payment, and
how do we fix it. India only. Source: production database (read-only), 2026-12-08, plus
[`consolidate-fee-and-featured-placement.md`](consolidate-fee-and-featured-placement.md),
[`traffic-and-paid-subscriptions-plan-2026-12.md`](traffic-and-paid-subscriptions-plan-2026-12.md) and
[`pricing-review-2026-12.md`](pricing-review-2026-12.md).

## The numbers

The ₹50 fee for property, PG, coworking and storage was switched on at 2026-12-05 08:36 UTC. In the same deploy, Preview
started saving the ad and Featured 15 days was pre-selected. Ads posted by sellers (not admin) since then: **77**, all from
first-time posters.

| Outcome | Ads | Share |
|---|---|---|
| Paid the ₹50 fee only | 16 | 21% |
| Paid fee and Featured (one payment, ₹179 to ₹749) | 7 | 9% |
| Did not pay; put live later by staff (on average 6.4 h after creation) | 36 | 47% |
| Did not pay; still waiting (Awaiting payment) | 18 | 23% |

- Of the 18 still waiting, **15 never pressed Pay** (`previewOnly`): they stopped on the Preview screen when they saw the price.
- **Abandoned Razorpay checkouts:** 6 orders were opened and not paid; 5 of them were fee plus pre-selected Featured (₹449 to
  ₹649), 1 was ₹50 only. One seller retried ₹449 three times before it went through.
- Featured share of posted ads: 9% (7 of 77) against 6.5% (20 of 306) in the 14 days before. Small sample.
- Unpaid sellers are not lapsed customers: none of the 18 waiting sellers has a live ad or has ever paid.
- Payment share does not track listing price: in the last 30 days paid and stuck ads are spread across the low, middle
  and high price thirds for rent and sale.

Three days of data, and staff force-publishing mixes the picture. Treat the shares as indicative.

## Why the three groups behave differently

1. **Featured buyers have a costly vacancy and urgency.** PG operators (27% bought Featured in Nov), sellers of higher-value
   homes and plots, landlords with an empty flat. For them, ₹449 is small against a month's rent or a broker's fee, and they
   want results now. It is the same group that bought before the fee.
2. **Fee-only payers see ₹50 as a small toll.** They trust the site enough, the amount does not need a decision, and
   pre-selected Featured did not put them off: they removed it or skipped it.
3. **Leavers expected free.** Every alternative they know (NoBroker, 99acres, MagicBricks, Housing, OLX, Facebook groups)
   lets them post free. They arrive from an ad, fill a long form, and only on the last screen learn there is a charge, from a
   brand they have never heard of, with no proof anyone will call. With Featured pre-selected, the first total they see is
   ₹449 or more, not ₹50. This reads as a surprise charge, and the cheapest decision is to close the tab.
4. **The fee is not really enforced.** Staff put 36 unpaid ads live within hours. That is fair to leavers but unfair to the 23
   who paid, and once it is known, it teaches sellers that waiting is free.

## How to fix it, in order

1. **Stop pre-selecting Featured.** The total a seller first sees should be ₹50. Five of six abandoned checkouts were the
   pre-selected total, and the one-screen plan already says to go back if posting drops. Offer Featured as an upgrade next to
   the fee line ("Add Featured, ₹399"), and again on the confirmation screen.
2. **Not now (owner, 2026-12-12).** **Make the free path official and slower, and sell speed.** Staff already do this by hand. Turn it into a choice on
   Preview: "Free: goes live after review, within 24 hours" or "₹50: live now". Nobody is lost, payers get a real benefit,
   and the fee stops being a wall. The review queue becomes a product, not a back door.
3. **Say the price at the start.** Show "₹50 to go live instantly, or free after review" on the post landing card and the
   first step, not only on Preview. Check Google Ads copy and sitelinks for "free" claims that no longer hold.
4. **Lower the risk of paying.** A small guarantee: "No enquiry in 15 days? We refund the ₹50 or extend Featured 7 days
   free." Show the proof already measured: Featured ads got an interest on 78% against 20% (honest wording: owners who pay may
   post better ads). Show Razorpay, UPI and the refund policy beside the button.
5. **Price Featured by urgency, not only by price band.** Lead with Featured for PG, coworking and higher-value sale listings,
   where it already sells; keep it quieter for low-rent ads.
6. **Not now (owner, 2026-12-12), as it depends on fix 2.** **Recover the ones who stop.** The reminder sequence exists ([`unpublished-preview-reminder-sequence.md`](unpublished-preview-reminder-sequence.md));
   make its first message offer the free-review path, not just "finish paying".

## Decision: no free review path for now (2026-12-12)

**Superseded 2026-12-21:** the owner asked for unpaid ads to go live automatically after a wait, with the nudges saying so. Built
behind an admin switch that is off by default: [auto-release-unpaid-ads.md](auto-release-unpaid-ads.md).

The owner decided not to build the free review path (fix 2) or offer it in the reminders (fix 6) for now. Reminders keep
asking for the platform fee (R2 already says "Featured is optional"). Do not propose either again without new data. Unchanged
by this: staff can still publish unpaid ads by hand from the Awaiting payment tab; nothing tells sellers about it.

## Measure for two weeks after any change

Preview to live, Preview to paid, pre-selected vs chosen Featured, abandoned Razorpay orders, and how many ads staff publish
by hand.

## Fee-only message on leaving Preview (deployed 2026-12-11)

**Deployed 2026-12-11, web `sha-4b497bbb` (PR 289), India then US.** Health checks 200 on both; the new chunk is served on
`/post` and `/us/post`; `/post` loads in a browser with no console errors. The dialog itself was exercised by the CI e2e test, not
by hand in production (that would need a real ad on Preview). In the US it shows only where Featured is in the total.

Asked 2026-12-11: when a seller leaves Preview without paying, say they can post without Featured and pay only the platform
fee, and take Featured off for them. Partly covers fix 1 above (Featured is still pre-selected on arrival; it is removed only
when the seller starts to leave).

- **When:** Featured is in the total (`boostIntent` and a Featured amount above 0), Featured is optional (`allowSkippingBoost`
  not false), nothing is uploading, no checkout has started for this ad and no checkout error is showing. Once per post attempt
  (the wizard's life): going back to edit and returning to Preview does not show it again.
- **Triggers:** the ← Back button on Preview; the phone's or browser's Back (the Preview history entry is pushed again, so
  the seller stays on Preview); on desktop, the pointer leaving through the top of the window; on phones, coming back to the
  tab after switching away. The "Change: Photos · Location …" links do not trigger it: that is editing, not leaving.
  (Until the guided-questions change of 2026-12-12 they did: they go back through the browser's history, which the Back
  trigger took for the seller leaving. `ownBackRef` in `PostAdWizard.tsx` now tells the two apart.)
- **What happens:** Featured is taken off first (`chooseBoostPlan(null)`), so the Pay button and the money box already show
  the fee alone. The fee is not fixed: it is `platformFeeFor(category, …)` from Admin → Plans (loaded by
  `fetchPostAdPlanPricingAction`), so it follows the category and any change made in admin; ₹50 below is today's value.
  The dialog (`PreviewFeeOnlyDialog` in `PreviewPayBox.tsx`) says "Post for just ₹50 … Featured is optional. We
  have taken it off, so you only pay the ₹50 platform fee" (or "Post your ad free" where there is no fee). Buttons: **Pay ₹50
  and publish** (starts the normal Post flow), **Keep Featured (₹N more)** (puts the same duration back), and, after Back,
  **Go back and edit my ad**. Closing it leaves Featured off.
- **Measured by:** dataLayer events `fee_only_nudge_shown` / `_paid` / `_kept_featured` / `_closed` / `_back` with
  `trigger`, and admin Page visits entries `/post/fee-only-nudge?event=…&trigger=back|exit|return`. Admin → Page visits
  shows them in words ("Fee-only offer shown, Featured taken off (pressed Back)", "Fee-only offer — tapped Pay fee and
  publish", …) since 2026-12-12 (`trailEntry` in `apps/admin/src/lib/pageTrail.ts`). First day in production (2026-12-11, 6
  sessions reached Preview after the deploy): shown 3 times, one each by Back, mouse exit and returning to the tab; outcomes
  went back to edit, tapped Pay fee and publish, closed and stayed on Preview.
- **Web only.** The mobile app's Preview is unchanged.
- **Tested by** `apps/web/e2e/post-ad-preview-back.spec.ts` in CI (Back shows the message with Featured off, Keep Featured
  restores it, the next Back goes straight to the form). Not tried by hand locally (no local database on 2026-12-11).


## Preview drop-off after the ₹99 fee (read 2026-12-21, about noon IST; analysis only)

Read-only, production `Listing`, `Payment` and `PageView`. Web and app ads made by sellers. "₹50 fee" is 12 Dec to 19 Dec 18:00 IST;
"₹99 fee" is from then on. The ₹99 group is small, and its latest ads can still be paid.

| | ₹50 fee | ₹99 fee |
|---|---|---|
| Ads saved at Preview | 280 | 48 |
| Pressed Pay | 131 (47%) | 22 (46%) |
| Paid | 93 (33% of ads, 71% of those who pressed Pay) | 11 (23% of ads, 50% of those who pressed Pay) |

- **The share that stops at Preview did not change with the fee.** What fell is paying after pressing Pay, mostly on Android browsers (37 of 61
  before, 6 of 15 since; iPhone 22 of 24 and 3 of 3).
- **Login is not the leak:** of 276 sessions that reached Preview signed out, 250 saved an ad.
- **The form loses more people than Preview:** with the guided form, 13 to 18 Dec, 251 of 435 sessions (58%) that opened the details reached Preview.
  Those who answered the exit question named location (16) and photos (10).
- **The fee-only message comes late:** 132 ads saw it, 52 pressed Pay and 36 paid. Until then the only button is the total with Featured.
- **Featured still earns:** of the 93 paid orders under the ₹50 fee, 36 had opened with Featured in the total. Removing the pre-selection could cost more
  than it saves, and the owner asked for it to stay.
- The fee is not named before Preview (the ad landing card only stops saying "free").

## Post for the fee only, on Preview (deployed to India 2026-12-21)

**Deployed 2026-12-21 about 11:50 IST**, India `web` and `admin`, `sha-f7b088a6` (PR 360). US not deployed: the button never shows there.

A second button, "Post for ₹99 only", beside "Pay ₹N and publish" on Preview (`PreviewFeeOnlyButton` in `PreviewPayBox.tsx`). Featured is
still pre-selected, as the owner asked.

- **When:** a platform fee and Featured are both in the total, Featured may be left out (`allowSkippingBoost` not false), and no payment
  error is showing (after a cancelled payment the existing "Pay the platform fee only" does the same job). So it does not show for furniture
  and interiors (no fee) or in the US. The amount follows Admin, Plans.
- **What it does:** takes Featured off and starts the normal Post flow at once, so the payment window asks for the fee alone. It skips the
  "are you sure" dialog that the Skip link shows.
- **Phones:** a full-width row under Back and Pay in the pinned bar. From 640px it sits between them.
- **Recorded as:** `preview_fee_only_tapped` in the dataLayer and `/post/action?screen=preview&event=pay_fee_only` in Page visits, shown in
  admin as "Preview, tapped Post for the fee only".
- **Checked** 2026-12-21 at 320, 390 and 1280px against a stand-in API: the ad and the payment order were sent without Featured. The real
  Razorpay window was not opened. Web only; the mobile app is unchanged.
- **Measure for two weeks after deploy:** pressed Pay, paid, and rupees per saved ad against the ₹99 column above. The risk is fewer Featured
  sales: if rupees per saved ad fall, take the button off.

## Where ad visitors drop out of posting (read 2026-12-23, analysis only)

Read-only, India production `Visit`, `PageView`, `Listing`, `Payment`, and Google Ads. Visits from the nine India owner campaigns, 13 to 22 Dec
(guided form throughout), browser-confirmed only.

| Step | Visits | Kept from the step before |
|---|---|---|
| Landed | 1,704 | |
| Opened the form | 662 | 39% |
| Reached the questions | 630 | 95% |
| Answered at least one | 593 | 94% |
| Reached Preview | 355 | 60% |
| Ad saved | 321 | 90% |
| Ad live | 261 | 81% |

- **Inside the questions**, the screen people left from (recorded exits, no Preview): photos 51, size 35, location 28, rooms 20, price 15.
  Photos take a median 68 seconds and 112 visits put them off; title and description 51 seconds; location 32.
- **Sign-in is not the leak:** 20 of 311 visits asked to sign in did not reach Preview.
- **Saved ads stopped going live.** Of ads saved by these visitors, 33% were paid for on 13 to 18 Dec and 29% on 19 to 22 Dec, so the ₹99 fee
  shows no clear effect. Before, staff put the unpaid ones live by hand; the last release was on 21 Dec at 07:35 IST, and automatic
  release is off. 71 seller ads from 19 Dec on are waiting, 58 of them never past Preview.
- **Google sees it too.** "Post ad success", which the owner campaigns bid on, was 30 to 48 a day on 13 to 18 Dec, and 9 and 13 on 21 and 22 Dec.
  Fewer conversions at the same spend make the ₹80 target harder to meet, so the campaigns can be expected to bid less. That effect is not proven: the
  target and click cap were also cut on 21 Dec, and keywords moved groups on 23 Dec.
