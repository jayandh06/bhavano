import {
  SALES_BUYERS,
  SALES_PLATFORMS,
  SALES_SOURCES,
  SALES_TYPES,
  type SalesBuyer,
  type SalesPlatform,
  type SalesSource,
  type SalesType,
} from '@bhavano/types/adsAndSales';
import type {
  AdsAndSalesBreakdown,
  AdsAndSalesBucket,
  AdsAndSalesCampaignRow,
  AdsAndSalesComparison,
  AdsAndSalesConversions,
  AdsAndSalesDevice,
  AdsAndSalesDto,
  AdsAndSalesForecast,
  AdsAndSalesHours,
  AdsAndSalesListings,
  AdsAndSalesPoint,
  AdsAndSalesTotals,
  AdsAndSalesWeekday,
} from '@bhavano/types/adsAndSales';
import type { ListingCategory } from '@bhavano/types';
import type { AdConversion, DailyAdSpend, DeviceAdSpend, HourlyAdSpend } from '../ads/google-ads-spend.provider';

/** Turns day-by-campaign rows into everything the Ads and sales page shows. Pure: no database, no clock, no Google. */

/** Nothing was sold or advertised before this (first payments 2026-07-21, first ad spend 2026-08-26), so no chart starts earlier. */
export const EARLIEST_DAY = '2026-07-01';
/** How many campaigns, and how many categories, get their own colour in a stacked chart; the rest are "Other". */
export const CHART_COLOURS = 5;
/** Whole days a month needs before its average is worth projecting. */
export const FORECAST_MIN_DAYS = 3;
const NOT_FROM_CAMPAIGN = 'Not from a Google campaign';

const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Days from `from` to `to`, both counted. */
export function dayCount(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
}

/** 1 is Monday, 7 is Sunday. */
export function weekdayOf(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
}

function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}

export function bucketStart(day: string, bucket: AdsAndSalesBucket): string {
  if (bucket === 'day') return day;
  return bucket === 'week' ? addDays(day, 1 - weekdayOf(day)) : `${day.slice(0, 7)}-01`;
}

/** The days, weeks or months of a period, each cut to the period. */
export function bucketSpans({ from, to, bucket }: Pick<ReportRange, 'from' | 'to' | 'bucket'>): { start: string; end: string }[] {
  const spans = new Map<string, { start: string; end: string }>();
  for (const day of daysBetween(from, to)) {
    const key = bucketStart(day, bucket);
    const span = spans.get(key);
    if (span) span.end = day;
    else spans.set(key, { start: day, end: day });
  }
  return [...spans.values()];
}

export function defaultBucket(days: number): AdsAndSalesBucket {
  return days <= 45 ? 'day' : days <= 120 ? 'week' : 'month';
}

/** The first day of the calendar (or April to March) year that `day` is in. */
export function yearStart(day: string, startMonth: 1 | 4): string {
  const year = Number(day.slice(0, 4));
  const start = `-${String(startMonth).padStart(2, '0')}-01`;
  return day >= `${year}${start}` ? `${year}${start}` : `${year - 1}${start}`;
}

export interface ReportRange {
  from: string;
  to: string;
  today: string;
  bucket: AdsAndSalesBucket;
  yearFrom: string;
  /** The compared part of the period and the equally long one before it; null for no comparison. */
  compare: { from: string; to: string; previousFrom: string; previousTo: string } | null;
  /** The earliest day any figure needs. */
  readFrom: string;
}

const later = (a: string, b: string) => (a > b ? a : b);
const earlier = (a: string, b: string) => (a < b ? a : b);

