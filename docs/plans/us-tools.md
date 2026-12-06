# US calculators (Tools section on www.bhavano.com/us)

Status: **built 2026-12-03, not deployed.** Asked for by the owner: "Enable tools for US domain with mortgage rate calculator and realty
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

## Decisions
- **No live interest rates.** There is no rate source, and showing rates invites reading them as offers. Every figure starts as an editable
  example, and each page says so and that the result is not a loan offer or advice.
- **No per-state tables** (property tax, transfer tax): they need upkeep, as with India's stamp duty. The visitor enters the figure.
- PMI is added only above 80% loan-to-value. Commission is labelled as optional.
- No US area converter.

## How the two markets share `/tools`
- India-only pages are in the route group `app/tools/(india)`, US-only ones in `app/tools/(us)`; each group's layout answers 404 in the
  other market. Route groups do not change addresses, so India's are unchanged.
- `/tools`, rent affordability and rent vs. buy exist in both, and each build draws its own.
- `lib/toolPaths.ts` is the list per market, used by the sitemap and the home page links.
- The Tools links in the header, menu, category tabs and footer now show in both markets.
- The maths is in `lib/usCalculatorFormulas.ts`. It is in the website, not `@bhavano/types`, because the app does not use it yet.

## SEO
Seven new indexable pages on the US site (the index and six calculators), added to `/us/sitemap.xml`. India's pages, links and sitemap
entries are unchanged.

## Checked
Website type check and tests (372). Local development server for each market: its own pages answer 200, the other's 404; sitemap and home
page links as listed. The mortgage calculator was looked at in a browser.

## Not covered
- The phone app still hides Tools in the US. On Android, which opens `/us` links in the app, a link to a US calculator lands on Home.
- The other calculators were not looked at in a browser, and no production build was run locally.
