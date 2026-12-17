# Blog content for backlinks

Articles alone do not earn backlinks; other sites link to something useful they can cite. This
adds five evergreen, link-worthy posts and a short outreach plan.

## Posts added (2026-10-18), in `packages/types/src/blogPosts.ts`
- `carpet-built-up-super-built-up-area`: explainer people cite when answering "which area is this".
- `rent-or-buy-questions`: links to the rent vs buy and affordability calculators.
- `home-loan-emi-explained`: links to the EMI, down payment and eligibility calculators.
- `flat-viewing-checklist`: a checklist, the most shared format.
- `write-a-property-listing-that-gets-enquiries`: for owners and agents, links to `/post`.

They follow the file's rules: no invented author, no prices or percentages, no legal or financial
advice. The calculators are the real linkable assets; posts point to them.

## Outreach (manual, not done)
- Offer the checklists and explainers to relocation, student, expat and HR blogs and forums that
  already write about moving or renting in Indian cities.
- Ask local communities (college groups, company relocation pages) to link the relevant checklist.
- Use the calculators as the pitch: "a free tool for your readers", not "link to our blog".
- Do not buy links or swap them in bulk; that risks a Google penalty.

## Second batch (2026-10-19): keyword-matched posts
Eight evergreen posts aimed at what people search in Bhavano's categories, each linking to the
matching listings page and to the relevant calculator or earlier post. Same rules as before: no
prices or statistics, no invented author, legal and financial notes where they matter.

| Post | Search intent | Links to |
|---|---|---|
| `buying-a-plot-checklist` | plots for sale, buying land | `/plot`, area converter, `/trust` |
| `real-estate-investment-basics` | property investment for beginners | `/buy/apartment`, rent vs buy and EMI tools |
| `ready-to-move-vs-under-construction` | ready to move vs under construction flats | `/buy/apartment` |
| `how-to-sell-your-house-or-flat-online` | sell house or flat online | `/post`, `/buy/house` |
| `how-to-find-reliable-tenants` | rent out house, find tenants | `/post`, `/rent-lease/house`, `/rent-lease/apartment` |
| `commercial-space-for-rent-what-to-check` | shop, office, warehouse for rent | `/rent-lease/commercial`, `/buy/commercial`, `/coworking` |
| `villa-or-apartment-which-to-choose` | villa vs apartment | `/buy/villa`, `/buy/apartment`, `/rent-lease/villa` |
| `storage-space-for-rent` | storage space for rent | `/storage`, `/moving-to-a-new-city` |

Category routes checked live before linking: `/plot`, `/pg`, `/coworking` and `/storage` are the
national roots (`/buy/plot` and similar redirect to them); `/buy` and `/rent-lease` work for
apartment, house, villa and commercial. The sitemap picks up new posts automatically. The mobile
app bundles the same posts, so they reach the app with the next release.

## Third batch (2026-10-19): approvals and documents
Six explainers on what each approval or document is, why a property that has it is more credible,
and what it does not prove. Written to the blog's rules (no figures, no legal advice, no invented
author) and each opens with a "general information, not legal advice; rules differ by state" note.

| Post | Covers |
|---|---|
| `property-approvals-documents-checklist` | the hub: title papers, land use, layout approval, building approvals, RERA; links to the rest |
| `rera-explained-for-home-buyers` | what the Act requires of builders, how to check a registration number, its limits |
| `dtcp-approved-plots-explained` | the state planning department's layout approval, why approved layouts are safer, how to check |
| `bda-approved-sites-bengaluru` | Bengaluru Development Authority layouts, how they differ from building-plan approval |
| `occupancy-certificate-and-completion-certificate` | commencement, completion and occupancy certificates, partial certificates, what to ask for |
| `a-khata-b-khata-bengaluru` | the khata record, A versus B, and what a khata does not prove |
| `construction-stage-to-buy-from-builder` | pre-launch to ready-to-move: what each stage offers and risks, apartment versus villa, who suits which stage, and the checks that apply at every stage |

**These are regulatory topics and must be reviewed by a qualified person before publishing.**
They were written from general knowledge, deliberately hedged, and the points most worth checking
are: which states DTCP approves layouts in, how Bengaluru's civic and planning bodies are named now,
what A and B khata mean in current practice and whether conversion schemes are open, and how
completion and occupancy certificates are combined in each state. Add a real reviewer's name as a
"reviewed by" line once one exists (see the authorship rules at the top of `blogPosts.ts`).

