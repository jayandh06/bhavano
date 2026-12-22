import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import type { City } from "@bhavano/types";
import { buildBrowsePath } from "@/lib/listingPath";
import type { HomeIntent } from "@/lib/homeIntent";
import { HomeIntentRow } from "./HomeIntentRow";

/**
 * The plain homepage's first screen: H1, the one-line intro, a full search field on phones and the
 * popular cities as real links (homepage modernization Phase 3, docs/plans/homepage-modernization.md).
 *
 * Server component on purpose. Everything here except the search field is plain server-rendered
 * HTML, so crawlers see the heading and the city links without running JS, and nothing streams in
 * late to push the Featured rail (the LCP element) down. No image: a background photo would become
 * the LCP element and cost bytes; the band is a token tint only.
 *
 * The search field is phones only. From `sm` up the header already shows the full search bar; on a
 * phone the header only has an icon, which is why most phone visitors never searched.
 */
export function HomeHero({
  heading,
  intro,
  introShort,
  intents,
  cities,
  search,
}: {
  heading: string;
  intro: string;
  introShort: string;
  /** The Buy / Rent / Post row. Empty → no row (ad landings, which have their own card). */
  intents: HomeIntent[];
  /** Popular cities, in the order the header's city picker lists them. Empty → no chip row. */
  cities: City[];
  /** The same `SearchBar` element the header renders, or null to leave the field out (ad landings). */
  search: ReactNode | null;
}) {
  return (
    <section
      aria-labelledby="home-hero-heading"
      className="mb-5 -mx-4 sm:mx-0 px-4 sm:px-7 pt-5 pb-4 sm:pt-7 sm:pb-5 sm:rounded-2xl border-y sm:border border-border bg-[image:var(--trellis-body),linear-gradient(160deg,var(--surface),var(--surface-alt))]"
    >
      <h1 id="home-hero-heading" className="font-lora text-display sm:text-[32px] sm:leading-[1.2] font-semibold m-0 mb-1.5 text-text">
        {heading}
      </h1>
      {/* Same two versions as before the redesign: the full paragraph from sm up, one truncated line on phones. */}
      <p className="hidden sm:block text-[15px] text-text-soft m-0 max-w-[760px]">{intro}</p>
      <p className="sm:hidden truncate text-meta text-text-soft m-0">{introShort}</p>

      {intents.length > 0 && <HomeIntentRow intents={intents} />}

      {search && (
        // 50px is SearchBar's rendered height (12px padding + 24px line + 2px border); the fallback
        // reserves it so the field arriving cannot move the rail below.
        <div className="sm:hidden mt-3.5 min-h-[50px] flex">
          <Suspense fallback={<div aria-hidden className="h-[50px] flex-1 rounded-[10px] border border-border bg-surface" />}>
            {search}
          </Suspense>
        </div>
      )}

      {cities.length > 0 && (
        <nav aria-label="Popular cities" className="mt-3.5 sm:mt-4">
          {/* One row at every width: scrolls sideways on phones (snapping to each chip), and the
            * fixed height means a long city list can never wrap into a second row and shift the page.
            * scroll-px matches the padding: snapping aligns to the scrollport edge, not the padding,
            * so without it the first chip snaps flush against the screen edge. */}
          <ul className="m-0 p-0 list-none flex gap-2 h-9 overflow-x-auto overflow-y-hidden scrollbar-none snap-x snap-mandatory -mx-4 px-4 scroll-px-4 sm:mx-0 sm:px-0 sm:scroll-px-0">
            {cities.map((city) => (
              <li key={city.id} className="snap-start shrink-0">
                <Link
                  href={buildBrowsePath({ cityName: city.name })}
                  className="inline-flex items-center h-9 px-4 rounded-full border border-border bg-surface text-meta font-semibold text-text no-underline whitespace-nowrap transition-colors hover:border-green hover:text-green"
                >
                  {city.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </section>
  );
}
