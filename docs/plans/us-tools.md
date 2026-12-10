# US calculators (Tools section on www.bhavano.com/us)

Status: first six **built 2026-12-03** and live on www.bhavano.com/us (seen answering 200 on 2026-12-10). Six more **built and deployed 2026-12-10** (US web `sha-2d0b8b3b`, release `20261210123034_2d0b8b3b`)
(see "Second batch" below). Asked for by the owner: "Enable tools for US domain with mortgage rate calculator and realty
based tools used in US". Follows [tools-calculators-section.md](tools-calculators-section.md), which is India's.

## Calculators

| Address (under `/us`) | What it works out |
|---|---|
| `/tools/mortgage-calculator` | Monthly payment: principal and interest, property tax, insurance, HOA dues, PMI |
| `/tools/home-affordability-calculator` | Highest price within two debt-to-income limits (28% housing, 36% all debts, both editable) |
| `/tools/rent-affordability-calculator` | A share of income (30%), and the three-times-rent figure |
| `/tools/rent-vs-buy-calculator` | Cost of renting against owning, including selling costs |
| `/tools/refinance-calculator` | Monthly change, break-even month, lifetime cost |
| `/tools/home-sale-proceeds-calculator` | Price less payoff, commission, closing costs and repairs |
| `/tools/amortization-calculator` | Year-by-year schedule; time and interest an extra monthly payment saves |
| `/tools/debt-to-income-calculator` | Housing-only and all-debts DTI, against 36% / 43% / 50% reference bands |
| `/tools/closing-cost-calculator` | Cash to close: down payment + closing costs (% of price) + prepaids − credits − earnest money |
| `/tools/mortgage-points-calculator` | Cost of discount points, monthly saving, break-even month, net over years kept |
| `/tools/home-equity-calculator` | Equity, amount borrowable under a combined loan-to-value limit, payment as a fixed loan |
| `/tools/rental-property-calculator` | Net operating income, cap rate, monthly cash flow, cash-on-cash return |

## Decisions
- **No live interest rates.** There is no rate source, and showing rates invites reading them as offers. Every figure starts as an editable
  example, and each page says so and that the result is not a loan offer or advice.
- **No per-state tables** (property tax, transfer tax): they need upkeep, as with India's stamp duty. The visitor enters the figure.
- PMI is added only above 80% loan-to-value. Commission is labelled as optional.
- No US area converter.

## Second batch (2026-12-10)
Owner asked: "Add more tools related to realestate, mortgage, loan, etc for us domain". The last six rows above.
- Same rules as the first batch: editable example figures, no live rates, no per-state tables.
- Closing costs are a share of the **price**, not the loan, so a cash purchase still shows title and recording costs.
- DTI bands (36 / 43 / 50) are worded as common reference points, not any lender's rule.
- The rental calculator leaves out income tax and depreciation; maintenance is a share of gross rent, management of collected rent.
- The home equity payment assumes the full amount as a fixed-rate loan; the page says a HELOC's payments vary.
- Rejected for now: FHA/VA calculators (premium and funding-fee tables need upkeep) and a property tax calculator (per-state rates).
- Shared result line: `components/tools/us/ResultNote.tsx`. Not added to the home page links (`HOME_TOOL_PATHS`), only to `/tools`,
  `lib/toolPaths.ts` and so the sitemap.
- `.claude/launch.json` gained `web-us`: the US build on port 3020 against the live US API (read-only), since the layout needs an API.

## How the two markets share `/tools`
- India-only pages are in the route group `app/tools/(india)`, US-only ones in `app/tools/(us)`; each group's layout answers 404 in the
  other market. Route groups do not change addresses, so India's are unchanged.
- `/tools`, rent affordability and rent vs. buy exist in both, and each build draws its own.
- `lib/toolPaths.ts` is the list per market, used by the sitemap and the home page links.
- The Tools links in the header, menu, category tabs and footer now show in both markets.
- The maths is in `lib/usCalculatorFormulas.ts`. It is in the website, not `@bhavano/types`, because the app does not use it yet.

## SEO
Second batch: six more indexable US pages, each with an FAQ block and FAQPage JSON-LD, added to `/us/sitemap.xml` through
`lib/toolPaths.ts`. Nothing changes for India.

First batch: seven new indexable pages on the US site (the index and six calculators), added to `/us/sitemap.xml`. India's pages, links and sitemap
entries are unchanged.

## Checked
Website type check and tests (372). Local development server for each market: its own pages answer 200, the other's 404; sitemap and home
page links as listed. The mortgage calculator was looked at in a browser.

Second batch: website type check and tests (420), formulas unit-tested. On the local US build (`web-us`): all twelve calculators and
`/tools` answer 200, India's EMI page 404s, the sitemap lists the twelve, each new page renders a result, and the amortization page was
driven in a browser (changing the extra payment updates the result and schedule). Live after deploy: all twelve and `/tools` answer 200,
India 404s them, the US sitemap lists twelve, and the points calculator was driven on www.bhavano.com/us.

## Not covered
- The phone app still hides Tools in the US. On Android, which opens `/us` links in the app, a link to a US calculator lands on Home.
- The other calculators were not looked at in a browser, and no production build was run locally.
- Second batch: not looked at on a phone-width screen; the schedule table scrolls sideways if it has to. No production build run locally.