## Fourth batch (2026-10-20): "how to sell property online" pillar post
`how-to-sell-property-online-in-india` is a pillar guide for owners selling any property type
(flat, house, villa, plot, commercial). It walks the whole path (documents, pricing, listing,
posting, reach, safe visits, closing) and says where Bhavano helps at each step. It deliberately
claims only things the product does: browse-by-area search, map pin, WhatsApp sharing and the ad
poster with QR code, direct messaging, optional Featured (badge, higher placement, interest alerts,
daily recap), and an explicit "what Bhavano does not verify" section pointing to `/trust`. It does
not say "free" (ad copy was softened away from that) and gives no prices or percentages.
It overlaps with the shorter `how-to-sell-your-house-or-flat-online`; the two link to each other
and the new one is the one to promote.

**Internal backlinks added** (pass link equity and send readers to the guide):
`write-a-property-listing-that-gets-enquiries`, `how-to-sell-your-house-or-flat-online`,
`buying-a-plot-checklist` and `property-approvals-documents-checklist` now link to it. The pillar
links out to the listing, area, scam, plot, approvals, calculator, `/post`, `/trust` and moving pages.
New linked slugs were added to `KNOWN_ROUTES` in `apps/web/src/lib/blog/posts.test.ts`.

**External backlinks (manual, not done):**
- Pitch it to housing-society, RWA and resident-community newsletters and forums as a seller's
  checklist; the closing checklist is the quotable part.
- Offer it to personal-finance and NRI-property blogs (NRIs often sell remotely), alongside the EMI
  and eligibility calculators.
- Answer "how to sell a flat without a broker" questions on Quora and Reddit with a helpful answer
  that cites the guide, disclosing the Bhavano affiliation. No link swaps or purchased links.
- Share on Bhavano's own Facebook page and WhatsApp channels with the tracked link.

**Needs review before relying on it:** step 7 (agreement, registration, stamp duty, tax) is
generic and hedged; have a qualified person check it. Rebuild `packages/types` (done) so the mobile
bundle's committed `dist` carries the post; it reaches the app with the next release.

## Fifth batch (2026-10-21): answer-first posts for AI assistants and answer engines
Six posts written for the questions people put to ChatGPT, Perplexity, Google AI Overviews and similar tools. Each
opens with a one- or two-sentence direct answer, then uses question-style headings with a short answer under each,
lists and ordered steps (easy to quote), and links to the matching Bhavano listings, tools and earlier posts. They
follow the blog's rules: no prices, rents or percentages, no invented author, and a "general information, not legal
advice" note on the legal ones. The topics are not covered by the earlier 24 posts.

| Post | Question it answers | Links to |
|---|---|---|
| `what-does-bhk-mean` | What does 1 BHK, 2 BHK, 3 BHK, RK and studio mean? | area explainer, converter, apartments for rent and sale |
| `real-estate-terms-explained-india` | glossary: furnishing, token amount, lock-in, possession, sale deed, khata, RERA | hub linking the other new posts and the approvals posts |
| `security-deposit-for-rent-in-india` | How does a rental security deposit work and how do I get it back? | rental agreement, viewing checklist, affordability calculator |
| `verify-property-owner-before-paying-token` | How do I verify an owner before paying a token amount? | bad-ad guide, `/trust`, documents checklist |
| `freehold-vs-leasehold-property-india` | What is the difference between freehold and leasehold? | documents and plot checklists, listings |
| `society-maintenance-charges-explained` | What do maintenance charges, sinking fund and corpus fund cover? | calculators, viewing checklist, listings |

- **Review before relying on them.** `freehold-vs-leasehold-property-india`, `security-deposit-for-rent-in-india` and
  `verify-property-owner-before-paying-token` touch legal ground. They were written from general knowledge and
  hedged; have a qualified person read them and add a real "reviewed by" name when one exists.
- **Already in place:** every post gets `BlogPosting` and `BreadcrumbList` JSON-LD and is in the sitemap
  automatically; `robots.ts` does not block AI crawlers. The mobile app bundles the same posts (next release).
- **Done 2026-10-23:** `apps/web/public/llms.txt` (static; site summary, URL structure, main pages, guides,
  tools). Added after Semrush Site Audit flagged "Llms.txt not found" in its AI Search Health checks.
  It is hand-maintained: add new blog posts or tools to it when they ship.
- **Not done:** `FAQPage` markup on these posts (the blog renderer has no FAQ block; question headings carry the structure).
- **How to tell if it worked:** in Page visits, filter Source for `chatgpt.com`, `perplexity.ai`, `gemini.google.com`
  and `copilot.microsoft.com`; in Search Console, look at impressions on the six new URLs after a few weeks.

