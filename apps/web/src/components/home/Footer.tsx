import Link from "next/link";
import type { Area, City } from "@bhavano/types";
import { SocialLinks } from "@/components/SocialLinks";
import {
  ENTITY_TAGLINE,
  SUPPORT_WHATSAPP_GREETING,
  entityCopyright,
  supportWhatsAppUrl,
} from "@bhavano/types/legalEntity";
import { fetchCities } from "@/lib/bff";
import { buildBrowsePath } from "@/lib/listingPath";
import { postHref } from "@/lib/postHref";
import { GooglePlayBadge } from "./GooglePlayBadge";
import { AppStoreBadge } from "./AppStoreBadge";
import { marketCopy } from "@/lib/marketCopy";
import { buildMarket } from "@/lib/marketRobots";

// Market wording (India's strings unchanged): lib/marketCopy.ts.
const COPY = marketCopy();

// Today's largest seeded city has 20 curated areas — this is a defensive ceiling against a
// future city accumulating far more user-added areas, not an active truncation. Cities are a
// fixed, admin-curated set (no user-growth path), so the city list itself is never capped.
const MAX_FOOTER_AREAS = 24;

const LOCATION_COLUMNS = 4;

/** Splits into at most `numColumns` roughly-even columns (fewer if there aren't enough items to
 * fill them) — used for the city/area lists, each of which reads as one wide block of
 * tightly-packed sub-columns rather than separate footer sections. */
function chunkIntoColumns<T>(items: T[], numColumns: number): T[][] {
  if (items.length === 0) return [];
  const perColumn = Math.ceil(items.length / numColumns);
  const columns: T[][] = [];
  for (let i = 0; i < items.length; i += perColumn) columns.push(items.slice(i, i + perColumn));
  return columns;
}

function LocationBlock({
  heading,
  items,
  viewAllHref,
  viewAllLabel,
}: {
  heading: string;
  items: { key: string; label: string; href: string }[];
  /** Appended after the columns as its own link — the footer only ever shows a curated subset
   * (see `Footer`'s own comment on `cityItems`), so this is how the full catalog stays reachable
   * without the footer itself growing without bound. */
  viewAllHref?: string;
  viewAllLabel?: string;
}) {
  if (items.length === 0 && !viewAllHref) return null;

  const columns = (
    <div className="flex gap-3">
      {chunkIntoColumns(items, LOCATION_COLUMNS).map((column, i) => (
        <div key={i} className="flex flex-col gap-2 text-[13px]">
          {/* prefetch={false} — this is the single densest link surface in the app: every city
            * plus up to MAX_FOOTER_AREAS areas, rendered twice (once per breakpoint, see the
            * note below), on every page. It exists for crawlers and for deliberate discovery,
            * not for navigation anyone is about to make, so prefetching it spends a full
            * uncached server render and a Postgres round-trip per link on pages nobody asked
            * for. Crawlers are unaffected: prefetch only governs the client router, never the
            * server-rendered <a href> they actually follow. */}
          {column.map((item) => (
            <Link key={item.key} href={item.href} prefetch={false}>
              {item.label}
            </Link>
          ))}
        </div>
      ))}
    </div>
  );

  const viewAll = viewAllHref && (
    <Link href={viewAllHref} prefetch={false} className="font-bold inline-block mt-2.5">
      {viewAllLabel ?? "View all →"}
    </Link>
  );

  // Two renders of the same links, one hidden per breakpoint — not one element whose open state
  // somehow differs by viewport, which plain HTML/CSS cannot express: <details>'s open/closed
  // state is a single boolean set once, so there is no way to have it start open on a wide
  // screen and closed on a narrow one without client JS measuring the viewport. Duplicating a
  // footer's worth of <a> tags is a real, known cost against page weight, but every link here
  // is static, server-rendered markup — not blocking JS — and it buys a toggle that needs none
  // either, which is the trade worth making for a list this size.
  //
  // Both copies carry the same links, so a crawler sees them in the DOM regardless of which is
  // visually hidden — the same footing Google already gives a "show more" accordion; this isn't
  // hiding a list from the crawler; it's controlling which of two identical menus a person sees.
  return (
    <div>
      <div className="hidden sm:block">
        <div className="font-bold text-[13px] text-on-green mb-2.5">{heading}</div>
        {columns}
        {viewAll}
      </div>
      <details className="sm:hidden group">
        <summary className="font-bold text-[13px] text-on-green mb-2.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center gap-1.5">
          {heading}
          <span className="text-[10px] text-on-green/75 transition-transform group-open:rotate-180">▾</span>
        </summary>
        <div className="mt-2.5">
          {columns}
          {viewAll}
        </div>
      </details>
    </div>
  );
}

