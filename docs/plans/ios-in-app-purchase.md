# In-App Purchase for the iOS app only

## Status: server and app built (2026-10-16); not yet testable against Apple

Built and unit-tested, but **never exercised against the real App Store**: that needs the App
Store Connect setup below, a development build on a physical device, and a sandbox tester.

| Piece | Where |
|---|---|
| Shared product ids (the contract with App Store Connect) | `packages/types/src/appleProducts.ts` |
| Server: intent, verify, notifications | `apps/bff/src/payments/apple/` (+ migration `20261015120000_apple_in_app_purchase`) |
| Shared fulfilment (Razorpay webhook and Apple both call it) | `PaymentsService.fulfilPaidPayment` |
| App: purchase manager | `apps/mobile/src/lib/iosPurchases.ts` (+ `iosPurchasesClient.ts`) |
| App: purchase sheets | `apps/mobile/src/components/home/IosPurchaseSheets.tsx` |
| iOS branches | plans, boost button, boost offer card, posting wizard, account credits, listing "View contact", my listings |
| Build config | `expo-iap` plugin and iOS 16.4 target for iOS builds only; excluded from Android autolinking |

Server verification needs **no secret**: it checks Apple's signature against Apple's public root
certificates (bundled). The App Store Connect API/In-App Purchase `.p8` key is only for calling
Apple's server API (not used yet), so step 3 under "What only you can do" is not needed for v1.

What the app does NOT sell on iOS: Instant Alerts on their own. The listing platform fee is sold since
2026-12-05 (below).

**Posting with a boost on iOS (2026-10-20):** the ad is created held in `pending_checkout`, as on
Android/web, and the boost is bought through IAP before anything is shown as published. The server
(`PaymentsService.fulfilPaidPayment`, `listing_boost` branch) publishes a held ad when it verifies
the Apple boost purchase. A cancelled or failed purchase leaves the ad unpublished and the wizard
shows "Payment failed ... tap Post ad to try again" (create is idempotent on the client-generated id).
The Plans screen has a
"Pending payments" section (`PendingPayments.tsx`) listing held ads on both platforms: iOS reopens
the boost purchase sheet, Android reruns the Razorpay publish checkout. Not yet tested against a
sandbox purchase; no unit test yet for the held-ad publish branch.

Known gaps: refunded consumables are recorded but their benefit is not reversed (logged for a human
to review); there is no `GET` for Apple purchase history beyond the existing `/purchases` list;
boosts ignore the web's per-listing-value price bands (flat tiers only).

## Platform fee on iPhone (2026-12-05): built, not yet released or tested against Apple

- **Products:** two consumables, `com.finfolia.bhavano.listingfee.property` and `...listingfee.other` (same two tiers
  as boosts). Furniture and interiors have none, so a fee on them cannot be paid on iPhone.
- **Price:** whatever each product is set to in App Store Connect. The admin fee only decides *whether* a category owes
  it, so changing the rupee amount in admin does not change what iPhone users pay. The posting screen shows Apple's price.
- **Posting screen (2026-12-05, after build 30):** Featured options and "Due today" also show App Store prices, with
  no admin discount, saving or per-day line; with both chosen the two prices are listed ("₹49 + …"), not added.
- **Flow:** intent `{type: "listing_fee", listingId}` (owner only, and only while the held ad still owes the fee);
  fulfilment publishes the ad. With Featured chosen too there are two App Store purchases, fee first: if the second
  is cancelled the ad stays posted without Featured.
- **Where:** posting wizard, Plans → Pending payments, and "Complete payment to publish" in My listings (leads to Plans).
- **Skip routes closed (server):** while a fee is unpaid, a boost order or Apple boost intent is refused before any
  charge, and so is the "publish without Featured" cancel call. The website button now pays the fee alone.
- **Older iPhone builds** cannot pay the fee; they are refused a boost on a held ad rather than charged.

