import Link from "next/link";
import type { City, ListingCategory } from "@bhavano/types";
import type { PublishedAreaOverviewLink } from "@bhavano/types/areaOverview";
import { JsonLd } from "@/components/JsonLd";
import { buildBrowsePath } from "@/lib/listingPath";
import { CATEGORY_LABELS, type TransactionGroup, categoryGroupsFor } from "@/lib/seoRoute";
import { newestFirst, postsFor } from "@/lib/blog/posts";
import { homeFaqs, homeSteps } from "@bhavano/types/homeContent";
import { isMarketCategory } from "@bhavano/types/market";
import { buildMarket } from "@/lib/marketRobots";
import { marketCopy } from "@/lib/marketCopy";
import { toolLinks } from "@/lib/toolPaths";
import { Icon, type IconName } from "./Icon";

// Market wording and category set (India's strings and lists unchanged): lib/marketCopy.ts.
const COPY = marketCopy();
const MARKET = buildMarket();

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://local.bhavano.com";

const ALL_BUY: { group: TransactionGroup; category: ListingCategory }[] = [
  { group: "buy", category: "apartment" },
  { group: "buy", category: "house" },
  { group: "buy", category: "villa" },
  { group: "buy", category: "condo" },
  { group: "buy", category: "townhouse" },
  { group: "buy", category: "multifamily" },
  { group: "buy", category: "manufactured" },
  { group: "buy", category: "plot" },
  { group: "buy", category: "commercial" },
];
const ALL_RENT: { group: TransactionGroup; category: ListingCategory }[] = [
  { group: "rent-lease", category: "apartment" },
  { group: "rent-lease", category: "house" },
  { group: "rent-lease", category: "villa" },
  { group: "rent-lease", category: "condo" },
  { group: "rent-lease", category: "townhouse" },
  { group: "rent-lease", category: "manufactured" },
  { group: "rent-lease", category: "room" },
  { group: "rent-lease", category: "commercial" },
  { group: "rent-lease", category: "pg" },
  { group: "rent-lease", category: "coworking" },
  { group: "rent-lease", category: "storage" },
];

// Only the categories the market offers: India lists all of them, the US drops plots, PG and coworking.
const offered = ({ group, category }: { group: TransactionGroup; category: ListingCategory }) =>
  isMarketCategory(MARKET.id, category) && categoryGroupsFor(category).includes(group);
const BUY = ALL_BUY.filter(offered);
const RENT = ALL_RENT.filter(offered);

/** The calculators linked from the home page; each market has some of these. */
const HOME_TOOL_PATHS = [
  "/tools/emi-calculator",
  "/tools/mortgage-calculator",
  "/tools/home-affordability-calculator",
  "/tools/rent-affordability-calculator",
  "/tools/rent-vs-buy-calculator",
  "/tools/area-unit-converter",
];
const TOOLS = HOME_TOOL_PATHS.flatMap((path) => toolLinks(MARKET.id).filter((tool) => tool.href === path));

/** Tile icons, from the existing set (no icon library). US-only categories borrow the nearest shape. */
const CATEGORY_ICON: Partial<Record<ListingCategory, IconName>> = {
  apartment: "catApartment",
  house: "catHouse",
  villa: "catVilla",
  condo: "catApartment",
  townhouse: "catHouse",
  multifamily: "building",
  manufactured: "catHouse",
  plot: "catPlot",
  commercial: "catCommercial",
  room: "bed",
  pg: "catPg",
  coworking: "catCoworking",
  storage: "catStorage",
};


/** Plain, server-rendered sections under the homepage's listings: category and city links, how it
 * works, owner call to action, tools and guides, and a visible FAQ with matching FAQPage markup.
 * They exist for people who scroll past the grid and for crawlers and answer engines, which need
 * real text and real links on the page rather than a grid alone. Shown only on the plain `/` view
 * (no filters, no city, page 1), where this content is true; filtered views stay as they are. */