/** Site-wide footer. On a `/{city}/...` browse page, shows **both** that city's areas (primary —
 * the more topically-relevant drill-down for someone already browsing that city, and the main
 * link source area pages have) **and** a curated "Browse Cities" list (secondary) — every page
 * links to every *popular* city hub, not just the homepage, so no popular city page is an
 * internal-linking island reachable only from Home (see
 * docs/plans/seo-all-cities-footer-links.md). Elsewhere (homepage, static/account pages), only
 * the cities list applies. Both close the gap left by `sitemap.ts` (which only lists a city/area
 * once it already has a listing) and by `MegaMenu`/`LocationPicker` (which never produce
 * crawlable links to a city/area on their own).
 *
 * Only `isPopular` cities render directly here, not every city — the catalog outgrew a footer
 * long ago (the plan doc above sized this against ~37 cities; it's well past that now), and an
 * unbounded per-page link list was itself feeding runaway crawler traffic (every page handing a
 * crawler 60+ fresh links to every other page). The full catalog is still one hop away via
 * "View all cities →" to /cities, which is what actually carries link equity to the long tail
 * now — every page still links there, and that hub links onward to everything. */
export async function Footer({
  currentCityName,
  cityAreas,
  allCities,
}: {
  /** Present on the `/{city}/...` browse pages — adds the "Areas in {City}" block above the
   * cities list, instead of the cities list being the only location block. */
  currentCityName?: string;
  cityAreas?: Area[];
  /** Every city. Fetched here if the caller doesn't already have it in scope, so every bare
   * `<Footer />` call site still gets a populated location block. Filtered to `isPopular` below —
   * see this function's own doc comment. */
  allCities?: City[];
}) {
  const cities = allCities ?? (await fetchCities(undefined, true).catch(() => []));

  const areaItems = (cityAreas ?? [])
    .slice(0, MAX_FOOTER_AREAS)
    .map((area) => ({ key: area.id, label: area.name, href: buildBrowsePath({ cityName: currentCityName!, areaName: area.name }) }));
  // Excludes the current city — linking a city page to itself under "Browse Cities" would be a
  // no-op link a user (or crawler) has no reason to follow from a page already there.
  const cityItems = cities
    .filter((city) => city.isPopular && city.name !== currentCityName)
    .map((city) => ({ key: city.id, label: city.name, href: buildBrowsePath({ cityName: city.name }) }));

  return (
    <section className="bg-green trellis-band text-on-green [&_a]:text-on-green [&_a:hover]:underline border-t border-[color:var(--gold)]/30 py-12 px-8">
      <div className="max-w-[1280px] 2xl:max-w-[1440px] mx-auto flex flex-wrap justify-between gap-8">
        <div className="max-w-[260px]">
          <div className="font-lora font-bold text-lg text-on-green mb-1.5">Bhavano</div>
          {/* Brand → legal entity link, on every page. DLT/telco header verification (and payment
              aggregator onboarding) rejects a site that names only the brand — see
              docs/plans/finfolia-entity-disclosure.md. */}
          <p className="text-[12.5px] text-on-green/85 leading-[1.6] m-0 mb-1.5">{ENTITY_TAGLINE}</p>
          <p className="text-[13px] text-on-green/85 leading-[1.6] m-0">
            {COPY.footerBlurb}
          </p>
          <SocialLinks className="mt-3" />
        </div>
        {currentCityName && <LocationBlock heading={`Areas in ${currentCityName}`} items={areaItems} />}
        <LocationBlock heading="Browse Cities" items={cityItems} viewAllHref="/cities" viewAllLabel="View all cities →" />
        <div>
          <div className="font-bold text-[13px] text-on-green mb-2.5">Company</div>
          {/* prefetch={false} on the whole footer, same reasoning as the location lists above —
            * a footer is on every page, so every one of these is a wasted uncached render on
            * almost every page view. /post additionally must not be prefetched for correctness:
            * it renders the city chip from a cookie at render time, so a copy prefetched from
            * another city's page bakes in the wrong city (see Header.tsx's note). */}
          <div className="flex flex-col gap-2 text-[13px]">
            <Link href={postHref(currentCityName, "footer")} prefetch={false}>
              Post an ad
            </Link>
            <Link href="/tools" prefetch={false}>Tools</Link>
            <Link href="/help" prefetch={false}>Help centre</Link>
            <Link href="/about" prefetch={false}>About us</Link>
            {/* Indian (+91) number, so India only. Plain <a>: it leaves the site. */}
            {COPY.indiaOrganization && (
              <a href={supportWhatsAppUrl(SUPPORT_WHATSAPP_GREETING)} target="_blank" rel="noopener noreferrer">
                Chat on WhatsApp
              </a>
            )}
          </div>
        </div>
        <div>
          <div className="font-bold text-[13px] text-on-green mb-2.5">Get the app</div>
          {/* Desktop gets a QR (a phone camera is the easy way from there); phones and tablets
            * get the Play badge, which opens the Play Store app directly. */}
          <div className="hidden lg:flex gap-3">
            {[
              { src: "/app-qr/footer.svg", alt: "QR code for the Bhavano app on Google Play", label: "Android" },
              { src: "/app-qr/ios-footer.svg", alt: "QR code for the Bhavano app on the App Store", label: "iPhone" },
            ].map((qr) => (
              <figure key={qr.label} className="m-0 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, nothing to optimise */}
                <img src={qr.src} alt={qr.alt} width={96} height={96} loading="lazy" className="rounded bg-white" />
                <figcaption className="text-[12px] text-on-green/75 mt-1.5">{qr.label}</figcaption>
              </figure>
            ))}
          </div>
          {/* Both badges below `lg`; html[data-ios] / html[data-android] (set before first paint) hide the
            * one that device can't use, so an iPhone sees only the App Store and an Android phone only Play. */}
          <div className="flex flex-wrap items-center gap-2 lg:hidden">
            <GooglePlayBadge placement="footer" height={44} className="[html[data-ios='1']_&]:hidden" />
            <AppStoreBadge placement="footer" height={44} hideOnAndroid />
          </div>
        </div>
      </div>
      <div className="max-w-[1280px] 2xl:max-w-[1440px] mx-auto mt-8 pt-5 border-t border-on-green/20 flex flex-wrap items-center justify-between gap-4">
        <span className="text-xs text-on-green/75">{entityCopyright(2026)}</span>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
          <Link href="/about" prefetch={false}>About Us</Link>
          <Link href="/trust" prefetch={false}>Trust &amp; Safety</Link>
          <Link href="/blog" prefetch={false}>Blog</Link>
          <Link href="/terms" prefetch={false}>Terms of Service</Link>
          <Link href="/privacy" prefetch={false}>Privacy Policy</Link>
          {buildMarket().paymentsEnabled && (
            <>
              <Link href="/refund-policy" prefetch={false}>Refund Policy</Link>
              <Link href="/delivery-policy" prefetch={false}>Delivery Policy</Link>
            </>
          )}
          <Link href="/contact" prefetch={false}>Contact Us</Link>
        </div>
      </div>
    </section>
  );
}
