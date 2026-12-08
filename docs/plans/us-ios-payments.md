# US iPhone payments (Apple In-App Purchase)

## Status: switched on, in testing (2026-11-30)
`iosPaymentsEnabled` is on for the US. Only a build made after that offers purchases, and only with the US market on
(`testflight-us` profile). No store release does yet. The purchase code is the one India's app already uses
([iOS In-App Purchase](ios-in-app-purchase.md)).

## As built
- **Switches** (`market.ts`): `iosPaymentsEnabled` (India on, US on) replaces `appPaymentsEnabled`, and no longer assumes
  Android sells too. Apple purchases and iPhone orders go by it.
- **Featured messages, nudges and expiry reminders** go out only where the website and both apps sell (`bothAppsSell`): a message
  cannot be aimed at one kind of phone. So **the US gets none until both US apps sell**.
- **Apple's notices** (renewals, refunds): Apple allows one production and one sandbox address per app, and one app serves both
  markets. India receives them. With `APPLE_NOTIFICATIONS_FORWARD_URL` set on India, a purchase India does not know is passed to
  the US server, still signed; the US verifies the signature itself. The order id (`appAccountToken`) decides where a purchase
  belongs. A failed delivery is answered with an error so Apple retries. A forwarded notice is marked and never forwarded again.
- **Wording:** the US Terms, Privacy and refund pages mention Apple once the switch is on. Change their dates in the same change.
- **Prices:** whatever App Store Connect says. The app shows Apple's price, never the website's.

## US prices to set in App Store Connect (website prices read 2026-11-30)
| Product id (after `com.finfolia.bhavano.`) | US price |
|---|---|
| `boost.property.7d` / `15d` / `30d` | $10 / $20 / $30 |
| `boost.other.7d` / `15d` / `30d` (storage) | $5 / $5 / $10 |
| `plus.1m` / `6m` / `12m` | $5 / $10 / $15 |
| `sellerslots.1m` | $5 |
| `agentpro.1m` | $10 |
| `credits.pack` | $5 |

Instant Alerts on its own has no Apple product.

**2026-12-05:** 30 days was doubled where it cost the same as 15 days. The US website prices and the two App Store
products (`boost.property.30d` to $20, `boost.other.30d` to $10) were changed that day.

**Later on 2026-12-05:** property Featured was raised to $10 / $20 / $30, website and App Store (see `pricing-review-2026-12.md`).

## To switch on
1. **Done 2026-11-30:** all 12 products are available in the United States as well as India, at the US prices above. India stays
   the base country and its prices were not changed. One-time products changed the same day; **subscription prices start
   2026-12-02** (until then the US shows Apple's converted prices). Plus 12 months required a monthly-commitment figure
   ($1.29) that Apple lists as not supported in the US.
   - **App availability:** the app was available only in India; the owner had the United States added on 2026-12-01
     ("Processing to Available", up to 24 hours). The live version then, 1.2.0, has no US market, so US downloads get the
     India app until a build with the US on is released.
   - All five subscriptions are in one subscription group ("Bhavano Plus"), so an Apple ID holds only one of Plus, Seller
     slots and Agent Pro at a time, in India too.
2. **Done 2026-11-30** (both stacks on `sha-940af44c`): India server `.env` has
   `APPLE_NOTIFICATIONS_FORWARD_URL=https://api.us.bhavano.com/payments/apple/notifications`. No real Apple notice has been
   forwarded yet.
3. **Done 2026-11-30:** App Store Connect, App Information, App Store Server Notifications: production and sandbox addresses
   are `https://api.bhavano.com/payments/apple/notifications` (the screen offered no version choice).
   - Found the same day: the one product opened (7-day property boost) is sold **only in India** (1 of 175 countries), base
     country India. So step 1 means adding the United States to each product, then setting its US price. Saving that was
     blocked by Apple's updated Developer Program License Agreement, which the account owner must review first.
4. **Done 2026-11-30:** US `iosPaymentsEnabled: true`, US refund page date moved, US deployed.
5. Build for TestFlight (`eas build --platform ios --profile testflight-us`, submit with the `production` submit profile) and
   buy each kind of product with a sandbox account; check a renewal and a refund reach the US server. Subscription prices
   are Apple's converted ones until 2026-12-02.
6. For the release: submit a build with the US on for App Review (the United States is already in the app's availability).
   - 2026-12-01: build **1.6.0 (24)** was made with `testflight-us` from master `4e320fa9` (blog, Commercial tab, AI writer hidden
     where the server has none). It built; its TestFlight submission sat queued on EAS for over an hour (build 23's took
     seconds) and then finished on its own overnight (EAS status 2026-12-02). Not yet seen in App Store Connect.
   - 2026-12-03: build **1.6.0 (25)** (`testflight-us`, master `1dc89f09`: login switches, US WhatsApp sign-in) built; its submission was still
     queued 26 minutes later. Android preview APK `bhavano-android-preview-29` built from the same commit.

## Check while testing
- **Prices follow the Apple Account's country, not the app's country setting** (seen 2026-12-01: the US market selected, an
  Indian account, rupee prices). Such a buyer pays India's price for a US ad, and the US server records it in rupees. Whether
  a TestFlight build honours the Sandbox Apple Account setting was not confirmed; third-party sources disagree.
- One Apple ID with a plan bought in India's market, then buying a plan in the US market: Apple may answer with the existing
  subscription, which the US server cannot match to a US order.
- An unfinished purchase from one market replayed while the app is on the other stays unfinished and is retried; confirm it goes
  through after switching back.

## Not done
- The approved refund wording sends only **subscription** refunds to Apple; Apple also refunds one-time iPhone purchases
  (Featured, credits). Needs the owner's wording.
- Linking from the US app to website payment (allowed on the US storefront under a court order that is still being argued) was not
  built.

## Fixed 2026-12-03: US purchases asked a signed-in person to sign in
`IosPurchaseBridge` (`app/_layout.tsx`) handed the sign-in to the purchase manager only when the app showed India, so every US iPhone purchase answered
"Please sign in to complete this purchase" and no US Apple purchase ever reached the server. It now hands it over wherever the app sells through Apple
(`iosPurchaseToken`, tested). Builds up to 1.6.0 (25) have the bug; a new build is needed.
