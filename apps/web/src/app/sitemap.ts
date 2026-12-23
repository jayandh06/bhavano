import type { MetadataRoute } from "next";
import { fetchCities, fetchListingsSitemap } from "@/lib/bff";
import { buildBrowsePath, buildListingPath } from "@/lib/listingPath";
import { transactionGroupFor } from "@/lib/seoRoute";
import { postsFor } from "@/lib/blog/posts";
import { isThinAreaPage } from "@/lib/seoIndexing";
import { isOnGroupPage } from "@/lib/linkInventory";
import { buildMarket } from "@/lib/marketRobots";
import { toolLinks } from "@/lib/toolPaths";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://local.bhavano.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const market = buildMarket();
  // Not launched (the US): nothing to list, so a stray fetch of /us/sitemap.xml does not advertise noindexed pages.
  if (!market.indexable) return [];
  const isIndia = market.id === "in";
  const [allListings, cities] = await Promise.all([fetchListingsSitemap(), fetchCities(undefined, true).catch(() => [])]);
  // US listings nobody can contact are left out of browsing, so they are not offered to search engines either, and do not count
  // towards the browse pages below, which would be empty without them (docs/plans/us-fix-first.md). Never set in India.
  const listings = allListings.filter((listing) => !listing.hiddenFromBrowse);
  // The cities the ads target (`isPopular`) go first and rank above the rest. Google ignores
  // `priority`, Bing reads it; see docs/plans/focus-on-ad-target-cities.md.
  const topCityNames = new Set(cities.filter((city) => city.isPopular).map((city) => city.name));

  const listingEntries: MetadataRoute.Sitemap = listings.map((listing) => ({
    url: `${SITE_URL}${buildListingPath(listing)}`,
    lastModified: listing.updatedAt,
  }));

  // City-root, city+area, city+group, and city+group+category entries — one per distinct
  // combination actually present in the data (not a combinatorial city×area×group×category×facet
  // explosion) — the direct SEO payoff of the area-first city hierarchy: a real, indexable
  // landing page per locality ("apartments for rent in Koramangala"), not just per city.
  type BrowsePath = { path: string; cityName: string };
  const cityPaths = new Map<string, BrowsePath>();
  const areaPaths = new Map<string, BrowsePath>();
  const areaListingCounts = new Map<string, number>();
  // Newest real content change under each path, used as that page's <lastmod> (a hub is "modified" when one of its listings is, not on every request).
  const lastChange = new Map<string, string>();
  const note = (path: string, at: string) => {
    const seen = lastChange.get(path);
    if (!seen || at > seen) lastChange.set(path, at);
  };
  const groupPaths = new Map<string, BrowsePath>();
  const categoryPaths = new Map<string, BrowsePath>();

  for (const listing of listings) {
    const group = transactionGroupFor(listing.transactionType);
    const { cityName } = listing;
    const listingPath = (extra: Parameters<typeof buildBrowsePath>[0]) => buildBrowsePath(extra);

    if (!cityPaths.has(cityName)) {
      cityPaths.set(cityName, { cityName, path: buildBrowsePath({ cityName }) });
    }

    note(listingPath({ cityName }), listing.updatedAt);
    note(listingPath({ cityName, areaName: listing.area }), listing.updatedAt);
    const onGroupPage = isOnGroupPage(listing.category, group);
    if (onGroupPage) note(listingPath({ cityName, transactionGroup: group }), listing.updatedAt);
    note(listingPath({ cityName, transactionGroup: group, category: listing.category }), listing.updatedAt);
    const areaKey = `${cityName}|${listing.area}`;
    areaListingCounts.set(areaKey, (areaListingCounts.get(areaKey) ?? 0) + 1);
    if (!areaPaths.has(areaKey)) {
      areaPaths.set(areaKey, { cityName, path: buildBrowsePath({ cityName, areaName: listing.area }) });
    }

    const groupKey = `${cityName}|${group}`;
    if (onGroupPage && !groupPaths.has(groupKey)) {
      groupPaths.set(groupKey, { cityName, path: buildBrowsePath({ cityName, transactionGroup: group }) });
    }

    const categoryKey = `${groupKey}|${listing.category}`;
    if (!categoryPaths.has(categoryKey)) {
      categoryPaths.set(categoryKey, {
        cityName,
        path: buildBrowsePath({ cityName, transactionGroup: group, category: listing.category }),
      });
    }
  }

  const cityHubs = [...cityPaths.values()];
  const newestListing = listings.reduce<string | null>((m, l) => (!m || l.updatedAt > m ? l.updatedAt : m), null);
  // Thin area pages are noindex (see seoIndexing.ts), so they stay out of the sitemap too.
  const indexableAreas = [...areaPaths.entries()]
    .filter(([key]) => !isThinAreaPage(areaListingCounts.get(key) ?? 0))
    .map(([, entry]) => entry);
  const drillDowns = [...indexableAreas, ...groupPaths.values(), ...categoryPaths.values()];
  const isTop = (entry: BrowsePath) => topCityNames.has(entry.cityName);
  const toEntry = (entry: BrowsePath, priority: number): MetadataRoute.Sitemap[number] => ({
    url: `${SITE_URL}${entry.path}`,
    // Newest listing change under this page; omitted when unknown, which is honest, rather than "now".
    ...(lastChange.get(entry.path) ? { lastModified: new Date(lastChange.get(entry.path)!) } : {}),
    priority,
  });
  const browseEntries: MetadataRoute.Sitemap = [
    ...cityHubs.filter(isTop).map((entry) => toEntry(entry, 0.9)),
    ...drillDowns.filter(isTop).map((entry) => toEntry(entry, 0.8)),
    ...cityHubs.filter((entry) => !isTop(entry)).map((entry) => toEntry(entry, 0.6)),
    ...drillDowns.filter((entry) => !isTop(entry)).map((entry) => toEntry(entry, 0.5)),
  ];

  // Static informational pages. Previously absent, which left the legal/company pages
  // discoverable only by following footer links — the entity-disclosure pages in particular need
  // to be trivially reachable by a verification reviewer (see
  // docs/plans/finfolia-entity-disclosure.md). `robots.ts` already allows all of these.
  const staticEntries: MetadataRoute.Sitemap = [
    "/about",
    "/contact",
    "/help",
    "/trust",
    "/moving-to-a-new-city",
    "/blog",
    "/terms",
    "/privacy",
    "/premium",
    "/tools",
    ...toolLinks().map((tool) => tool.href),
    "/cities",
  ]
    // Each market lists its own calculators (lib/toolPaths.ts) and its own blog. The US build has no moving guide or plans page.
    .filter((path) => isIndia || !(path === "/moving-to-a-new-city" || path === "/premium"))
    .map((path) => ({ url: `${SITE_URL}${path}` }));

  // Each market's own articles (India's and the US's are separate lists; see docs/plans/us-blog.md).
  const blogEntries: MetadataRoute.Sitemap = postsFor(market.id).map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: new Date(post.updated ?? post.published),
  }));

  return [
    { url: SITE_URL, ...(newestListing ? { lastModified: new Date(newestListing) } : {}), priority: 1 },
    ...staticEntries,
    ...blogEntries,
    ...browseEntries,
    ...listingEntries,
  ];
}
