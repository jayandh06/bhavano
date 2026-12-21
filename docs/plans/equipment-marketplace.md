# Equipment marketplace (rent and sell), on Bhavano's model (2026-12-20)

## Status: proposal. Nothing built.

A separate site where owners, rental companies and dealers list equipment for **rent** or **sale**, and buyers and hirers
contact them directly. We list; we do not own, rent out or deliver machines.

## What exists already (checked 2026-12-20)

| Site | Seen in page source |
|---|---|
| [InfraQuip](https://www.infraquip.in/) | Vendor posting behind login; rent only; no machines loaded |
| [Infrabid](https://www.infrabid.in/equipment) | Rent only; 8 hirer requirements, no owner listings seen |
| [Heavy Machinery Care](https://frontend.heavymachinerycare.com/) | Page did not load; title says buy, sell and rent |

Pages were read without running their scripts fully, so listings may have been missed. **Not checked:** IndiaMART, OLX,
DesiMachines, Justdial, and search volumes. IndiaMART and OLX may be the real competition.

## Validate before building (gate)

1. Pick two districts (candidates: Coimbatore, Hosur).
2. Check search demand for "<machine> on rent in <place>" and "used <machine> in <place>".
3. Count current, real listings there on IndiaMART, OLX and the sites above.
4. Call 20 owners and rental companies: would they list free, and would they pay for leads?

Go ahead only if demand exists, listings are thin or stale, and several owners say they would pay. Set the pass numbers
before making the calls.

### First check of the gate (2026-12-20)

**Search volume** (Google Keyword Planner web interface, Google search, English, average monthly searches
Dec 2025 to Nov 2026; Semrush had no API units and the Ads API token does not allow Keyword Planner):

| Term | India | Tamil Nadu | Coimbatore | Hosur |
|---|---|---|---|---|
| jcb rental near me | 2,900 | 880 | 90 | not in top 100 |
| scaffolding on rent | 4,400 | 480 | 50 | 10 |
| jcb on rent | 2,900 | 260 | 20 | 10 |
| crane on rent | 1,000 | 110 | 10 | 10 |
| used jcb | 1,300 | 90 | 10 | 10 |

Similar phrasings ("jcb for rent near me", "jcb rent per hour") add more, so totals are higher than any one row, but
Coimbatore stays in the hundreds at most and Hosur is at the smallest figure the tool shows. Only English-keyboard
searches were checked, not Tamil.

**Reading:** a one or two district launch cannot live on search traffic. If built, it should cover at least Tamil Nadu,
and probably India, with supply seeded district by district. This changes the "two districts" start below.

**IndiaMART, first results page, approximate seller counts:**

| Rental category | Coimbatore | Hosur |
|---|---|---|
| Earthmoving | ~25 | ~11 |
| JCB backhoe | ~10 | none local (the page showed all-India sellers) |
| Crane | ~18 | ~9, about 5 tagged Hosur |
| Concrete mixer | ~10 | 3 |
| Scaffolding | ~20 (includes some sale and unrelated items) | 5 |

Listings carry no dates, and city tags are sellers' service areas, so some sellers appear under both cities. OLX timed out,
Justdial refused automated reading, and DesiMachines has no city listings. Sale listings were not counted.

**Supply:** Coimbatore already has a fair number of rental sellers; Hosur is thinner. Listing counts do not show whether
these sellers answer. The gate is not passed: demand in these two districts is weak, and the owner calls are not done.

## Compared with Bhavano (2026-12-20)

| Coimbatore, monthly searches | Property | Equipment |
|---|---|---|
| Biggest term | pg near me 3,600 | jcb rental near me 90 |
| Next | houses for rent near me 2,900 | scaffolding on rent 50 |
| Rent / hire | house for rent 590 | jcb on rent 20 |
| Sale | house for sale 210 | used jcb 10 |

India-wide: pg near me 550,000 and house for rent 18,100, against scaffolding on rent 4,400 and jcb on rent 2,900.
Bhavano today (30 days to 2026-12-19, [break-even note](break-even-and-organic-forecast-2026-12.md)): ₹74,418 ad spend,
about ₹39,400 gross payments, 277 organic sessions in the latest week.

**Judgment, not calculated:** chance of revenue covering ad spend within 12 months, roughly even for Bhavano and under
1 in 6 for an equipment site. **Recommendation:** stay on Bhavano.

### Also considered: user-to-user used electronics (2026-12-20)

Keyword Planner, average monthly searches (India / Coimbatore): second hand mobile 165,000 / 720; sell old phone
90,500 / 260; second hand camera 14,800 / 70; second hand drone 4,400 / 20. **Not recommended:** low-value one-off sales,
strong incumbents, and fraud and stolen-device risk.

## First version

**Categories:** backhoe loader (JCB type), excavator, crane, road roller, concrete mixer, tipper, scaffolding.
Farm equipment comes later, since manufacturers already run their own rental apps.

**Listing fields**

| Common | Rent only | Sale only |
|---|---|---|
| Category, make, model, year | Rate per hour, day or month | Price, negotiable |
| Capacity, condition, hours used | Operator and fuel included | Ownership papers, registration (where it applies) |
| Photos, video, location | Minimum hire period, transport charge | Insurance validity, number of owners |
| Seller type: owner, rental company, dealer | Available now / from a date | |

**Flows:** free posting, search by place and category, contact the owner, save a search, post a requirement ("need a JCB
for 10 days"), admin moderation, "still available?" reminders.

**URLs and SEO:** readable slugs, never database ids: `/<city>/rent/<category>`, `/<city>/buy/<category>`. Server-rendered
pages, canonicals on filtered variants, sitemap. No empty city/category pages indexed.

## Code reuse

Bhavano's code is tied to property: about 334 of 1,540 TypeScript files mention category, 131 mention apartments and 86
mention BHK (a text search, so only a rough size). `ListingCategory` is a database enum.

| Option | Verdict |
|---|---|
| **A. New repo, copied from Bhavano** | **Recommended.** Cannot break Bhavano; property code can be deleted freely. Fixes must be ported by hand. |
| B. Same repo and code, switched by a setting (as US uses `MARKET`) | Shares fixes, but a new line of business differs far more than a new country did. |
| C. Equipment categories inside Bhavano | Rejected: dilutes property SEO and confuses users. |

- **Keep:** login and OTP, accounts, photos and video, locations, messaging, contact reveals, saved searches,
  requirements, payments and Featured, moderation, notifications, admin, analytics.
- **Rewrite:** listing model and categories, post form, search filters, cards and detail page, SEO pages and copy.
- **Remove at first:** schools, area and city overviews, calculators, blog content, US market code, mobile app.
- **Set up new:** name, domain, database, server (not the Bhavano hosts), payment, SMS, WhatsApp, ads and analytics accounts.

## Money

Free listing at first. Then, once owners get enquiries: Featured listings, monthly plans for rental companies and dealers,
paid contact reveals. No commission on deals at the start, since deals close by phone and cannot be tracked.

## Phases

1. Validation gate above.
2. Name and domain; new repo; listing model, post form, search and detail pages, web only.
3. Seed 100 or more real listings in the two districts, with each owner's consent. No copying from other sites.
4. Launch; measure enquiries per listing in 7 days and owner response rate.
5. Turn on Featured and plans; add districts; then consider an app.

## Risks

- Middlemen and phone-first owners may not list or respond.
- Sale fraud and stolen machines: check papers, offer report-a-listing, take no payment between buyer and seller.
- Availability goes stale quickly.
- It takes time away from Bhavano, which still needs more seeker demand.

## Open decisions

- Name and domain.
- First two districts.
- Option A or B for the code.
