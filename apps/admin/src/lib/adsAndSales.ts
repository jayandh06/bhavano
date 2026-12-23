import { formatMoney, type MarketConfig } from "@bhavano/types/market";
import type { AdsAndSalesBucket, AdsAndSalesCampaignRow, AdsAndSalesDto, AdsAndSalesTotals, SalesBuyer, SalesPlatform, SalesSource, SalesType } from "@bhavano/types/adsAndSales";
import type { AdsAndSalesQuery } from "./bff";
import { str, type SearchParams } from "./searchParams";

/** Period, wording and arithmetic for the Ads and sales page. No React, so it can be tested. */

export const PERIODS = [
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "ytd", label: "Year to date" },
  { value: "fytd", label: "Financial year to date (April)" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom dates" },
] as const;

export type Period = (typeof PERIODS)[number]["value"];

/** The April year is India's; the US has no use for it. */
export function periodsFor(market: MarketConfig) {
  return PERIODS.filter((p) => p.value !== "fytd" || market.id === "in");
}

/** A real calendar day: 2026-02-30 is not one. */
function isDay(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const at = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(value);
}

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** First and last day of a period; undefined `from` means everything since sales began. */
export function periodDays(period: Period, today: string, custom: { from?: string; to?: string }): { from?: string; to: string } {
  const year = Number(today.slice(0, 4));
  switch (period) {
    case "this_month":
      return { from: `${today.slice(0, 7)}-01`, to: today };
    case "last_month": {
      const to = addDays(`${today.slice(0, 7)}-01`, -1);
      return { from: `${to.slice(0, 7)}-01`, to };
    }
    case "30d":
      return { from: addDays(today, -29), to: today };
    case "90d":
      return { from: addDays(today, -89), to: today };
    case "ytd":
      return { from: `${year}-01-01`, to: today };
    case "fytd":
      return { from: today >= `${year}-04-01` ? `${year}-04-01` : `${year - 1}-04-01`, to: today };
    case "all":
      return { to: today };
    case "custom":
      return { from: isDay(custom.from) ? custom.from : addDays(today, -29), to: isDay(custom.to) ? custom.to : today };
  }
}

const BUCKETS: readonly AdsAndSalesBucket[] = ["day", "week", "month"];

/** What the page's URL asks for, shared with the CSV download so both always show the same thing. */
export function adsAndSalesQuery(market: MarketConfig, sp: SearchParams, today: string) {
  const period: Period = periodsFor(market).find((p) => p.value === str(sp.period))?.value ?? "this_month";
  const { from, to } = periodDays(period, today, { from: str(sp.from), to: str(sp.to) });
  const bucket = BUCKETS.find((b) => b === str(sp.bucket));
  const compare = str(sp.compare) === "off" ? ("off" as const) : ("previous" as const);
  const campaigns = (str(sp.campaigns) ?? "").split(",").filter((id) => /^\d{1,20}$/.test(id)).slice(0, 50);
  const query: AdsAndSalesQuery = { from, to, bucket, compare, campaigns: campaigns.join(","), yearStartMonth: period === "fytd" ? "4" : "1" };
  return { period, campaigns, query };
}

/** What is left of sales after refunds: the figure to hold against ad spend. */
export const netSales = (t: Pick<AdsAndSalesTotals, "sales" | "refunds">) => t.sales - t.refunds;

/** Whole units, as everywhere else in the admin, except small amounts such as a cost per click, which would round to nothing. */
export function money(market: MarketConfig, amount: number): string {
  if (Math.abs(amount) < 100 && !Number.isInteger(amount)) return `${amount < 0 ? "-" : ""}${market.currencySymbol}${Math.abs(amount).toFixed(2)}`;
  return formatMoney(market.id, Math.round(amount));
}

export function percent(part: number, whole: number | null): string {
  return whole ? `${Math.round((part / whole) * 100)}%` : "–";
}

export function per(amount: number | null, count: number | null): number | null {
  return amount !== null && count ? amount / count : null;
}

/** "+12%", "-5%", or null where a percentage would mean nothing (no earlier value). */
export function change(current: number | null, previous: number | null): string | null {
  if (current === null || !previous) return null;
  const pct = Math.round(((current - previous) / Math.abs(previous)) * 100);
  return `${pct > 0 ? "+" : ""}${pct}%`;
}

/** Dates here are calendar days, not instants, so they are formatted in UTC to stay on the day they name. */
function dayFormat(locale: string, options: Intl.DateTimeFormatOptions) {
  return (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC", ...options });
}

export function dayLabel(market: MarketConfig, day: string, withYear = false): string {
  return dayFormat(market.locale, { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) })(day);
}

/** The short label under a bar. */
export function axisLabel(market: MarketConfig, bucket: AdsAndSalesBucket, start: string): string {
  return bucket === "month" ? dayFormat(market.locale, { month: "short", year: "2-digit" })(start) : dayLabel(market, start);
}