export function resolveRange(
  q: { from?: string; to?: string; bucket?: AdsAndSalesBucket; compare?: 'previous' | 'off'; yearStartMonth?: '1' | '4' },
  today: string,
): ReportRange {
  const to = later(earlier(q.to ?? today, today), EARLIEST_DAY);
  const from = earlier(later(q.from ?? EARLIEST_DAY, EARLIEST_DAY), to);
  const yearFrom = later(yearStart(to, q.yearStartMonth === '4' ? 4 : 1), EARLIEST_DAY);

  let compare: ReportRange['compare'] = null;
  const compareTo = to === today ? addDays(to, -1) : to;
  if (q.compare !== 'off' && compareTo >= from) {
    const previousTo = addDays(from, -1);
    const previousFrom = addDays(from, -dayCount(from, compareTo));
    // Half of the earlier period would be from before there was anything to count, and every change would look like growth.
    if (previousFrom >= EARLIEST_DAY) compare = { from, to: compareTo, previousFrom, previousTo };
  }
  return {
    from,
    to,
    today,
    bucket: q.bucket ?? defaultBucket(dayCount(from, to)),
    yearFrom,
    compare,
    readFrom: [from, yearFrom, compare?.previousFrom ?? from].sort()[0],
  };
}

/** `campaignId` is null for people who did not come from a Google campaign. Amounts are in whole currency units. */
export interface DailySales {
  day: string;
  /** 0 to 23, in the market's time zone. */
  hour: number;
  campaignId: string | null;
  currency: string;
  amount: number;
  payments: number;
  type: SalesType;
  source: SalesSource;
  platform: SalesPlatform;
  buyer: SalesBuyer;
}

export interface DailyRefunds {
  /** The day the money was given back. */
  day: string;
  campaignId: string | null;
  currency: string;
  amount: number;
}

export interface DailyCount {
  day: string;
  campaignId: string | null;
  count: number;
}

export interface DailyPosts extends DailyCount {
  category: ListingCategory;
}

export interface ReportData {
  /** Null when Google's figures could not be read. */
  spend: DailyAdSpend[] | null;
  sales: DailySales[];
  refunds: DailyRefunds[];
  signups: DailyCount[];
  posts: DailyPosts[];
  /** These three are read for the period alone, not day by day. Each is null when Google's figures could not be read. */
  hourly: HourlyAdSpend[] | null;
  devices: DeviceAdSpend[] | null;
  conversions: AdConversion[] | null;
}

export interface ReportOptions {
  range: ReportRange;
  /** Empty means all campaigns, and all sales wherever the buyer came from. */
  campaignIds: string[];
  currency: string;
  spendStatus: AdsAndSalesDto['spendStatus'];
  /** A name for an id Google did not return, e.g. a campaign with a sale but no spend in the range. */
  nameFor: (id: string) => string | undefined;
}

const sum = <T>(rows: T[], pick: (row: T) => number) => rows.reduce((total, row) => total + pick(row), 0);
const within = <T extends { day: string }>(rows: T[], from: string, to: string) => rows.filter((r) => r.day >= from && r.day <= to);

function totalsOf(data: ReportData, from: string, to: string): AdsAndSalesTotals {
  const spend = data.spend && within(data.spend, from, to);
  const sales = within(data.sales, from, to);
  const fromCampaigns = (rows: DailyCount[]) => sum(within(rows, from, to).filter((r) => r.campaignId !== null), (r) => r.count);
  return {
    spend: spend && sum(spend, (r) => r.spend),
    clicks: spend && sum(spend, (r) => r.clicks),
    sales: sum(sales, (r) => r.amount),
    payments: sum(sales, (r) => r.payments),
    refunds: sum(within(data.refunds, from, to), (r) => r.amount),
    signups: fromCampaigns(data.signups),
    adsPosted: fromCampaigns(data.posts),
  };
}

function groupByDay<T extends { day: string }>(rows: T[], pick: (row: T) => number): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of rows) out.set(row.day, (out.get(row.day) ?? 0) + pick(row));
  return out;
}

/** Keys by their total, largest first, leaving out those with none. */
function rank<T, K extends string>(rows: T[], keyOf: (row: T) => K, valueOf: (row: T) => number): K[] {
  const totals = new Map<K, number>();
  for (const row of rows) totals.set(keyOf(row), (totals.get(keyOf(row)) ?? 0) + valueOf(row));
  return [...totals].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([key]) => key);
}

/** Which campaigns get a colour. The biggest spenders of the period, ranked before the campaign filter is applied, so narrowing to
 * some of them never repaints the ones that stay; a chosen campaign outside the top five takes a colour that is free. */