## Sixth batch (2026-10-21): ten finance and legal questions (scope agreed: concepts and formulas, no rate tables)
From a list of ten "AI-friendly" question topics. Five already existed, so those were extended instead of duplicated;
five were new. Every post opens with the direct answer, uses the question as a heading, and adds lists, formulas or
worked examples. Examples are marked "for illustration only". The posts do not quote rates, state-wise duty or tax
percentages: those change and would go stale (the blog's no-figures rule is kept, and the posts say where to look).

| # | Question | What was done |
|---|---|---|
| 1 | Rent or buy? | `rent-or-buy-questions` extended: side-by-side cost list and a break-even formula with a worked example (price growth needed to break even) |
| 2 | Down payment for a home loan | new `down-payment-for-a-home-loan`: LTV explained without quoting the cap, what the down payment must cover, effect on EMI |
| 3 | Is the title clear? | new `how-to-check-property-title-is-clear`: title search, encumbrance certificate, documents list, warning signs |
| 4 | Verify RERA registration | `rera-explained-for-home-buyers` extended with "what if the project is not registered" (the how-to-check steps already existed) |
| 5 | Ready-to-move or under-construction | `ready-to-move-vs-under-construction` extended: price, payment plan, possession risk, paperwork, tax (conceptual) |
| 6 | Documents to buy a flat | already covered by `property-approvals-documents-checklist` and the new title post; not rewritten |
| 7 | How is EMI calculated | `home-loan-emi-explained` extended: formula and a worked example, links to the calculators |
| 8 | Stamp duty and registration | new `stamp-duty-and-registration-charges-explained`: who pays, what decides it, how to find the figure; **no state-wise table** |
| 9 | Rental yield | new `how-to-calculate-rental-yield`: gross and net formulas and a worked example |
| 10 | Capital gains tax | new `capital-gains-tax-on-property-explained`: how the gain is worked out, holding period, indexation, Sections 54, 54EC, 54F; **no rates**, tax adviser disclaimer |

- Extended posts carry `updated: 2026-10-21`, which the page shows as the last-updated date and sends as `dateModified`.
- **Review needed before relying on them:** the title, stamp duty and capital gains posts are legal or tax topics written
  from general knowledge. Have a qualified person read them (and add a real "reviewed by" name when one exists).
- **Not done:** a state-wise stamp duty table and current LTV and tax figures (would need a sourced, dated data set and
  a test exemption); tables as a block type (the renderer has none, so lists carry the structure); matching Google Ads
  landing-page keywords (a separate change to the ad groups).

## Seventh batch (2026-11-16): around the deal
Six posts on the steps before and after a deal that no earlier post covered, in `packages/types/src/homeJourneyGuides.ts`
(appended to `POSTS`). Same rules: answer first, question headings, no prices, rents, rates or percentages, no invented author.

| Post | For | Links to |
|---|---|---|
| `how-to-photograph-your-property-for-a-listing` | owners: shot list, light, phone handling, per category | `/post`, `/contact` (help posting), listing-writing, bad-ad and selling guides |
| `how-to-set-the-right-rent-for-your-property` | owners: compare, adjust, what is included, reading the response | rent listings, area, maintenance, deposit, yield, tenants posts |
| `rented-flat-move-in-checklist` | tenants: documents, room-by-room check, inventory and meter readings | agreement, deposit, viewing checklist, rent listings |
| `new-flat-possession-snagging-checklist` | buyers from a builder: inspection kit, rooms, common areas, documents at possession | OC/CC, RERA, maintenance, construction-stage posts |
| `home-loan-process-and-documents-india` | buyers: stages, salaried and self-employed documents, delays, extra costs | eligibility, EMI and down payment tools; title, stamp duty, registration posts |
| `property-mutation-after-buying-india` | buyers and heirs: mutation vs registration, local names, documents, process | registration, khata, title, documents posts |

- **Added the same day:** `villa-and-house-handover-checklist`, the villa and independent house handover (new or resale): roof and
  terrace, water sources and tanks, drainage and septic, boundary and exterior, gated-community checks, a resale section (agreed
  fittings, final meter readings, dues cleared, keys), documents and after-handover steps. The new-flat snagging post links to it.
- The photo post was prompted by the post-ad funnel: photos are the most common blocker at Preview
  (`recover-sellers-who-leave-without-posting.md`), so it is a page worth linking from the form later.
- **Review before promoting:** the home loan and mutation posts are financial and legal topics written from general
  knowledge and hedged; the snagging post's RERA defect-liability paragraph deliberately gives no period.
- Covers: explicit motifs in `blogCovers.ts`. Added to `llms.txt` and `KNOWN_ROUTES`; `packages/types` rebuilt so the
  app bundle gets them with the next release. The sitemap picks them up automatically.

## Land record guides (2026-11-17)
Three guides in `packages/types/src/landRecordGuides.ts`, aimed at the land-record searches 99acres ranks for
and Bhavano does not (see `semrush-snapshot-2026-11.md`): `karnataka-bhoomi-rtc-pahani-explained`
(rtc online, Bhoomi), `mp-bhulekh-khasra-khatauni-explained` (mpbhulekh, mp bhulekh) and
`bhu-naksha-land-map-explained` (bhu naksha, state-agnostic). Each links to the plot listings, area converter,
title-check, mutation and plot-checklist posts. `ppp haryana` was left out: it is the Parivar Pehchan Patra
family ID, not a land record.
Written to the blog rules (no fees, prices or percentages; no invented author; legal note on top). Portals
rename menus and move pages, so only each portal's home address is named and no fee or deep link is quoted.
Sources were public third-party descriptions of the portals (web search returned no official pages), so
**someone who has used each portal and a lawyer should read them before they are promoted.** Expect low
conversion to listings; the searchers want the government site, so this is reach and links, not leads.
Next possible guides, only if these get impressions: Uttar Pradesh (bhulekh up), Jharkhand (jharbhoomi),
Chhattisgarh (cg bhuiyan), Gujarat (digital 7/12, anyror).

## Eighth batch (2026-12-17): four more city guides and four deal-stage guides
Eight posts in `packages/types/src/cityAndDealGuides.ts` (appended to `POSTS`; slugs added to `KNOWN_ROUTES` in `posts.test.ts`,
covers added to `blogCovers.ts`, listed in `apps/web/public/llms.txt`, `packages/types` rebuilt). Chosen from the gaps left by
`ai-visibility-backlinks-and-articles.md` (area guides existed only for Bengaluru, Hyderabad, Chennai and Pune) and from
`organic-traffic-plan-2026-12.md` action 5 (write guides close to a transaction rather than definitions).

| Post | Question it answers | Links to |
|---|---|---|
| `how-to-choose-an-area-to-live-in-mumbai` | Where should I live in Mumbai? (by train line, monsoon, society rules) | `/mumbai`, area-measure and title posts |
| `how-to-choose-an-area-to-live-in-delhi-ncr` | Where should I live in Delhi NCR? (city within the region, state rule differences) | `/delhi-ncr`, registration and stamp duty posts |
| `how-to-choose-an-area-to-live-in-kolkata` | Where should I live in Kolkata? (work district, building age, drainage) | `/kolkata`, title and mutation posts |
| `how-to-choose-an-area-to-live-in-ahmedabad` | Where should I live in Ahmedabad? (west vs east of the river, corridors) | `/ahmedabad`, RERA and plot posts |
| `how-to-negotiate-rent-with-a-landlord` | How do I negotiate rent? | rent listings, affordability calculator, deposit and agreement posts |
| `how-to-vacate-a-rented-flat-and-get-your-deposit-back` | How do I leave a rental and get the deposit back? | move-in checklist, deposit post |
| `first-time-home-buyer-checklist-india` | What are the steps to buy my first home? | hub linking the loan, title, registration, possession and all eight city guides |
| `joint-home-loan-and-co-ownership-explained` | Co-applicant vs co-owner: who goes on the loan and the title? | loan, title, stamp duty and capital gains posts |

Same rules as earlier batches: no prices, rents, rates or percentages (a test enforces it); no invented author. The area guides name
well-known neighbourhoods by commute and housing type only.

**Not done / not verified:**
- **Needs review before promoting:** `joint-home-loan-and-co-ownership-explained` (loan, tax and stamp-duty concession ground, written
  from general knowledge and hedged), the deposit-dispute paragraph in `how-to-vacate-a-rented-flat-and-get-your-deposit-back`, and the
  state-rules paragraph in the Delhi NCR guide.
- The four area lists were written from general knowledge and not checked against the live site's inventory; a local reader should check
  them, in particular which metro stations and corridors are open today.
- Not deployed. Merging and a web deploy are needed before the posts are live (India only; the US blog is separate, see `us-blog.md`).
  The app gets them with its next release.
- No Search Console data yet. Check impressions for the four city guides in about a month before writing more cities (Jaipur, Lucknow,
  Coimbatore have builder guides but no area guide).