/** The full label in the hover box and the table. */
export function pointLabel(market: MarketConfig, bucket: AdsAndSalesBucket, p: { start: string; end: string; partial: boolean }): string {
  const name =
    bucket === "day"
      ? dayFormat(market.locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" })(p.start)
      : p.start === p.end
        ? dayLabel(market, p.start, true)
        : `${dayLabel(market, p.start)} to ${dayLabel(market, p.end, true)}`;
  return p.partial ? `${name} (so far)` : name;
}

/** Name and colour of every group sales are split into. Colours are fixed to the group, so a filter never repaints one. */
export const SALES_GROUPS: {
  type: Record<SalesType, { name: string; color: string }>;
  source: Record<SalesSource, { name: string; color: string }>;
  platform: Record<SalesPlatform, { name: string; color: string }>;
  buyer: Record<SalesBuyer, { name: string; color: string }>;
} = {
  type: {
    fee_and_featured: { name: "Posting fee with Featured", color: "var(--series-3)" },
    featured: { name: "Featured on its own", color: "var(--series-4)" },
    fee: { name: "Posting fee only", color: "var(--series-5)" },
    plan: { name: "Plans", color: "var(--series-6)" },
    extras: { name: "Contact credits and alerts", color: "var(--series-7)" },
  },
  source: {
    google_ads: { name: "Google Ads", color: "var(--series-3)" },
    meta_ads: { name: "Facebook and Instagram ads", color: "var(--series-4)" },
    app_store: { name: "App stores", color: "var(--series-5)" },
    other_link: { name: "Search and other sites", color: "var(--series-6)" },
    direct: { name: "Direct or not known", color: "var(--series-7)" },
  },
  platform: {
    web_or_unknown: { name: "Website, or an old Android version", color: "var(--series-3)" },
    android: { name: "Android app", color: "var(--series-4)" },
    ios: { name: "iPhone app", color: "var(--series-5)" },
  },
  buyer: {
    new: { name: "First payment", color: "var(--series-3)" },
    repeat: { name: "Repeat payment", color: "var(--series-4)" },
  },
};

export type SalesSplit = keyof typeof SALES_GROUPS;

/** One way of splitting sales, with its names and colours. */
export function salesSplit(data: AdsAndSalesDto, split: SalesSplit) {
  const groups: Record<string, { name: string; color: string }> = SALES_GROUPS[split];
  const { rows, byPoint } = data.salesBy[split];
  return { rows: rows.map((r) => ({ ...r, ...groups[r.key] })), byPoint };
}

/** "9 am". */
export function hourLabel(hour: number): string {
  return `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
}

const DEVICE_NAMES: Record<string, string> = { MOBILE: "Phone", DESKTOP: "Computer", TABLET: "Tablet", CONNECTED_TV: "TV" };

export const deviceName = (device: string) => DEVICE_NAMES[device] ?? "Other";

/** One decimal, for shares that are only a few percent. */
export function finePercent(part: number, whole: number | null): string {
  return whole ? `${((part / whole) * 100).toFixed(1)}%` : "–";
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Round axis steps (1, 2, 2.5 or 5 times a power of ten) from 0 to at or above `max`. */
export function axisTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw * 0.999999)!;
  const ticks = [0];
  while (ticks[ticks.length - 1] < max) ticks.push(Number((ticks.length * step).toPrecision(12)));
  return ticks;
}

export const TABLE_COLUMNS = {
  name: (r: AdsAndSalesCampaignRow) => r.name.toLowerCase(),
  spend: (r: AdsAndSalesCampaignRow) => r.spend,
  clicks: (r: AdsAndSalesCampaignRow) => r.clicks,
  cpc: (r: AdsAndSalesCampaignRow) => per(r.spend, r.clicks),
  signups: (r: AdsAndSalesCampaignRow) => r.signups,
  adsPosted: (r: AdsAndSalesCampaignRow) => r.adsPosted,
  payments: (r: AdsAndSalesCampaignRow) => r.payments,
  sales: (r: AdsAndSalesCampaignRow) => r.sales,
  refunds: (r: AdsAndSalesCampaignRow) => r.refunds,
  ratio: (r: AdsAndSalesCampaignRow) => per(netSales(r), r.spend),
} as const;

export type TableColumn = keyof typeof TABLE_COLUMNS;

/** Sorted by `<column>_asc` / `<column>_desc`; unknown values go last either way. */
export function sortCampaigns(rows: AdsAndSalesCampaignRow[], sort: string): AdsAndSalesCampaignRow[] {
  const match = /^([a-zA-Z]+)_(asc|desc)$/.exec(sort);
  const column = match && Object.hasOwn(TABLE_COLUMNS, match[1]) ? (match[1] as TableColumn) : "spend";
  const direction = match?.[2] === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = TABLE_COLUMNS[column](a);
    const bv = TABLE_COLUMNS[column](b);
    if (av === null || bv === null) return av === bv ? 0 : av === null ? 1 : -1;
    return (av < bv ? -1 : av > bv ? 1 : 0) * direction || a.name.localeCompare(b.name);
  });
}