export function chartCampaigns(spend: DailyAdSpend[], chosen: string[]): { id: string; slot: number }[] {
  const ranked = rank(spend, (r) => r.campaignId, (r) => r.spend);
  const top = ranked.slice(0, CHART_COLOURS);
  const shown = chosen.length ? ranked.filter((id) => chosen.includes(id)).slice(0, CHART_COLOURS) : top;
  const free = top.map((_, slot) => slot).filter((slot) => !shown.includes(top[slot]));
  for (let slot = top.length; slot < CHART_COLOURS; slot++) free.push(slot);
  return shown.map((id) => ({ id, slot: top.includes(id) ? top.indexOf(id) : free.shift()! })).sort((a, b) => a.slot - b.slot);
}

/** The rows for the chosen campaigns in the market's currency, and what to call each campaign. */
function narrow(all: ReportData, { campaignIds, currency, nameFor }: ReportOptions) {
  const chosen = new Set(campaignIds);
  const keep = (id: string | null) => chosen.size === 0 || (id !== null && chosen.has(id));

  const inView: ReportData = {
    spend: all.spend && all.spend.filter((r) => keep(r.campaignId)),
    sales: all.sales.filter((r) => r.currency === currency && keep(r.campaignId)),
    refunds: all.refunds.filter((r) => r.currency === currency && keep(r.campaignId)),
    signups: all.signups.filter((r) => keep(r.campaignId)),
    posts: all.posts.filter((r) => keep(r.campaignId)),
    hourly: all.hourly && all.hourly.filter((r) => keep(r.campaignId)),
    devices: all.devices && all.devices.filter((r) => keep(r.campaignId)),
    conversions: all.conversions && all.conversions.filter((r) => keep(r.campaignId)),
  };

  const names = new Map<string, string>();
  for (const row of all.spend ?? []) names.set(row.campaignId, row.campaignName);
  const nameOf = (id: string) => names.get(id) ?? nameFor(id) ?? id;
  return { inView, nameOf, keep };
}

/** One row per day and campaign: the figures behind the page, for the CSV. */
export function dailyRows(all: ReportData, options: ReportOptions): (AdsAndSalesCampaignRow & { day: string })[] {
  const { inView, nameOf } = narrow(all, options);
  return daysBetween(options.range.from, options.range.to).flatMap((day) => campaignRows(inView, day, day, nameOf).map((row) => ({ day, ...row })));
}