**App Store Connect (2026-12-05):** both products created, India and United States, ₹49 (India base; other prices
set by Apple), English name and description. Review screenshots added and submitted with 1.6.1 (33) on 2026-12-05 (see below). Apple IDs: property 6843277682, other 6843277861. The server and website
were deployed to India the same day (not the US).

**Fee switched on in India (2026-12-05):** ₹50 for homes, plots and commercial and for coworking, PG and storage
(furniture and interiors ₹0), at the owner's request, **before** the order below was complete: iPhone 1.6.1 (30) was
only in TestFlight, so people on the released 1.6.0 cannot pay it and their held ads stay hidden. The US fee is unset.

**Release order (the fee must be set last):**
1. Create both products in App Store Connect with a price point, and submit them with the build.
2. Deploy the server and website.
3. Release the new iPhone build and, once it is live, raise the forced-update minimum.
4. Sandbox-test a fee purchase.
5. Only then set the fee in admin → Plans.

**One notification address for every market (2026-11-30):** see [US iPhone payments](us-ios-payments.md) for how notices for
US purchases are passed to the US server.

## One payment for the fee and Featured (2026-12-05): built, submitted to App Review with 1.6.1 (33)

Apple sells one product per purchase, so the two together are their own consumables,
`com.finfolia.bhavano.publishfeature.{property|other}.{7d|15d|30d}` (six).

- **Intent:** `{type: "listing_fee_boost", listingId, boostDays}`. A separate type, so an older server rejects it instead
  of selling the fee alone. Same checks as `listing_fee`. One `listing_publish` payment carries the Featured days and
  Instant Alerts; fulfilment is the Razorpay combined checkout's.
- An iPhone purchase does not use up an Agent Pro Feature credit: the App Store charges its full price.
- **App:** posting wizard and Plans → Pending payments. While the App Store returns no price for a combined product, the
  app keeps the two purchases (fee, then Featured), so a build can ship before the products are approved.
- **Prices:** set per product in App Store Connect; nothing adds the two up. Each should be the fee plus that Featured
  price, because the Featured rows on the posting screen still show the Featured-only price.
- **Created 2026-12-05** in App Store Connect, India storefront only (the US has no platform fee), each with an
  English (U.S.) name and description. Where Apple has no exact price, the next one up was used:

  | `publishfeature.*` | 7d | 15d | 30d |
  | --- | --- | --- | --- |
  | `property` | ₹249 (for ₹248) | ₹399 (for ₹398) | ₹649 (for ₹648) |
  | `other` | ₹149 (for ₹148) | ₹249 (for ₹248) | ₹389 |

- **Submitted 2026-12-05:** iPhone 1.6.1 (33) went to App Review in one submission with all eight new products (the
  six above and the two `listingfee.*`). Each product's review screenshot is the posting Preview at the iPhone 6.7"
  size (1290×2796): the property one on the four property products, a PG ad on the four `other` ones. They were
  **not taken on a device**: the app's own Preview components were rendered with react-native-web in a throwaway
  copy (iPhone layout forced on, Apple prices filled in from the tables above), because no iPhone was at hand. If
  Apple questions them, replace them with device screenshots from TestFlight build 33. The server and website were
  already live. Still not tested against Apple's sandbox. Android 1.6.1 (19) went to Google review the same day.

## Original plan

**Trigger.** 2026-10-15, App Review rejected build 1.0.1 (21) under **Guideline 3.1.1**: "the
subscription plans can be purchased in the app using payment mechanisms other than In-App
Purchase." Our iOS build shows plan prices with "Choose …" buttons that open the website's
`/premium` in an in-app browser, which Apple treats as a call to action toward an outside payment.
`ios-app-store-release.md` recorded this risk in advance ("a workaround, not a resolution").

**Decision (2026-10-15):** build Apple In-App Purchase, **for iOS only**. Android and the website
keep Razorpay exactly as they are.

