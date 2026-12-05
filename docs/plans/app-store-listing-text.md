# App Store listing text, corrected (draft, 2026-12-05)

Status on 2026-12-05:
- **App Store promotional text:** saved on the live version (1.6.0).
- **App Store description: still the old text.** Enter the one below when the next app version is created.
- **Google Play fee line:** sent for review.

Replaces text that did not match the product. One English text serves India and the US.

## What was checked (2026-12-05)
| Live claim | Finding |
|---|---|
| "No listing charges", "Post your listing free" | True now: `/plans/pricing` on both APIs shows every platform fee as 0. Free accounts have a limit on active listings (India 3, US 5). |
| "Boost ... for as little as a few rupees" | False. The lowest India boost on offer (15 days) is ₹29, and ₹179 or more for property. |
| "Early access to new listings before anyone else sees them" | Overstated. Plus gives early-access saved-search alerts; listings are public when live. |
| "Verified listings", "Real listings, real owners" | Overstated. `/trust` says automated checks and review, with no inspection or ownership check for every listing. Agents and bulk imports also post. |

The fee is an admin setting. **If it is ever turned on, change this text and the Play text.**

## Promotional text (170; can change at any time)
```text
Find homes, land and commercial space in India and the US. Browse without logging in, message owners and agents, and post your own listing.
```

## Description (changes go out with an app version)
```text
Bhavano is a property classifieds app for India and the United States. Browse without logging in.

WHAT YOU CAN FIND
• India: apartments, houses, villas, plots, PG accommodation, coworking desks, storage, commercial space, furniture and interiors
• United States: houses, apartments, condos, townhouses, manufactured homes, multi-family buildings, land, rooms, storage and commercial space

SEARCH
• Pick your city and area
• Filter by category and property type
• See photos, videos and the location on a map
• Save favourites, and set up alerts for new matches

TALK DIRECTLY
• Message owners and agents inside the app

POST YOUR LISTING
• Add photos, video and a map pin
• There is currently no fee to publish. Free accounts have a limit on active listings.
• Optional paid upgrades: Boost to show an ad higher in search results, and extra listing slots

OPTIONAL MEMBERSHIPS
• Bhavano Plus: early-access saved-search alerts, a Verified Buyer badge and priority in sellers' inboxes
• Agent/Broker Pro: more listing slots, a badge and a storefront page

Listings go through automated checks before they go live, and our team can review and take them down. We do not inspect properties or verify ownership of every listing.

Bhavano is owned and operated by Finfolia Technologies LLP.

Terms of Use (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://www.bhavano.com/privacy
```

## Google Play
The live full description says "A platform fee applies to publish a listing", which is not true now. Replace that
line with:

```text
• There is currently no fee to publish a listing. Free accounts have a limit on active listings.
```