export function HomeSeoSections({
  popularCities,
  popularAreas = [],
}: {
  popularCities: City[];
  /** Areas with a published overview, busiest first. The block is left out while there are none. */
  popularAreas?: PublishedAreaOverviewLink[];
}) {
  const faqs = homeFaqs(popularCities.map((c) => c.name), MARKET.id);

  const guides = newestFirst(postsFor(MARKET.id)).slice(0, 4);
  // Phase 5 of docs/plans/homepage-modernization.md: restyled, not restructured. Every heading
  // (H2 per section, the two H3s), every link and every anchor text is the same as before; only
  // the layout around them changed. Icons are the shared inline set and decorative (aria-hidden),
  // so they add nothing to the anchor text.
  const h2 = "font-lora text-[22px] sm:text-[24px] font-semibold m-0 mb-4 text-text";
  // A whole tile is the tap target (min 48px tall). `home-tile`, `home-tile-icon`, `home-row` and
  // `home-faq` are named classes in globals.css, not utility strings: they repeat dozens of times
  // and the markup ships twice (HTML + RSC payload), which put utility strings over the HTML budget.
  const tile = "home-tile";
  const tileIcon = "home-tile-icon";
  const tileGrid = "m-0 p-0 list-none grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-2.5";

  return (
    <div className="home-sections mt-16 max-w-[1100px] flex flex-col gap-14">
      <JsonLd
        data={{
          "@type": "WebSite",
          name: "Bhavano",
          url: SITE_URL,
          potentialAction: {
            "@type": "SearchAction",
            target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/?q={search_term_string}` },
            "query-input": "required name=search_term_string",
          },
        }}
      />
      <JsonLd
        data={{
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }}
      />

      <section aria-label="Browse by category">
        <h2 className={h2}>Browse properties by category</h2>
        <div className="flex flex-col gap-7">
          {(
            [
              ["Buy", BUY, "for sale"],
              ["Rent and lease", RENT, "for rent"],
            ] as const
          ).map(([label, items, suffix]) => (
            <div key={label}>
              <h3 className="text-[15px] font-bold m-0 mb-2.5 text-text-soft">{label}</h3>
              <ul className={tileGrid}>
                {items.map(({ group, category }) => (
                  <li key={`${group}-${category}`}>
                    <Link href={buildBrowsePath({ transactionGroup: group, category })} className={tile}>
                      {/* The badge is styled on the <svg> itself (no wrapper element per tile). */}
                      <Icon name={CATEGORY_ICON[category] ?? "building"} className={tileIcon} />
                      {CATEGORY_LABELS[category]} {suffix}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {popularCities.length > 0 && (
        <section aria-label="Browse by city">
          <h2 className={h2}>Browse listings by city</h2>
          {/* No icon per city: eleven copies of the same pin add bytes and say nothing. */}
          <ul className="m-0 p-0 list-none grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {popularCities.map((city) => (
              <li key={city.id}>
                <Link href={buildBrowsePath({ cityName: city.name })} className={`${tile} justify-center`}>
                  {city.name}
                </Link>
              </li>
            ))}
            <li>
              {/* Its own classes rather than `tile` plus overrides: two background utilities on one
                * element resolve by stylesheet order, not by which came last in the string. */}
              <Link
                href="/cities"
                className="flex items-center justify-center min-h-12 px-3.5 py-2.5 rounded-xl border border-dashed border-green/40 bg-surface-alt text-meta sm:text-[14px] font-bold text-green no-underline transition-colors hover:border-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
              >
                See all cities
              </Link>
            </li>
          </ul>
        </section>
      )}

      {popularAreas.length > 0 && (
        <section aria-label="Popular areas">
          <h2 className={h2}>Popular areas</h2>
          <div className="flex flex-wrap gap-2">
            {popularAreas.map((area) => (
              <Link
                key={area.areaId}
                href={buildBrowsePath({ cityName: area.cityName, areaName: area.areaName })}
                className="inline-flex items-center min-h-10 bg-surface border border-border rounded-full px-4 text-meta font-semibold text-text no-underline transition-colors hover:border-green/40 hover:text-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
              >
                {area.areaName}, {area.cityName}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section aria-label="How Bhavano works">
        <h2 className={h2}>How Bhavano works</h2>
        <ol className="m-0 p-0 list-none grid gap-3 sm:gap-4 sm:grid-cols-3">
          {homeSteps(MARKET.id).map((step, i) => (
            <li key={step.title} className="relative border border-border rounded-2xl p-5 bg-surface shadow-card">
              {/* "STEP n" stays the text (it was there before). The circle's digit is CSS generated
                * content, so the page text a crawler reads is unchanged rather than "1STEP 1". */}
              <div className="flex items-center gap-3 mb-2.5">
                <span
                  aria-hidden
                  data-n={i + 1}
                  className="flex items-center justify-center w-9 h-9 rounded-full bg-green text-on-green font-lora text-[17px] font-bold before:content-[attr(data-n)]"
                />
                <span className="text-2xs font-bold tracking-[0.06em] text-muted">STEP {i + 1}</span>
              </div>
              <div className="text-[16px] font-bold text-text mb-1">{step.title}</div>
              <p className="m-0 text-[14px] text-text-soft leading-relaxed">{step.text}</p>
            </li>
          ))}
        </ol>
        {COPY.listingsCheckedClaim && (
          <p className="mt-4 mb-0 text-[14px] text-text-soft">
            Every listing is checked before it goes live. Read what we check and what we do not in{" "}
            <Link href="/trust" className="text-green font-bold">
              Trust and Safety
            </Link>
            .
          </p>
        )}
      </section>

      {/* A band rather than a plain block: it is the one call to action down here. Token tint only,
        * the same treatment as the hero band at the top. */}
      <section
        aria-label="For owners and agents"
        className="rounded-2xl border border-border p-6 sm:p-8 bg-[image:var(--trellis-body),linear-gradient(160deg,var(--surface),var(--surface-alt))]"
      >
        <h2 className={h2}>Own or manage a property?</h2>
        <p className="m-0 mb-5 text-[15px] text-text-soft max-w-[720px] leading-relaxed">
          {COPY.ownerBlurb}
        </p>
        <Link
          href="/post"
          className="inline-flex items-center gap-2 bg-green text-on-green rounded-xl px-5 py-3 text-[15px] font-bold no-underline shadow-card transition-shadow hover:shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
        >
          Post your property
        </Link>
      </section>

      {/* Both the calculators and the articles are the market's own. */}
      <section aria-label="Tools and guides">
        <h2 className={h2}>Free tools and guides</h2>
        <div className="grid gap-x-6 gap-y-6 md:grid-cols-2">
          <ul className="m-0 p-0 list-none grid grid-cols-1 min-[420px]:grid-cols-2 gap-2.5 content-start">
            {TOOLS.map((tool) => (
              <li key={tool.href}>
                <Link href={tool.href} className={`${tile} h-full`}>
                  {tool.label}
                </Link>
              </li>
            ))}
          </ul>
          {/* Guides are long titles, so a stacked list of full-width rows reads better than tiles. */}
          <ul className="m-0 p-0 list-none flex flex-col rounded-2xl border border-border bg-surface shadow-card overflow-hidden">
            {guides.map((post) => (
              <li key={post.slug} className="border-b border-border last:border-b-0">
                <Link href={`/blog/${post.slug}`} className="home-row">
                  {post.title}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/blog"
                className="block px-4 py-3 text-[14px] font-bold text-green no-underline bg-surface-alt hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-green"
              >
                All guides
              </Link>
            </li>
          </ul>
        </div>
      </section>

      <section aria-label="Frequently asked questions">
        <h2 className={h2}>Frequently asked questions</h2>
        {/* Native <details>: no JS, and a closed answer is still in the HTML, so crawlers read it
          * and it stays identical to the FAQPage JSON-LD above (both come from homeFaqs). The first
          * one starts open so the section never reads as a wall of collapsed rows. */}
        <div className="max-w-[820px] rounded-2xl border border-border bg-surface shadow-card overflow-hidden">
          {faqs.map((f, i) => (
            <details key={f.question} open={i === 0} className="home-faq">
              {/* The open/closed arrow is drawn in CSS (.home-faq > summary::after), not an inline SVG per row. */}
              <summary>{f.question}</summary>
              <p>{f.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