## What Apple requires

- Digital goods and services bought in the iOS app (subscriptions, boosts, credits, a publish fee)
  must use IAP. Apple takes 15% (Small Business Program, if eligible) or 30%.
- The iOS app must not carry buttons, links or prices that steer people to pay elsewhere. The
  current "open the website" buttons have to go on iOS even after IAP exists.
- Access bought elsewhere (web, Android) may still be used in the iOS app.
- Subscriptions need a **Restore Purchases** button and the auto-renewal disclosure (price, period,
  that it renews, links to Terms and Privacy) shown before purchase (Guideline 3.1.2).

## Where the iOS app sells things today (all must change)

| Surface | File | Today on iOS |
|---|---|---|
| Plans screen | `app/plans.tsx` | prices + "Choose …" opens `/premium` |
| Boost button | `components/home/BoostButton.tsx` | opens web boost checkout |
| Boost offer card (messages) | `components/home/BoostOfferMessageCard.tsx` | opens web |
| Boost after posting | `components/home/PostAdWizard.tsx` | opens web |
| Publish fee | `app/my-listings/index.tsx` | "Complete payment on website" |
| Contact reveal credits | `app/(tabs)/account.tsx`, listing detail | opens web |
| "Plans" menu entries | `HomeDrawer.tsx`, `UtilityBar.tsx` | open web |

## The product catalogue is the real design problem

Today prices are **admin-editable and dynamic** (per category, per duration, per unit, with
discount codes and referral credits). IAP prices are **fixed products with Apple price points**
chosen in App Store Connect. So iOS gets a fixed catalogue; admin price edits stop applying to iOS
until the product is changed in App Store Connect.

