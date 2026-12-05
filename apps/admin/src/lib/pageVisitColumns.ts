import { carriedValue, str, type SearchParams } from "./searchParams";
import { CLEAR_FILTERS_PARAM } from "./rememberedFilters";

/** The Page visits table's columns, in display order. `key` is what `?cols=` holds, so renaming one silently drops it
 * from saved links. `filter` is the query param of the column's header filter, if it has one: when the column is
 * hidden its filter still applies, carried as a hidden field so Apply doesn't drop it. Same `?cols=` shape as the
 * Listings table (AdminListingsTable's visibleColumnKeys). See docs/plans/admin-page-visits-v2-and-dark-theme.md B3. */
export const PAGE_VISIT_COLUMNS = [
  { key: "time", label: "Last active", defaultVisible: true, locked: true },
  { key: "user", label: "User", defaultVisible: true },
  { key: "email", label: "Email", defaultVisible: false, filter: "email" },
  { key: "phone", label: "Mobile", defaultVisible: false, filter: "phone" },
  { key: "pages", label: "Pages", defaultVisible: true, filter: "pagePath" },
  { key: "device", label: "Device", defaultVisible: true, filter: "deviceType" },
  { key: "source", label: "Source", defaultVisible: true, filter: "source" },
  { key: "medium", label: "Medium", defaultVisible: true, filter: "medium" },
  { key: "utmCampaign", label: "UTM campaign", defaultVisible: false },
  { key: "campaign", label: "Campaign", defaultVisible: true },
  { key: "adGroup", label: "Ad group", defaultVisible: false },
  { key: "gclid", label: "gclid", defaultVisible: false },
  { key: "landingPath", label: "Landing path", defaultVisible: true, filter: "landingPath" },
  { key: "ip", label: "IP", defaultVisible: false, filter: "ip" },
  { key: "city", label: "City", defaultVisible: true, filter: "city" },
  { key: "region", label: "Region", defaultVisible: false, filter: "region" },
  { key: "country", label: "Country", defaultVisible: false, filter: "country" },
] as const satisfies readonly { key: string; label: string; defaultVisible: boolean; locked?: boolean; filter?: string }[];

export type PageVisitColumnKey = (typeof PAGE_VISIT_COLUMNS)[number]["key"];

const DEFAULT_KEYS = PAGE_VISIT_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key);
const KNOWN = new Set<string>(PAGE_VISIT_COLUMNS.map((c) => c.key));

/** Which columns to show, from `?cols=`. Absent, empty or all-unknown falls back to the defaults, so an old or
 * mangled link never renders an empty table. The time column is always shown (it holds the highlight badges). */
export function visiblePageVisitColumns(raw: string | undefined): Set<PageVisitColumnKey> {
  const chosen = (raw ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter((k) => KNOWN.has(k)) as PageVisitColumnKey[];
  const keys = new Set<PageVisitColumnKey>(chosen.length > 0 ? chosen : DEFAULT_KEYS);
  keys.add("time");
  return keys;
}

/** Every current param except `page` and `drop`, as a URL search string builder. */
function carried(sp: SearchParams, drop: string[]): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (key === "page" || drop.includes(key)) continue;
    const v = carriedValue(key, value);
    if (v !== undefined) params.set(key, v);
  }
  return params;
}

/** A href with nothing left in it would be a bare /page-visits, which the remembered-filters middleware treats as
 * "bring back my last filters". Removing a filter or resetting columns must never do that. */
function hrefFor(params: URLSearchParams): string {
  if ([...params.keys()].length === 0) params.set(CLEAR_FILTERS_PARAM, "1");
  return `/page-visits?${params.toString()}`;
}

