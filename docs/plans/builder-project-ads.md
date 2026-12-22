# Paid promotion for builders: city and Pan India project ads (2026-12-20)

## Status: pilot version (section 8) deployed to India 2026-12-20, sha-a1b5edce (bff with migration, web); no sponsor yet; first 10 invitations sent 2026-12-21 (section 12)

India only. Builds on [`marketplace-strategy-like-99acres-nobroker-2026-12.md`](marketplace-strategy-like-99acres-nobroker-2026-12.md)
(which placed builders last, "once a city has meaningful organic traffic").

## 1. What we can sell today

Production, last 30 days, JS-confirmed non-bot web visits: 15,456 visits, 94,420 page views. Page views include posting and
account pages, so the pages that could carry an ad are fewer.

| City (visits landing on its pages) | Visits |
|---|---|
| Bengaluru | 1,990 |
| Chennai | 1,268 |
| Delhi NCR | 884 |
| Kolkata | 856 |
| Hyderabad | 588 |
| Pune | 454 |
| Mumbai | 361 |
| Ahmedabad / Jaipur / Coimbatore / Lucknow | 319 / 284 / 245 / 203 |

- Much of this audience came from owner-side ads, to post rather than to buy. Do not pitch it as "home buyers".
- Priced per view it is small: at ₹150 to ₹300 per thousand (an agency's figure for 99acres display, not a rate card), one
  slot on every page view would be about ₹14K to ₹28K a month, sold out. So **do not sell by impressions.** Large amounts need
  more buyer traffic first.

## 2. Products

| Product | Where it shows | Targeting |
|---|---|---|
| City sponsorship | Card at the top of that city's buy pages, locality pages and listing pages | One city |
| Pan India | Home page and buy pages in every city | All |
| Project page | `/projects/<slug>`: photos, plans, price range, RERA details, enquiry form | Included |
| Enquiry delivery | Enquiries sent to the builder, with consent | Included in the pilot; price per enquiry later |

Proposed price per month (untested):

| Place | Shared (rotates with up to 3 others) | Exclusive (no rotation) |
|---|---|---|
| Bengaluru, Chennai | ₹5,000 | ₹10,000 |
| Other cities | ₹2,500 | ₹5,000 |
| Pan India | ₹12,000 | ₹25,000 |

### Rotation

- Up to 4 sponsors per city and 4 Pan India. The limit is an admin setting. An exclusive sponsor takes the whole place
  (for Pan India, the whole Pan India share).
- One card per page view, chosen at random on the server (these pages already render per request), so shares even out
  over many views without keeping a turn counter.
- A city with both kinds: city sponsors get 3 of every 4 views, Pan India 1. A city with no city sponsor: Pan India gets
  all. A city with no Pan India sponsor: city sponsors get all.
- Exclusive city sponsor: it takes the city's 3 of 4; Pan India keeps its 1.
- Count views per campaign so each builder's report shows its real share. Never promise a number of views.
- A shared place means a quarter of an already small audience when full: about 500 Bengaluru landing visits each a month.
  Say so to sponsors, and keep the limit lower if enquiries are too few.

- Start with Bengaluru and Chennai only.
- **Founding offer:** the first 3 builders get one month free or at half price, in return for feedback and permission to quote
  results.
- Fixed fee, billed in advance with a GST invoice. No commission on sales.

## 3. Rules before any ad goes live

- **RERA:** registered projects only. The ad and project page carry the project's RERA number, the state authority's website and,
  where the state requires it, its QR code, readable, at the top right (MahaRERA, TNRERA and Goa specify placement or
  display). Check the number on the state register by hand before publishing. Have a lawyer confirm each state's current rule,
  and whether Bhavano counts as a real estate agent when it passes on enquiries. Sources are news reports, not the statutes.
- Label every placement "Sponsored". No "verified", "best" or ranking claims. The builder warrants the content in writing.
- **Consent:** the enquiry form names the builder who will get the person's number (unticked box). Update `/privacy`. Never give
  builders existing users' numbers.
- The builder guides (`builders-in-<city>`) say nobody paid to be listed. Keep sponsorship out of those lists, or change the
  wording to say which companies advertise.

## 4. SEO

- Render ads on the server; reserve their space so the page does not shift (CLS).
- Ad links to outside sites: `rel="sponsored"`.
- Project pages are new indexable URLs with slugs. Adding them to the sitemap needs the owner's confirmation.
- Existing URLs, titles and canonicals stay as they are.

## 5. Build (only after the gate in section 6)

| Piece | Notes |
|---|---|
| `Project`, `AdCampaign` (city or Pan India, shared or exclusive, start, end, status), daily impression and click counts, `ProjectEnquiry` | Additive migration |
| Admin: create project and campaign, upload creative, approve after RERA check, pause | Admin-entered; no builder login at first |
| Web: `SponsoredProject` card and `/projects/<slug>` | Choose by the city of the page being viewed, not by IP |
| Builder report: views, clicks, enquiries | Monthly, exportable; exclude bots and staff |

Mobile app placements and builder self-service come later.

## 6. Order

1. **Sell before building.** Make a two-page pitch with one mock ad. Talk to 10 mid-size builders in Bengaluru and Chennai with
   unsold inventory (RERA register, names in `packages/types/src/builderGuides.ts`), and their channel partners. Send from
   info@bhavano.com.
2. **Manual pilot.** For an interested builder, publish one project page and card by hand, free for one month.
3. **Gate:** 2 builders agree to pay. If not, stop and revisit after buyer traffic grows.
4. Build section 5, then add cities.

Track: enquiries per campaign, how many the builder could reach, site visits the builder reports, renewals.

## Pitch (drafted 2026-12-20, not sent)

`docs/pitch/builder-pitch.html` and its PDF are kept on the owner's PC and not committed (this repository is public), printed with headless
Edge. Two pages with an invented sample ad. It offers the **first month of a shared city sponsorship free** to the first 3 builders.
The product does not exist yet: a pilot needs at least the card and project page built. Refresh the visit figures before
sending if they are more than a month old.

## 7. Open decisions

- Prices and the founding offer.
- Which two cities.
- Who makes the builder calls.

## Sources

- [TNRERA ad guidelines](https://www.storyboard18.com/amp/how-it-works/tnrera-cracks-down-on-misleading-real-estate-ads-with-tough-new-guidelines-73314.htm)
- [MahaRERA display rules](https://squarefeatindia.com/maharera-mandates-prominent-display-of-project-details-in-advertisements-warns-of-penalties/)
- [UP RERA QR code](https://housing.com/news/up-rera-directs-promoters-to-publish-qr-code-in-all-brochures-and-advertisements)
- [99acres advertising, agency figures](https://smartads.in/services/digital/99acres-website-digital-advertising)

## 8. Built (2026-12-20)

The sponsored card, the project page and the enquiry form. India only. Built ahead of the gate in section 6 at the owner's
request. With no sponsor listed, nothing on the site changes except the privacy policy's new paragraph.

| Piece | Where |
|---|---|
| Sponsors, rotation, consent sentence | `packages/types/src/sponsored.ts` (tests in `apps/web/src/lib/sponsored.test.ts`) |
| Card | `SponsoredCard.tsx`: buy pages, city and area pages, sale listing pages (that city); home and national buy pages (Pan India). Not shown on the home page to ad visitors |
| Project page | `/projects/<slug>`. Ended campaign: stays up, `noindex`, no form. Not in the sitemap |
| Enquiry | `POST /projects/:slug/enquiries`; table `ProjectEnquiry`; emailed to the support inbox, which passes it on. Deleted after 12 months |
| Counts | `POST /projects/:slug/events` from the browser; table `SponsorStat` (views and clicks per day, project and placement) |

**To add a sponsor:** check the RERA registration on the state register; put photos, floor plans and the RERA QR code under
`apps/web/public/projects/<slug>/`; add an entry to `SPONSORED_PROJECTS`; `pnpm --filter @bhavano/types build`; commit; deploy
India `bff` (with migrate) and `web`.

**To preview the sample:** start web and BFF with `SPONSORED_PREVIEW=1` (ignored in production).

**Monthly report:** sum `SponsorStat` by `projectSlug`, and count `ProjectEnquiry` rows by `projectSlug`.

**Not built:** admin screens, a builder login, the mobile app. View counts include staff and repeat views. The deletion of a
user's account does not remove their enquiries (they are not linked to an account).

**Checked:** web and BFF unit tests, the request rules over HTTP, and in a browser against live listings with a stand-in for
the new endpoints. Not checked against a real database locally (Docker did not start); CI applies the migration.

Checked live after the deploy: health, home, buy page and privacy paragraph; no card (no sponsor); an enquiry for an unknown project is refused (404). No real enquiry or view has been written to the production database.

## 9. Builder outreach and responses (2026-12-20)

- `/builders` (India, `noindex`, not in the sitemap or menus): what a sponsorship includes and a form with consent. No prices.
- `POST /builder-leads` stores a `BuilderLead` and emails info@bhavano.com. A repeat from the same company and email is stored once.
  Deleted after 12 months.
- Admin: Outreach → Builder responses (`/builder-leads`), newest first. Read only.
- The invitation is sent from info@bhavano.com, by the owner or with their go-ahead. The contact list and draft are kept on the
  owner's PC, not in this public repository.

Section 9 deployed to India 2026-12-20, sha-c1412192 (bff with migration, web, admin). Checked live: `/builders` renders and is
`noindex`, the admin API refuses an anonymous call, an empty submission is rejected. No real response has been stored yet, and the
admin screen has not been viewed signed in.

## 10. Plot layouts (2026-12-20)

Sellers of plots in a layout are covered like builders. RERA registration is still required (layouts above the Act's small-project
limit must register; we do not take unregistered ones).

- `/builders` mentions layouts and asks "What are you selling?"; stored as `BuilderLead.sells` (`homes` or `plots`) and shown in admin.
- A sponsor entry takes `isLayout` (headings become "About the layout" and "Layout plan") and `approvals`.

## 11. Admin preview on the live site (2026-12-20)

A signed-in admin sees a card labelled "Preview" where no sponsor is running: a listed sponsor that has not started yet,
otherwise the sample (Bengaluru pages only, as a real Bengaluru sponsor would). The sample page `/projects/sample-greens-whitefield`
is a 404 for everyone else. Previews are not counted and take no enquiries.

## 12. First invitations (2026-12-21)

Sent 10 from info@bhavano.com with the owner's approval: 8 builders and 2 plot sellers (Bengaluru 5, Chennai 2, Hyderabad 2,
Coimbatore 1). The mail server accepted all 10; bounces and replies have not been checked. The emails offer the first 3 sign-ups, across
both groups, one free month of a shared city placement, and give no price. RERA numbers were copied from the companies' own sites
and must still be checked on the state registers before a card goes live. Who was contacted is recorded on the owner's PC only.