export function buildReport(all: ReportData, options: ReportOptions): AdsAndSalesDto {
  const { range, campaignIds, currency } = options;
  const { from, to, today, bucket } = range;
  const { inView, nameOf, keep } = narrow(all, options);

  const spendByDay = inView.spend && groupByDay(inView.spend, (r) => r.spend);
  const salesByDay = groupByDay(inView.sales, (r) => r.amount);

  const coloured = all.spend ? chartCampaigns(within(all.spend, from, to), campaignIds) : [];

  const days = daysBetween(from, to);
  const points: AdsAndSalesPoint[] = bucketSpans(range).map(({ start, end }) => {
    const totals = totalsOf(inView, start, end);
    const spend = inView.spend && within(inView.spend, start, end);
    const byCampaign = spend ? coloured.map(({ id }) => sum(spend.filter((r) => r.campaignId === id), (r) => r.spend)) : [];
    return {
      start,
      end,
      partial: today >= start && today <= end,
      spend: totals.spend,
      clicks: totals.clicks,
      impressions: spend && sum(spend, (r) => r.impressions),
      sales: totals.sales,
      payments: totals.payments,
      refunds: totals.refunds,
      spendByCampaign: spend ? [...byCampaign, sum(spend.filter((r) => !coloured.some((c) => c.id === r.campaignId)), (r) => r.spend)] : [],
    };
  });

  const averageFrom = firstActiveDay(all, range);
  const weekdayDates = [1, 2, 3, 4, 5, 6, 7].map((weekday) => days.filter((d) => d >= averageFrom && d !== today && weekdayOf(d) === weekday));
  const weekdays: AdsAndSalesWeekday[] = weekdayDates.map((matching, i) => {
    const average = (byDay: Map<string, number>) => (matching.length ? sum(matching, (d) => byDay.get(d) ?? 0) / matching.length : 0);
    return { weekday: i + 1, days: matching.length, avgSpend: spendByDay && average(spendByDay), avgSales: average(salesByDay) };
  });

  let runningSpend = 0;
  let runningSales = 0;
  const yearPoints = daysBetween(range.yearFrom, to).map((day) => {
    runningSpend += spendByDay?.get(day) ?? 0;
    runningSales += salesByDay.get(day) ?? 0;
    return { day, spend: spendByDay ? runningSpend : null, sales: runningSales };
  });

  const comparison: AdsAndSalesComparison | null = range.compare && {
    ...range.compare,
    current: totalsOf(inView, range.compare.from, range.compare.to),
    previous: totalsOf(inView, range.compare.previousFrom, range.compare.previousTo),
  };

  const everyId = new Set<string>(campaignIds);
  for (const rows of [all.spend ?? [], all.sales, all.refunds, all.signups, all.posts]) for (const row of rows) if (row.campaignId) everyId.add(row.campaignId);

  return {
    from,
    to,
    today,
    bucket,
    spendStatus: options.spendStatus,
    totals: totalsOf(inView, from, to),
    comparison,
    forecast: forecastOf(inView, range),
    points,
    chartCampaigns: coloured.map(({ id, slot }) => ({ id, name: nameOf(id), slot })),
    weekdays,
    yearToDate: { from: range.yearFrom, points: yearPoints },
    campaigns: campaignRows(inView, from, to, nameOf),
    listings: listingsByCategory(all.posts, inView.posts, range, points, weekdayDates),
    salesBy: {
      type: breakdown(inView.sales, SALES_TYPES, (r) => r.type, range, points),
      source: breakdown(inView.sales, SALES_SOURCES, (r) => r.source, range, points),
      platform: breakdown(inView.sales, SALES_PLATFORMS, (r) => r.platform, range, points),
      buyer: breakdown(inView.sales, SALES_BUYERS, (r) => r.buyer, range, points),
    },
    hours: hoursOfDay(inView, weekdayDates),
    devices: inView.devices && byDevice(inView.devices),
    conversions: inView.conversions && conversionsNextToOurs(inView.conversions, inView, from, to),
    campaignOptions: [...everyId].map((id) => ({ id, name: nameOf(id) })).sort((a, b) => a.name.localeCompare(b.name)),
    otherCurrencies: otherCurrencies(within(all.sales, from, to).filter((r) => r.currency !== currency && keep(r.campaignId))),
  };
}

function forecastOf(data: ReportData, { to, today }: ReportRange): AdsAndSalesForecast | null {
  const monthStart = `${today.slice(0, 7)}-01`;
  const days = Number(today.slice(8)) - 1;
  if (to !== today || days < FORECAST_MIN_DAYS) return null;
  const monthEnd = addDays(bucketStart(addDays(monthStart, 31), 'month'), -1);
  const soFar = totalsOf(data, monthStart, addDays(today, -1));
  const project = (total: number) => (total / days) * dayCount(monthStart, monthEnd);
  return { monthEnd, days, spend: soFar.spend === null ? null : project(soFar.spend), sales: project(soFar.sales) };
}

