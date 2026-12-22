# More owners sharing their ads (2026-12-21)

## Status: Phase 1 deployed to India 2026-12-21 about 15:35 IST (`web`, `admin`, `sha-e9155372`, PR 363); US not deployed; Phase 2 not started

India web first. Follows [`growth-beyond-google-ads.md`](growth-beyond-google-ads.md) (sharing, section 1) and item 13 of
[`traffic-and-paid-subscriptions-plan-2026-12.md`](traffic-and-paid-subscriptions-plan-2026-12.md).

## Where it stands (production, read-only, last 30 days)

| Measure | Figure |
|---|---|
| Ads posted by owners and now live | 759 |
| Tapped any share button on the "posted" screen | 69 (9%): 22 of 148 paid ads (15%), 47 of 611 unpaid (8%) |
| Ads whose owner opened My listings later | 244 (32%) |
| Visits from share links | 237, to 37 links |
| Visits per shared link | middle 2, best 44; 12 links had 5 or more |
| Share visitors who opened a second page | 56 of 237 |
| Interests from share visitors, new accounts from shares | 3 and 4 |
| Referral rewards ever given | 2 |
| Owners with no email | 404 of 737 (55%), reached only by WhatsApp or push |

The server records the "posted" page view itself when an ad goes live, so we cannot say how many of the 759 owners really saw that screen. Owners
whose unpaid ad is released by staff hours later most likely did not see a live ad there, so 9% understates how often the card is tapped when seen.

"Average 6 visits per shared ad" is misleading: three or four ads made most of it.

**Size of the prize (estimate).** About 3 visits come per tap. If taps go from 9% to 25%, that is roughly 400 more visits a month,
about 4% on top of today's India visits. Useful and free, mainly as enquiries for the owner, but it does not replace ads. So build the
small version, measure, and stop if it does not move.

## Why few share (what the screens show; causes are not proven)

1. On the "posted" screen the share card sits below the Featured offer and has three equal full-width buttons, two paragraphs and a poster note.
2. Its headline sells the referral reward ("earn a free Feature"), which has paid out twice, rather than enquiries.
3. In My listings, sharing is an icon with no words, among up to six buttons.
4. The "ad is live" WhatsApp message, the only one that reaches over half of owners, opens the ad page, which does not prompt its owner to share.
5. Owners whose ad goes live later (staff release) are never on a screen that asks them to share.

## Phase 1: built (web only)

1. **"Posted" screen card** (`OwnerWhatsAppShare`, prominent): headline "Get enquiries sooner: send your ad to your groups"; one full-width
   "Share on WhatsApp"; Facebook and poster as small buttons in one row; the reward in one line below. It stays **below** the Featured offer,
   where most Featured sales happen.
2. **My listings** (compact): "Share" beside the WhatsApp icon on active ads.
3. **Owner bar on the owner's own live ad page:** "Your ad is live. Send it to your groups" with the same button. The WhatsApp message's
   "View my ad" already opens this page, so **no new template or approval is needed**. Shown only to the signed-in owner, for a live ad.
4. **Every tap is counted in our database.** From My listings and the ad page:
   `/post/action?screen=share&event=share_whatsapp|share_facebook|share_poster&surface=my_listings|listing_page`, shown in admin as "Owner share".
   On the "posted" screen the taps stay under `screen=live`, so the 9% baseline is comparable.

The owner bar is at the top on phones and in the side panel from 1024px. It needs the owner to be signed in: someone who opens the WhatsApp
link in a browser where they are not signed in will not see it.

Checked 2026-12-21 at 320, 390 and 1280px against a stand-in API (nothing written to production): the ad page card and the My listings button
show, nothing overflows, and each tap is recorded. The "posted" screen uses the same card but was not opened. `e2e/owner-share.spec.ts` covers the
ad page and My listings; `listing-detail.spec.ts` checks that a guest does not see the card.

Constraints:
- The 2026-10-02 decision stands: Bhavano's own WhatsApp messages carry no share link.
- SEO: the owner bar is a small client component. Titles, canonical, structured data and server-rendered content do not change.
- Do not show it for an ad waiting for payment (sharing a page nobody can open).
- Mobile app unchanged. In the US the owner bar is off; the simpler card and the "Share" label are shared code and arrive with the next US deploy.

## Phase 2: only if Phase 1 works

- Day-3 reminder email: add "Share on WhatsApp" as a second button (today it only sells Featured).
- Show the result in My listings: "7 people opened your shared link", from `Visit.medium = 'share'`.
- The same card in the mobile app.
- For share visitors: more ads in the same area under the ad.

## Measure (two to three weeks after deploy)

- Taps per live ad: 9% now, aim 20%.
- Share visits per 30 days: 237 now, aim 500.
- Interests from share visitors: 3 now.
- **Guard:** Featured bought on the "posted" screen must not fall. If it does, put the old card back.
- If taps stay under 12%, stop and do not build Phase 2.

## Not doing

Cash or bigger rewards for sharing (abuse risk, and the current reward is barely used); sending share requests by WhatsApp or SMS (cost, and
a marketing template needs approval); posting ads into groups on the owner's behalf.