Proposed catalogue, from the current default settings (rupee amounts are the web prices today, not
final iOS prices: Apple's cut means iOS prices normally sit higher, which is a pricing decision):

| Product | Type | Web price today |
|---|---|---|
| Bhavano Plus, 1 month | auto-renewable subscription | ₹99 |
| Bhavano Plus, 6 months | auto-renewable subscription | ₹549 |
| Bhavano Plus, 12 months | auto-renewable subscription | ₹899 |
| Seller slot pack, monthly | auto-renewable subscription | ₹149 |
| Agent/Broker Pro, monthly (1 unit) | auto-renewable subscription | ₹499 per unit |
| Boost 7 / 15 / 30 days, property | consumable | ₹199 / 349 / 599 |
| Boost 7 / 15 / 30 days, coworking, PG, storage | consumable | ₹99 / 179 / 299 |
| Instant Alerts | consumable | from settings |
| Contact reveal credits pack | consumable | from settings |
| Listing publish fee | consumable | from settings |

Not translatable and dropped on iOS: **multi-unit Agent Pro** (IAP has no quantity; v1 sells one
unit), **discount codes** and **referral credits** (Apple promotional offers are a separate
mechanism), furniture and interiors boosts (those categories are paused).

## Design

**Library.** `expo-iap` (StoreKit 2, development build required, not Expo Go). RevenueCat is the
alternative: it takes over receipt validation and renewals but adds a third-party processor and
maps poorly to "this boost belongs to this listing". Verify the current `expo-iap` and Expo SDK 57
docs before writing code; `apps/mobile/AGENTS.md` requires reading the versioned docs first.

**Flow (mirrors the Razorpay order flow).**
1. App asks the server for a purchase **intent**: `POST /payments/apple/intent {type, listingId?, …}`.
   The server validates it (ownership, eligibility, which product), stores it, and returns a UUID
   and the product id.
2. App starts the StoreKit purchase with that UUID as the `appAccountToken`.
3. App sends the signed transaction to `POST /payments/apple/verify`. The server verifies the JWS
   with Apple's official server library (`@apple/app-store-server-library`) against Apple's root
   certificates, matches `appAccountToken` to the intent, and **fulfils through the same
   activation code as Razorpay** (`activateListingBoost`, `activateInstantAlerts`, the subscription
   grants, credit grants). Only then does the app finish the transaction.
4. **Idempotency:** a unique `transactionId` / `originalTransactionId` record, so a retried verify
   or a replayed notification can never grant twice.
5. **Renewals, cancellations, refunds:** App Store Server Notifications V2 to
   `POST /payments/apple/notifications`, verified the same way, extend or end the subscription and
   reverse refunded consumables.

**Schema.** An `ApplePurchaseIntent` and `AppleTransaction` table, and `apple` as a payment provider
on the existing payment record so purchase history (`/purchases`) lists both kinds.

**Client.** A `useIosPurchase` hook behind `Platform.OS === "ios"`; the plans, boost, publish and
credits surfaces each get an iOS branch that shows the StoreKit-localised price (`displayPrice`),
the subscription disclosure, and Restore Purchases. Android and web branches stay as they are.

## What only you can do (Apple side)

1. Accept the **Paid Applications Agreement** and complete bank and tax details in App Store Connect.
2. Create the products above (and the subscription group and its localisations) with their price
   points. Product ids are the contract between app and server.
3. Create an **In-App Purchase key** (a separate key type from the App Store Connect API key used
   for `eas submit`) and note the key id and issuer id. The server needs the `.p8`.
4. Set the **App Store Server Notifications** URL (production and sandbox) to the server endpoint.
5. Create **sandbox testers**, and enrol in the Small Business Program if eligible.
6. Add the products to the app version and submit them with the build. First-time IAP products are
   reviewed with the binary.

## Phases

1. **Decisions and Apple setup** (you): the catalogue and iOS prices, items above.
2. **Server:** schema, intent, verify, notifications, fulfilment reuse; unit tests with a mocked
   Apple verifier. Cannot be tested against real Apple until step 2 above exists.
3. **App:** `expo-iap`, development build, the purchase hook and the iOS branches, removal of the
   iOS link-outs.
4. **Sandbox and TestFlight testing** on a physical device, then resubmit with review notes
   explaining the IAP products and how the reviewer can test them.

This is a multi-week piece of work: most of the time is the Apple setup, device testing and App
Review of the IAP products, not the code.

## Interim option (recommended alongside this)

Ship an iOS build that **hides every price and web link-out** (iOS shows only what the account
already has) so the app can be approved now, and add IAP behind it as it is finished. It is about a
day of work, and it avoids sitting in rejection for the weeks IAP takes. Not decided yet.

## Open decisions

- Which products are in v1, and the iOS price points (Apple's commission means iOS prices normally
  differ from web).
- Drop multi-unit Agent Pro and discount codes on iOS?
- `expo-iap` (direct StoreKit 2, our own server verification) or RevenueCat?
- Do the interim "hide purchasing" release first?

## Admin Subscriptions page: Provider column and filter (2026-11-24)

The admin Subscriptions page lists every `Payment` row, Apple included (the iOS verify step writes a paid
row with `provider = apple`), but nothing on the page said which processor took the money, so an iOS boost
looked like any other "Feature" row and the Source filter (checkout origin) could not isolate iOS. The page
now has a **Provider** column (Razorpay / Apple (iOS)) and a **Provider** filter, backed by
`provider` on `GET /admin/payments` (`ListPaymentsDto`) and `AdminPaymentDto.provider`.

Checked in production on 2026-11-24: three Apple payments recorded and fulfilled (two 7-day property
boosts on 22 and 24 Nov, one sandbox Plus subscription on 18 Nov). `POST /payments/apple/notifications` has
**never** been called: App Store Server Notifications (V2, Production and Sandbox URLs in App Store Connect)
are not configured, so subscription renewals, cancellations and refunds do not reach the server. The 18 Nov
sandbox plan lapsed after a day and was never extended. This is step 4 under "What only you can do".
