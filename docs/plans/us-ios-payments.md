# US iPhone payments (Apple In-App Purchase)

## Status: built, switched off (2026-11-30)
The US iPhone app sells nothing yet. The purchase code is the one India's app already uses
([iOS In-App Purchase](ios-in-app-purchase.md)).

## As built
- **Switches** (`market.ts`): `iosPaymentsEnabled` (India on, US off) replaces `appPaymentsEnabled`, and no longer assumes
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
| `boost.property.7d` / `15d` / `30d` | $5 / $10 / $10 |
| `boost.other.7d` / `15d` / `30d` (storage) | $5 |
| `plus.1m` / `6m` / `12m` | $5 / $10 / $15 |
| `sellerslots.1m` | $5 |
| `agentpro.1m` | $10 |
| `credits.pack` | $5 |

Instant Alerts on its own has no Apple product.

## To switch on
1. Set the US storefront price of each product above, and check each is available in the United States.
2. India server `.env`: `APPLE_NOTIFICATIONS_FORWARD_URL=https://api.us.bhavano.com/payments/apple/notifications`. Deploy India
   (the forwarding code must be there).
3. App Store Connect, App Information, App Store Server Notifications, Version 2: both the production and sandbox addresses to
   `https://api.bhavano.com/payments/apple/notifications`. They were not set as of 2026-11-24.
4. Set the US `iosPaymentsEnabled: true`, update the legal page dates, deploy the US.
5. Build for TestFlight and buy each kind of product with a sandbox account; check a renewal and a refund reach the US server.
6. Submit the build for App Review.

## Check while testing
- One Apple ID with a plan bought in India's market, then buying a plan in the US market: Apple may answer with the existing
  subscription, which the US server cannot match to a US order.
- An unfinished purchase from one market replayed while the app is on the other stays unfinished and is retried; confirm it goes
  through after switching back.

## Not done
- The approved refund wording sends only **subscription** refunds to Apple; Apple also refunds one-time iPhone purchases
  (Featured, credits). Needs the owner's wording.
- Linking from the US app to website payment (allowed on the US storefront under a court order that is still being argued) was not
  built.
