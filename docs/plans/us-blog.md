# Blog on the US website

## Status: built (2026-12-01)
`www.bhavano.com/us/blog` with twelve articles (thirty-two from 2026-12-08, see "Topics"). Until now the US answered 404 for the blog, which was all India content.

## As built
- Articles are in `packages/types/src/usBlogPosts.ts`, the same shape as India's (`blogPosts.ts`). A web build serves only its own
  market's articles (`postsFor`, by the build-time market), so India's pages and addresses are unchanged and neither site has the
  other's.
- The US header, drawer, footer and home page ("Guides") link to it. Calculators and the moving guide stay India-only.
- Covers are the drawn scenes; no photographs.
- **Phone apps** (2026-12-01): the Blog chip, menu entry, home "Free guides" and screens show the chosen market's articles
  (`postsFor`, shared with the website). A link to another article of the same market, or to posting, opens in the app; other
  links open that market's website. Needs a new app build: iPhone build 23 does not have it.
- Rules (top of `usBlogPosts.ts`): plain general advice, no prices or percentages, no legal or financial advice, no invented
  authors, nothing about who a home or area suits, no claim that listings are checked. US spelling.

## Topics
Rental scams, signing a lease, fair tenant screening, steps to buying, condo / townhouse / house, HOA documents, assigned
schools, lead paint disclosure, buying land, manufactured homes, writing a fair listing, renting a room.

**Selling by owner (added 2026-12-08, ten articles):** how to sell without a realtor (step by step), the best way to sell
by owner, paperwork checklist, pricing, seller disclosures, showings and open houses, reviewing offers, closing, getting
the home ready, and buyers who have an agent. Aimed at the searches owners make ("sell house without realtor", "for sale
by owner paperwork"), each linking to the others and to posting. Same rules as the rest: no prices, percentages or tax
figures (FIRPTA and Form 1099-S are named, with "ask a tax professional"), no claim that Bhavano checks anything. "Realtor"
is used in titles and slugs because that is the search phrase; the body says "agent" (REALTOR® is a trade mark of the
National Association of Realtors). Not reviewed by a lawyer, like the first twelve. Deployed to the US website on
2026-12-08, image `sha-4ce72dca` (PR #270): `/us/blog` lists 22 articles and all ten new pages answer 200 with no console
errors. The phone apps show them after the next app build.

**For landlords (added 2026-12-08, ten articles):** renting out a home for the first time, setting the rent, what to put
in a lease, security deposits, move-in and move-out inspections, repairs and entry, assistance animals and accommodation
requests, collecting rent and late payments, renewing or ending a tenancy (evictions only through a court), and insurance,
records and taxes. Same rules. The assistance-animal article states only what the Fair Housing Act itself requires and says
that HUD withdrew its earlier guidance (FHEO-2013-01 and FHEO-2020-01) in 2025 and 2026, without repeating that guidance
as current; re-check this one first when revising. Taxes point to IRS Publication 527 and a tax professional. Not reviewed
by a lawyer. Deployed to the US website on 2026-12-09, image `sha-a49d51e7` (PR #272): `/us/blog` lists 32 articles
and all ten new pages answer 200 with no console errors.

## Sources for the federal rules stated (searched 2026-12-01; re-check when revising)
- Loan Estimate and Closing Disclosure timing:
  https://www.consumerfinance.gov/about-us/blog/loan-estimate-and-closing-disclosure-choose-right-home-loans
- Lead paint disclosure: https://epa.gov/lead/lead-based-paint-disclosure-rule-section-1018-title-x and
  https://hud.gov/program_offices/healthy_homes/enforcement/disclosure
- Fair housing and advertising: https://hud.gov/program_offices/fair_housing_equal_opp/advertising_and_marketing
- Rental scams: https://consumer.ftc.gov/articles/rental-listing-scams
- Tenant reports and adverse action: https://ftc.gov/business-guidance/resources/using-consumer-reports-what-landlords-need-know
- Manufactured homes: https://www.ecfr.gov/current/title-24/subtitle-B/chapter-XX/part-3282/
- Flood maps and cover: https://msc.fema.gov/portal/search
- Form 1099-S, who reports a real estate sale (searched 2026-12-08): https://www.irs.gov/instructions/i1099s
- FIRPTA withholding when the seller is a foreign person: https://www.irs.gov/individuals/international-taxpayers/firpta-withholding
- Buyer agreements and MLS compensation changes from 2024-08-17:
  https://www.nar.realtor/the-facts/what-the-nar-settlement-means-for-home-buyers-and-sellers
- Rental income and expenses (searched 2026-12-08): https://www.irs.gov/publications/p527
- Withdrawal of HUD fair housing guidance, including the assistance-animal notices:
  https://www.nar.realtor/washington-report/hud-withdraws-fair-housing-guidance-documents and
  https://public-inspection.federalregister.gov/2026-06624.pdf

Checked from search results, not by a lawyer. Have counsel look at the articles with the other US pages
([us-legal-pages.md](us-legal-pages.md)).

## Not done
- **Search engines:** on 2026-12-10 the owner confirmed adding the blog to the US sitemap. `app/sitemap.ts` now lists
  `/us/blog` and every US article (`postsFor(market.id)`), the same way India's are listed. Before that the articles were
  indexable but only reachable by following links from `/us/blog`. Not yet checked: whether Search Console has picked them up.
