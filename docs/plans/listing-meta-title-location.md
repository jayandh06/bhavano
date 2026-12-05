# Type and place in listing page titles

## Status: deployed 2026-12-05 (web, sha-f22a1185) to India and the US. Checked on three India listing pages; the US had no listings yet.

## Problem

Search Console (3 months to 2026-12-05) showed listing pages being seen and rarely opened. The `<title>` was only the
seller's title plus "— Bhavano": `Croissance Hub — Bhavano` was shown 536 times at about position 5 and clicked once.
The description began "Contact for price —". Neither said what the place was or where. Some of these searches want the
business's own site, so a better title will not win all of them.

## What changed (`apps/web/src/lib/listingMetaText.ts`)

**Title:** the seller's title, then only what it leaves out of type, area and city:
`Croissance Hub – Coworking in RBI Layout, Bengaluru`.

- A seller's own word for a home ("flat", "villa", "room", "BHK") counts for house, apartment and villa, so a flat
  filed as a house does not gain "– House".
- At most 65 characters. Over 52 the layout's " — Bhavano" is left off (`title.absolute`).
- A long seller title is cut (never below 25 characters) to make room, and what is missing is judged again on what is
  left. When type, area and city cannot all fit, the area goes first.

**Description:** `{Type} in {area}, {city}[, price]. {seller's description}`. A price on request is no longer
mentioned. Without a seller description, the listing's name and specs follow, which keeps the uniqueness fix in
[listing-meta-description-uniqueness.md](listing-meta-description-uniqueness.md). This replaces the wording described
there.

**Unchanged:** URLs, canonicals, indexing, the H1, Open Graph and Twitter titles, JSON-LD. The Open Graph and Twitter
*descriptions* reuse the meta description, so they changed with it.

## Checked

Unit tests, and a sample of 458 live listings: none over 65 characters; 4 titles without the city and 73 without the
area (long seller titles or long area names). One page rendered locally against the live API.

## After deploy

Google rewrites results only as it recrawls. Compare listing-page CTR in Search Console from early January 2027.
