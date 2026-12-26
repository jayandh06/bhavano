# iPhone prices that follow the admin's platform fee

Asked by the owner on 2026-12-23, after the fee went from ₹50 to ₹99 in India (19 Dec) and to $10 in the US (23 Dec) while the iPhone app kept its old
price. The website and Android charge the admin's fee. The iPhone charges the price kept at Apple; the app shows that price live, so no app release is needed.

**Status 2026-12-23:** deployed to India and the US (bff and admin, `sha-059ab133`; no migration). Tested only against a stand-in for Apple, **never run against
Apple's real API**: no App Store Connect key is on either server, so nothing is sent yet. The admin panel was not opened while signed in on the live sites.

## What it does

- Admin, Plans, Platform fee: saving a changed fee saves it as before, then sends the matching prices to Apple. If Apple refuses, the fee stays saved and
  the panel says which product failed and why, with an Update button for each product.
- "Check iPhone prices" reads Apple's prices and changes nothing. With an unsaved fee typed in, it previews what saving would do.
- Eight products: `listingfee.{property,other}` = the fee; `publishfeature.{property,other}.{7,15,30}d` = the fee plus **Apple's own** current price of the
  matching `boost.*` product, so buying together costs the same as buying apart. Changing a Featured price in admin does not change `boost.*` at Apple.
- Apple allows only certain prices: the nearest is used, the lower of two equally near.
- A fee of 0 leaves the products alone: the app does not sell them then.
- Without a key nothing is sent, and the panel says so.

## Rules that must hold

- **A change replaces the product's whole price list at Apple.** Every other country's own price, and any planned change, is sent back unchanged.
- **Each server sets its own country only** (India IND, US USA). When this country is the one Apple converts from, the other market's converted price
  is written down as its own price first, or it would move. Other countries follow Apple's conversion.
- Prices are sent from the saved fee, never from the request.
- Apple says a price increase cannot be reverted once in effect; it can be changed again.
- Setting a price does not put a product on sale. The panel flags one that is not sold in this country (`publishfeature.*` was set up for India only).

## Code

`apps/bff/src/payments/apple/`: `app-store-connect.client.ts` (signing, paging), `apple-prices.service.ts`, `apple-prices.controller.ts`
(`GET`/`POST /admin/apple-prices`). Admin: `ApplePricesPanel.tsx`, `PlatformFeeSettingsForm.tsx`. Request shapes follow Apple's OpenAPI file, version 4.6.1.

## To switch on (owner)

1. App Store Connect, Users and Access, Integrations, App Store Connect API: create a key with the **App Manager** role. This key can change much
   more than prices, so make a separate one for the servers, which can be revoked on its own.
2. On each server's env file set `APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID` and `APP_STORE_CONNECT_PRIVATE_KEY_BASE64` (the `.p8` file in base64
   on one line). Never in chat or in this repo.
3. Recreate only the bff on each server so it reads the new values (`up -d --no-deps --no-build bff`).
4. "Check iPhone prices", compare with App Store Connect, then Update **one** product and look at it in App Store Connect and the app before the rest.

## Not confirmed

How soon a new price shows in the app, and that a price change needs no review by Apple (its documents mention none). Step 4 answers both.