/** The link that shows or hides one column. Keys are written in registry order so the URL is stable. */
export function columnToggleHref(sp: SearchParams, visible: Set<PageVisitColumnKey>, key: PageVisitColumnKey): string {
  const next = new Set(visible);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  const params = carried(sp, ["cols"]);
  const ordered = PAGE_VISIT_COLUMNS.filter((c) => next.has(c.key)).map((c) => c.key);
  const isDefault = ordered.length === DEFAULT_KEYS.length && ordered.every((k, i) => k === DEFAULT_KEYS[i]);
  if (!isDefault) params.set("cols", ordered.join(","));
  return hrefFor(params);
}

export function columnResetHref(sp: SearchParams): string {
  return hrefFor(carried(sp, ["cols"]));
}

export interface FilterChip {
  label: string;
  value: string;
  removeHref: string;
}

/** One chip per filter that is on, each linking to the same page without it. The date range and the sort are not
 * chips (they always have a value); Traffic is one only when it differs from the screen's default. */
export function activeFilterChips(
  sp: SearchParams,
  opts: {
    defaultTraffic: string;
    labels: {
      identity: Record<string, string>;
      traffic: Record<string, string>;
      highlight: Record<string, string>;
      device: Record<string, string>;
      campaigns: Record<string, string>;
      adGroups: Record<string, string>;
    };
  },
): FilterChip[] {
  const chips: FilterChip[] = [];
  const add = (label: string, value: string | undefined, drop: string[]) => {
    if (!value) return;
    chips.push({ label, value, removeHref: hrefFor(carried(sp, drop)) });
  };
  const names = (raw: string | undefined, map: Record<string, string>) =>
    raw
      ?.split(",")
      .filter(Boolean)
      .map((id) => map[id] ?? id)
      .join(", ");

  add("User", str(sp.userLabel) ?? str(sp.userId), ["userId", "userLabel"]);
  const identity = str(sp.identity);
  if (identity && identity !== "any") add("Identity", opts.labels.identity[identity] ?? identity, ["identity"]);
  const traffic = str(sp.traffic);
  if (traffic && traffic !== opts.defaultTraffic) add("Traffic", opts.labels.traffic[traffic] ?? traffic, ["traffic"]);
  const highlight = str(sp.highlight);
  if (highlight && highlight !== "all") add("Highlights", opts.labels.highlight[highlight] ?? highlight, ["highlight"]);
  const group = str(sp.group);
  if (group === "user") add("View", "Group by user", ["group"]);
  if (group === "user_day") add("View", "One row per user per day", ["group"]);
  const device = str(sp.deviceType);
  if (device && device !== "any") add("Device", opts.labels.device[device] ?? device, ["deviceType", "os"]);
  else if (str(sp.os)) add("OS", str(sp.os), ["os"]);
  add("Campaign", names(str(sp.campaignId), opts.labels.campaigns), ["campaignId", "adGroupId"]);
  add("Ad group", names(str(sp.adGroupId), opts.labels.adGroups), ["adGroupId"]);
  add("Source", str(sp.source), ["source"]);
  add("Medium", str(sp.medium), ["medium"]);
  add("Pages", str(sp.pagePath), ["pagePath"]);
  add("Landing path", str(sp.landingPath), ["landingPath"]);
  add("Email", str(sp.email), ["email"]);
  add("Mobile", str(sp.phone), ["phone"]);
  add("IP", str(sp.ip), ["ip"]);
  add("City", str(sp.city), ["city"]);
  add("Region", str(sp.region), ["region"]);
  add("Country", str(sp.country), ["country"]);
  return chips;
}

/** The current page with some params set (and paging reset), for the summary figures that narrow the table. */
export function withParamsHref(sp: SearchParams, set: Record<string, string>): string {
  const params = carried(sp, Object.keys(set));
  for (const [k, v] of Object.entries(set)) params.set(k, v);
  return hrefFor(params);
}

/** A text filter that matches this value exactly (the `{a}` "any of" form), not "contains": `/pune` must not also match
 * `/pune-east`. */
export function exactTextFilter(value: string): string {
  return `{${value}}`;
}
