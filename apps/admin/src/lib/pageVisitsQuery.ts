import type { AdminPageVisitIdentity, AdminPageVisitSort, AdminPageVisitTraffic, PageVisitsQuery } from "./bff";
import { marketDaysAgo, marketDayEnd, marketDayStart, marketToday } from "./dateRangeDefaults";
import { resolveDeviceFilter } from "./pageVisitDeviceFilter";
import { CLEAR_FILTERS_PARAM } from "./rememberedFilters";
import { str, type SearchParams } from "./searchParams";

/** What Page visits shows when the URL names no traffic filter. */
export const DEFAULT_TRAFFIC: AdminPageVisitTraffic = "humans";

/** `all` sends nothing; the rest are the BFF's `highlight` values, the same rules as the row colours. */
export const HIGHLIGHT_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All visits" },
  { value: "any", label: "Highlighted only" },
  { value: "ad", label: "Ad posted (live or pending)" },
  { value: "featured", label: "Featured listing" },
  { value: "requirement", label: "Requirement posted" },
  { value: "purchased", label: "Has purchased (any visit)" },
  { value: "purchased_here", label: "Paid in this visit" },
  { value: "active", label: "Active purchase now" },
];

/**
 * The BFF query for the Page visits filters in a URL, without paging: the table adds `offset` and `limit`, the CSV export
 * (B7) sends it as is. One builder, so the export can never filter differently from the table it was clicked on.
 * An absent date range is the last day, as on the page (which doesn't write the default into the URL).
 */
export function pageVisitsFilters(sp: SearchParams): Omit<PageVisitsQuery, "offset" | "limit"> {
  const highlightRaw = str(sp.highlight);
  const group = str(sp.group);
  const { deviceType, os } = resolveDeviceFilter(str(sp.deviceType), str(sp.os));
  return {
    from: marketDayStart(str(sp.from) ?? marketDaysAgo(1)),
    to: marketDayEnd(str(sp.to) ?? marketToday()),
    userId: str(sp.userId),
    identity: str(sp.identity) as AdminPageVisitIdentity | undefined,
    traffic: (str(sp.traffic) as AdminPageVisitTraffic | undefined) ?? DEFAULT_TRAFFIC,
    highlight: HIGHLIGHT_OPTIONS.some((o) => o.value === highlightRaw && o.value !== "all") ? highlightRaw : undefined,
    groupBy: group === "user_day" ? "user_day" : group === "user" ? "user" : undefined,
    deviceType,
    os,
    source: str(sp.source),
    medium: str(sp.medium),
    ip: str(sp.ip),
    campaignId: str(sp.campaignId),
    adGroupId: str(sp.adGroupId),
    landingPath: str(sp.landingPath),
    pagePath: str(sp.pagePath),
    city: str(sp.city),
    region: str(sp.region),
    country: str(sp.country),
    email: str(sp.email),
    phone: str(sp.phone),
    sort: str(sp.sort) as AdminPageVisitSort | undefined,
  };
}

/** Params that are about how the screen looks, not which rows it holds, so the export link leaves them out. */
const NOT_FILTERS = new Set(["page", "limit", "cols", "group", "userLabel", CLEAR_FILTERS_PARAM]);

/** The "Export CSV" link for the filters in this URL (B7). The route rebuilds the query with `pageVisitsFilters`. */
export function pageVisitsExportHref(sp: SearchParams): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(sp)) {
    const value = str(sp[key]);
    if (!NOT_FILTERS.has(key) && value) params.set(key, value);
  }
  const query = params.toString();
  return `/page-visits/export${query ? `?${query}` : ""}`;
}
