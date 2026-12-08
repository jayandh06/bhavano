# Blog on the US website

## Status: built (2026-12-01)
`www.bhavano.com/us/blog` with twelve articles (twenty-two from 2026-12-08, see "Topics"). Until now the US answered 404 for the blog, which was all India content.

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

Checked from search results, not by a lawyer. Have counsel look at the articles with the other US pages
([us-legal-pages.md](us-legal-pages.md)).

## Not done
- **Search engines:** the US is still not indexable, so nothing is indexed yet. The US sitemap still leaves the blog out
  (`app/sitemap.ts`); adding it needs the owner's confirmation and belongs to the US launch.