/** Sales split one way, over the same buckets as everything else. */
function breakdown<K extends string>(sales: DailySales[], order: readonly K[], keyOf: (row: DailySales) => K, range: ReportRange, points: AdsAndSalesPoint[]): AdsAndSalesBreakdown<K> {
  const { from, to, compare } = range;
  const amount = (rows: DailySales[], start: string, end: string) => sum(within(rows, start, end), (r) => r.amount);
  const groups = order
    .map((key) => ({ key, own: sales.filter((r) => keyOf(r) === key) }))
    .filter(({ own }) => within(own, from, to).length > 0 || (compare && within(own, compare.previousFrom, compare.previousTo).length > 0));
  return {
    rows: groups.map(({ key, own }) => ({
      key,
      sales: amount(own, from, to),
      payments: sum(within(own, from, to), (r) => r.payments),
      compared: compare && { current: amount(own, compare.from, compare.to), previous: amount(own, compare.previousFrom, compare.previousTo) },
    })),
    byPoint: points.map(({ start, end }) => groups.map(({ own }) => amount(own, start, end))),
  };
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

/** Averages by hour, over the days the weekday averages use. `hourly` covers those days: the service asks Google to leave today out, and
 * days before the first ad have no spend to add. */
function hoursOfDay(data: ReportData, weekdayDates: string[][]): AdsAndSalesHours {
  const days = sum(weekdayDates, (dates) => dates.length);
  const average = (total: number, n: number) => (n ? total / n : 0);
  const grid = () => weekdayDates.map(() => HOURS.map(() => 0));
  const spend = data.hourly && grid();
  for (const r of data.hourly ?? []) spend![r.weekday - 1][r.hour] += r.spend;
  const sales = grid();
  const payments = HOURS.map(() => 0);
  const counted = new Set(weekdayDates.flat());
  for (const r of data.sales) {
    if (!counted.has(r.day)) continue;
    sales[weekdayOf(r.day) - 1][r.hour] += r.amount;
    payments[r.hour] += r.payments;
  }
  const perDay = (cells: number[][]) => cells.map((row, i) => row.map((total) => average(total, weekdayDates[i].length)));
  return {
    byHour: HOURS.map((hour) => ({
      hour,
      avgSpend: spend && average(sum(spend, (row) => row[hour]), days),
      avgSales: average(sum(sales, (row) => row[hour]), days),
      payments: payments[hour],
    })),
    spend: spend && perDay(spend),
    sales: perDay(sales),
  };
}

function byDevice(rows: DeviceAdSpend[]): AdsAndSalesDevice[] {
  const out = new Map<string, AdsAndSalesDevice>();
  for (const r of rows) {
    const entry = out.get(r.device) ?? { device: r.device, spend: 0, clicks: 0, impressions: 0 };
    entry.spend += r.spend;
    entry.clicks += r.clicks;
    entry.impressions += r.impressions;
    out.set(r.device, entry);
  }
  return [...out.values()].sort((a, b) => b.spend - a.spend || b.impressions - a.impressions);
}

/** Google names what it copies from an Analytics property "<property> (web) <event>". The same sign-up is then there twice. */
const FROM_ANALYTICS = /\((web|ios|android)\) /i;

function conversionsNextToOurs(conversions: AdConversion[], data: ReportData, from: string, to: string): AdsAndSalesConversions {
  const rows = new Map<string, AdsAndSalesConversions['rows'][number]>();
  for (const r of conversions) {
    const row = rows.get(r.actionId) ?? { id: r.actionId, name: r.name, all: 0, primary: 0, value: 0, imported: FROM_ANALYTICS.test(r.name) };
    row.all += r.all;
    row.primary += r.primary;
    row.value += r.value;
    rows.set(r.actionId, row);
  }
  const google = (category: string) => conversions.filter((r) => r.category === category && !FROM_ANALYTICS.test(r.name));
  const purchases = google('PURCHASE');
  const totals = totalsOf(data, from, to);
  const sales = within(data.sales, from, to).filter((r) => r.campaignId !== null);
  return {
    compared: [
      { kind: 'signup', google: sum(google('SIGNUP'), (r) => r.all), ours: totals.signups, googleValue: null, oursValue: null },
      { kind: 'post', google: sum(google('SUBMIT_LEAD_FORM'), (r) => r.all), ours: totals.adsPosted, googleValue: null, oursValue: null },
      {
        kind: 'purchase',
        google: sum(purchases, (r) => r.all),
        ours: sum(sales, (r) => r.payments),
        googleValue: sum(purchases, (r) => r.value),
        oursValue: sum(sales, (r) => r.amount),
      },
    ],
    rows: [...rows.values()].sort((a, b) => Number(a.imported) - Number(b.imported) || b.all - a.all || a.name.localeCompare(b.name)),
  };
}

/** Ads posted, split by category over the same buckets and weekdays as the money. Colours are ranked before the campaign filter, so
 * narrowing to a campaign does not repaint the categories. */
function listingsByCategory(all: DailyPosts[], posts: DailyPosts[], range: ReportRange, points: AdsAndSalesPoint[], weekdayDates: string[][]): AdsAndSalesListings {
  const { from, to, compare } = range;
  const inPeriod = within(posts, from, to);
  const coloured = rank(within(all, from, to), (r) => r.category, (r) => r.count).slice(0, CHART_COLOURS);
  const count = (rows: DailyPosts[]) => sum(rows, (r) => r.count);
  const split = (rows: DailyPosts[]) => [
    ...coloured.map((category) => count(rows.filter((r) => r.category === category))),
    count(rows.filter((r) => !coloured.includes(r.category))),
  ];
  const onDays = (rows: DailyPosts[], dates: string[]) => rows.filter((r) => dates.includes(r.day));
  const average = (n: number, dates: string[]) => (dates.length ? n / dates.length : 0);

  return {
    total: count(inPeriod),
    chartCategories: coloured.map((category, slot) => ({ category, slot })),
    byPoint: points.map(({ start, end }) => split(within(posts, start, end))),
    byWeekday: weekdayDates.map((dates) => split(onDays(inPeriod, dates)).map((n) => average(n, dates))),
    rows: rank(compare ? [...inPeriod, ...within(posts, compare.previousFrom, compare.previousTo)] : inPeriod, (r) => r.category, (r) => r.count)
      .map((category) => {
        const own = posts.filter((r) => r.category === category);
        return {
          category,
          count: count(within(own, from, to)),
          compared: compare && { current: count(within(own, compare.from, compare.to)), previous: count(within(own, compare.previousFrom, compare.previousTo)) },
          weekdayAverages: weekdayDates.map((dates) => average(count(onDays(own, dates)), dates)),
        };
      })
      .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category)),
  };
}

/** Where weekday averages start. Only matters when the figures reach back to before there were any: the weeks before the first ad ran
 * would otherwise count as days of no spend and pull every average down. */
function firstActiveDay(data: ReportData, range: ReportRange): string {
  if (range.readFrom > EARLIEST_DAY) return range.from;
  const first = (data.spend?.length ? data.spend : data.sales).map((r) => r.day).sort()[0];
  return first && first <= range.to ? later(first, range.from) : range.from;
}

/** One row per campaign with anything in the period, and one for everyone else, so sales add up to the total. */
function campaignRows(data: ReportData, from: string, to: string, nameOf: (id: string) => string): AdsAndSalesCampaignRow[] {
  const rows = new Map<string | null, AdsAndSalesCampaignRow>();
  const rowFor = (id: string | null) => {
    let row = rows.get(id);
    if (!row) {
      // Someone who was not brought by a campaign has no spend; a campaign without any has 0, unless Google did not answer.
      const known = id !== null && data.spend ? 0 : null;
      row = { id, name: id === null ? NOT_FROM_CAMPAIGN : nameOf(id), spend: known, clicks: known, sales: 0, payments: 0, refunds: 0, signups: 0, adsPosted: 0 };
      rows.set(id, row);
    }
    return row;
  };
  for (const r of within(data.spend ?? [], from, to)) {
    const row = rowFor(r.campaignId);
    row.spend = (row.spend ?? 0) + r.spend;
    row.clicks = (row.clicks ?? 0) + r.clicks;
  }
  for (const r of within(data.sales, from, to)) {
    const row = rowFor(r.campaignId);
    row.sales += r.amount;
    row.payments += r.payments;
  }
  for (const r of within(data.refunds, from, to)) rowFor(r.campaignId).refunds += r.amount;
  for (const r of within(data.signups, from, to)) rowFor(r.campaignId).signups += r.count;
  for (const r of within(data.posts, from, to)) rowFor(r.campaignId).adsPosted += r.count;
  return [...rows.values()].sort((a, b) => (b.spend ?? -1) - (a.spend ?? -1) || b.sales - a.sales);
}

function otherCurrencies(rows: DailySales[]): AdsAndSalesDto['otherCurrencies'] {
  const out = new Map<string, { currency: string; payments: number; amount: number }>();
  for (const r of rows) {
    const entry = out.get(r.currency) ?? { currency: r.currency, payments: 0, amount: 0 };
    entry.payments += r.payments;
    entry.amount += r.amount;
    out.set(r.currency, entry);
  }
  return [...out.values()];
}
