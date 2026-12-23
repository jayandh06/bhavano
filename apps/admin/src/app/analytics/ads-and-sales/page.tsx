import type { ReactNode } from "react";
import Link from "next/link";
import type { AdsAndSalesBucket, AdsAndSalesCampaignRow, AdsAndSalesDto, AdsAndSalesTotals } from "@bhavano/types/adsAndSales";
import { CampaignsField, PeriodField } from "@/components/AdsAndSalesFilters";
import { Chart, type ChartSeries } from "@/components/charts/Charts";
import { HeatMap } from "@/components/charts/HeatMap";
import { FullPageLink } from "@/components/FullPageLink";
import { SelectField } from "@/components/SelectField";
import { SortableHeader } from "@/components/SortableHeader";
import {
  adsAndSalesQuery,
  axisLabel,
  change,
  dayLabel,
  deviceName,
  finePercent,
  hourLabel,
  money as formatAmount,
  per,
  percent,
  netSales,
  periodsFor,
  pointLabel,
  salesSplit,
  sortCampaigns,
  WEEKDAYS,
  type SalesSplit,
  type TableColumn,
} from "@/lib/adsAndSales";
import { fetchAdsAndSales } from "@/lib/bff";
import { marketToday } from "@/lib/dateRangeDefaults";
import { CATEGORY_LABELS } from "@/lib/listingLabels";
import { marketZoneLabel } from "@/lib/formatDateTime";
import { adminMarket } from "@/lib/market";
import { CLEAR_FILTERS_PARAM } from "@/lib/rememberedFilters";
import { requireAdmin } from "@/lib/requireAdmin";
import { buildSuffixSortHref, str, suffixSortDirectionFor, type SearchParams } from "@/lib/searchParams";

const BASE = "/analytics/ads-and-sales";
const DEFAULT_SORT = "spend_desc";

const SPEND: ChartSeries = { name: "Ad spend", color: "var(--series-1)" };
const SALES: ChartSeries = { name: "Sales", color: "var(--series-2)" };

const BUCKETS: { value: AdsAndSalesBucket; label: string; heading: string }[] = [
  { value: "day", label: "Day", heading: "Day" },
  { value: "week", label: "Week (Monday to Sunday)", heading: "Week" },
  { value: "month", label: "Month", heading: "Month" },
];

const SPLITS: { split: SalesSplit; title: string; heading: string; note: string }[] = [
  { split: "type", title: "What was bought", heading: "By what was bought", note: "A posting fee and Featured paid together are one payment, so they are shown together." },
  { split: "source", title: "Where buyers came from", heading: "By where the buyer came from", note: "How the person first reached Bhavano, however long ago." },
  { split: "platform", title: "Where they paid", heading: "By where they paid", note: "Website payments are not marked as such, and nor were those from old Android versions." },
  { split: "buyer", title: "New and repeat buyers", heading: "By new and repeat buyers", note: "A first payment is the person's first ever, not just in this period." },
];

const NO_ANSWER = "Google Ads did not answer. Reload the page to try again.";

/** Every sixth hour is named under a heat map, which is all a phone has room for. */
const HOUR_COLUMNS = Array.from({ length: 24 }, (_, h) => ({ label: `${hourLabel(h)} to ${hourLabel((h + 1) % 24)}`, axis: h % 6 === 0 ? hourLabel(h) : "" }));

const CONVERSION_KINDS = { signup: "Sign-ups", post: "Ads posted", purchase: "Payments" } as const;

const TABLE: { column: TableColumn; label: string }[] = [
  { column: "spend", label: "Ad spend" },
  { column: "clicks", label: "Clicks" },
  { column: "cpc", label: "Cost per click" },
  { column: "signups", label: "Sign-ups" },
  { column: "adsPosted", label: "Ads posted" },
  { column: "payments", label: "Payments" },
  { column: "sales", label: "Sales" },
  { column: "refunds", label: "Refunds" },
  { column: "ratio", label: "Sales ÷ spend" },
];

export default async function AdsAndSalesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;
  const market = adminMarket();
  const money = (amount: number) => formatAmount(market, amount);

  const { period, campaigns, query } = adsAndSalesQuery(market, sp, marketToday());
  const { from, bucket, compare } = query;
  const data = await fetchAdsAndSales(accessToken, query);
  const csv = new URLSearchParams(Object.entries(sp).flatMap(([key]) => (str(sp[key]) ? [[key, str(sp[key])!]] : []))).toString();

  // The same days and grouping. The period always goes along, or Channels would open on the dates last used there.
  const channels = new URLSearchParams({ period });
  for (const key of period === "custom" ? ["from", "to", "bucket", "compare"] : ["bucket", "compare"]) {
    const value = str(sp[key]);
    if (value) channels.set(key, value);
  }

  const { totals, points } = data;
  const heading = BUCKETS.find((b) => b.value === data.bucket)!;
  const column = (p: AdsAndSalesDto["points"][number]) => ({
    key: p.start,
    axis: axisLabel(market, data.bucket, p.start),
    label: pointLabel(market, data.bucket, p),
    partial: p.partial,
  });
  const range = (a: string, b: string) => `${dayLabel(market, a)} to ${dayLabel(market, b, true)}`;
  const sort = str(sp.sort) ?? DEFAULT_SORT;
  const year = data.yearToDate;
  const yearEnd = year.points[year.points.length - 1];
  const spendKnown = data.spendStatus === "ok";

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px" }}>Ads and sales</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 20px", maxWidth: 900, lineHeight: 1.6 }}>
          Google Ads spend and money received, {range(data.from, data.to)} ({marketZoneLabel()}). Spend is before tax and sales are before payment
          fees. {totals.refunds > 0 ? "A refund counts on the day it was given back." : "No refunds in this period."}{" "}
          <Link href={`/analytics/channels?${channels}`} prefetch={false} style={{ fontWeight: 700, color: "var(--green)" }}>
            Compare Google Ads with free search and other channels →
          </Link>
        </p>

        <form method="get" autoComplete="off" style={formStyle}>
          <PeriodField options={[...periodsFor(market)]} value={period} from={from ?? data.from} to={data.to} />
          <label style={labelStyle}>
            Show by
            <SelectField name="bucket" defaultValue={bucket ?? ""} style={{ ...inputStyle, width: 220 }}>
              <option value="">Automatic</option>
              {BUCKETS.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </SelectField>
          </label>
          <label style={labelStyle}>
            Compare with
            <SelectField name="compare" defaultValue={compare} style={{ ...inputStyle, width: 170 }}>
              <option value="previous">The days before</option>
              <option value="off">Nothing</option>
            </SelectField>
          </label>
          <button type="submit" style={applyStyle}>
            Apply filters
          </button>
          <Link href={`${BASE}?${CLEAR_FILTERS_PARAM}=1`} prefetch={false} style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", paddingBottom: 9 }}>
            Reset
          </Link>
          <CampaignsField options={data.campaignOptions.map((c) => ({ value: c.id, label: c.name }))} value={campaigns} />
          {str(sp.sort) && <input type="hidden" name="sort" value={sort} />}
          {/* A plain link: the browser downloads the file, so Next must not try to open it as a page. */}
          <a href={`${BASE}/export${csv ? `?${csv}` : ""}`} style={{ fontSize: 13, fontWeight: 700, color: "var(--green)", paddingBottom: 9 }}>
            Download CSV
          </a>
        </form>

        {!spendKnown && (
          <p role="status" style={{ ...noticeStyle, borderColor: "var(--danger)" }}>
            {data.spendStatus === "not_configured"
              ? "Google Ads is not connected on this server, so spend is not shown."
              : "Google Ads did not answer, so spend is not shown. Sales are complete. Reload the page to try again."}
          </p>
        )}
        {campaigns.length > 0 && (
          <p style={noticeStyle}>Showing only the chosen campaigns. Sales are those by people whose first ad click was one of them.</p>
        )}

        <Cards data={data} money={money} comparedWith={data.comparison && range(data.comparison.previousFrom, data.comparison.previousTo)} />

        <div style={{ display: "grid", gap: 16 }}>
          <Chart
            title={`Spend and sales by ${data.bucket}`}
            kind="grouped"
            series={spendKnown ? [SPEND, SALES] : [SALES]}
            labelHeading={heading.heading}
            format={money}
            extraNames={totals.refunds > 0 ? ["Payments", "Refunds"] : ["Payments"]}
            columns={points.map((p) => ({
              ...column(p),
              values: spendKnown ? [p.spend, p.sales] : [p.sales],
              extra: [p.payments.toLocaleString(market.locale), ...(totals.refunds > 0 ? [money(p.refunds)] : [])],
            }))}
          />

          {spendKnown && (
            <Chart
              title={`Sales as a share of spend, by ${data.bucket}`}
              note={`Above 100%, sales were more than the ad spend, after any refunds. A ${data.bucket} with no spend is left out.`}
              kind="line"
              series={[{ name: "Sales ÷ spend", color: "var(--series-2)" }]}
              labelHeading={heading.heading}
              format={(v) => `${Math.round(v)}%`}
              reference={{ value: 100, label: "Break-even on ad spend" }}
              columns={points.map((p) => ({ ...column(p), values: [p.spend ? (netSales(p) / p.spend) * 100 : null] }))}
            />
          )}

          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))" }}>
            <Chart
              title={period === "fytd" ? "Financial year to date" : "Year to date"}
              note={
                <>
                  Running total, {range(year.from, data.to)}
                  {yearEnd && (
                    <>
                      : sales <strong>{money(yearEnd.sales)}</strong>
                      {yearEnd.spend !== null && (
                        <>
                          , spend <strong>{money(yearEnd.spend)}</strong>
                        </>
                      )}
                    </>
                  )}
                  . Always from the start of the year.
                </>
              }
              kind="line"
              series={spendKnown ? [SPEND, SALES] : [SALES]}
              labelHeading="Day"
              format={money}
              columns={year.points.map((p) => ({
                key: p.day,
                axis: dayLabel(market, p.day),
                label: dayLabel(market, p.day, true),
                values: spendKnown ? [p.spend, p.sales] : [p.sales],
              }))}
            />
            <Chart
              title="Average by day of the week"
              note="The average of each weekday in the period, from the first day ads ran. Today is left out."
              kind="grouped"
              series={spendKnown ? [SPEND, SALES] : [SALES]}
              labelHeading="Weekday"
              format={money}
              extraNames={["Days averaged"]}
              columns={data.weekdays.map((w) => ({
                key: String(w.weekday),
                axis: WEEKDAYS[w.weekday - 1],
                label: WEEKDAYS[w.weekday - 1],
                values: spendKnown ? [w.avgSpend, w.avgSales] : [w.avgSales],
                extra: [String(w.days)],
              }))}
            />
          </div>

          {spendKnown && (
            <Chart
              title={`Spend by campaign, by ${data.bucket}`}
              kind="stacked"
              series={[...data.chartCampaigns.map((c) => ({ name: c.name, color: `var(--series-${c.slot + 3})` })), { name: "Other campaigns", color: "var(--muted)" }]}
              labelHeading={heading.heading}
              format={money}
              columns={points.map((p) => ({ ...column(p), values: p.spendByCampaign }))}
            />
          )}

          <CampaignTable rows={sortCampaigns(data.campaigns, sort)} totals={totals} sp={sp} data={data} money={money} locale={market.locale} />

          <h2 style={sectionStyle}>What makes up sales</h2>
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))" }}>
            {SPLITS.map(({ split, title, note }) => {
              const { rows, byPoint } = salesSplit(data, split);
              return (
                <Chart
                  key={split}
                  title={`${title}, by ${data.bucket}`}
                  note={note}
                  kind="stacked"
                  series={rows.map(({ name, color }) => ({ name, color }))}
                  labelHeading={heading.heading}
                  format={money}
                  columns={points.map((p, i) => ({ ...column(p), values: byPoint[i] }))}
                />
              );
            })}
          </div>
          <SalesTable data={data} money={money} locale={market.locale} />

          {spendKnown && (
            <>
              <h2 style={sectionStyle}>Clicks</h2>
              <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))" }}>
                <Chart
                  title={`Clicks by ${data.bucket}`}
                  kind="grouped"
                  series={[{ name: "Clicks", color: "var(--series-1)" }]}
                  labelHeading={heading.heading}
                  format={(n) => amountOf(n, market.locale)}
                  extraNames={["Times shown"]}
                  columns={points.map((p) => ({ ...column(p), values: [p.clicks], extra: [p.impressions === null ? "–" : amountOf(p.impressions, market.locale)] }))}
                />
                <Chart
                  title={`Click rate by ${data.bucket}`}
                  note="Clicks as a share of the times an ad was shown."
                  kind="line"
                  series={[{ name: "Click rate", color: "var(--series-1)" }]}
                  labelHeading={heading.heading}
                  format={(v) => `${v.toFixed(1)}%`}
                  columns={points.map((p) => ({ ...column(p), values: [p.clicks !== null && p.impressions ? (p.clicks / p.impressions) * 100 : null] }))}
                />
                <Chart
                  title={`Cost per click by ${data.bucket}`}
                  kind="line"
                  series={[{ name: "Cost per click", color: "var(--series-1)" }]}
                  labelHeading={heading.heading}
                  format={money}
                  columns={points.map((p) => ({ ...column(p), values: [per(p.spend, p.clicks)] }))}
                />
              </div>
              <Table
                title="Devices"
                note="The device the ad was clicked on. Sales are not split this way, because the device is not saved with a payment."
                headings={["Device", "Ad spend", "Share", "Clicks", "Times shown", "Click rate", "Cost per click"]}
                empty={data.devices ? "Nothing in this period." : NO_ANSWER}
                rows={(data.devices ?? []).map((d) => ({
                  key: d.device,
                  cells: [
                    deviceName(d.device),
                    money(d.spend),
                    percent(d.spend, totals.spend),
                    amountOf(d.clicks, market.locale),
                    amountOf(d.impressions, market.locale),
                    finePercent(d.clicks, d.impressions),
                    d.clicks ? money(d.spend / d.clicks) : "–",
                  ],
                }))}
              />
            </>
          )}

          <h2 style={sectionStyle}>Time of day</h2>
          <p style={sectionNoteStyle}>
            Averages by hour ({marketZoneLabel()}), from the first day ads ran, with today left out. Spend is at the hour of the click and sales at the
            hour of payment, which can be later.
          </p>
          <Chart
            title="Average by hour of the day"
            kind="grouped"
            series={data.hours.spend ? [SPEND, SALES] : [SALES]}
            labelHeading="Hour"
            format={money}
            extraNames={["Payments in the period"]}
            columns={data.hours.byHour.map((h) => ({
              key: String(h.hour),
              axis: hourLabel(h.hour),
              label: `${hourLabel(h.hour)} to ${hourLabel((h.hour + 1) % 24)}`,
              values: data.hours.spend ? [h.avgSpend, h.avgSales] : [h.avgSales],
              extra: [amountOf(h.payments, market.locale)],
            }))}
          />
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))" }}>
            {data.hours.spend && (
              <HeatMap title="Ad spend by weekday and hour" rowNames={WEEKDAYS} columns={HOUR_COLUMNS} values={data.hours.spend} format={money} color="var(--series-1)" />
            )}
            <HeatMap
              title="Sales by weekday and hour"
              note="With few payments, one large sale can make an hour look busy."
              rowNames={WEEKDAYS}
              columns={HOUR_COLUMNS}
              values={data.hours.sales}
              format={money}
              color="var(--series-2)"
            />
          </div>

          {spendKnown && <Conversions data={data} money={money} locale={market.locale} />}

          <h2 style={sectionStyle}>Listings by category</h2>
          <p style={sectionNoteStyle}>
            Ads users posted themselves, on the day they were posted, paid for or not. Imported ads are left out.
            {campaigns.length > 0 && " Only those by people whose first ad click was a chosen campaign."}
          </p>
          <Chart
            title={`Listings posted by ${data.bucket}`}
            kind="stacked"
            series={categorySeries(data)}
            labelHeading={heading.heading}
            format={(n) => amountOf(n, market.locale)}
            columns={points.map((p, i) => ({ ...column(p), values: data.listings.byPoint[i] }))}
          />
          <Chart
            title="Average listings by day of the week"
            note="How many were posted on an average Monday, Tuesday and so on, from the first day ads ran. Today is left out."
            kind="stacked"
            series={categorySeries(data)}
            labelHeading="Weekday"
            format={(n) => amountOf(n, market.locale)}
            extraNames={["Days averaged"]}
            columns={data.weekdays.map((w, i) => ({
              key: String(w.weekday),
              axis: WEEKDAYS[i],
              label: WEEKDAYS[i],
              values: data.listings.byWeekday[i],
              extra: [String(w.days)],
            }))}
          />
          <CategoryTable data={data} locale={market.locale} />
        </div>

        <div style={{ fontSize: 12, color: "var(--muted)", margin: "16px 0 0", lineHeight: 1.7, maxWidth: 900 }}>
          {data.otherCurrencies.map((o) => (
            <p key={o.currency} style={{ margin: "0 0 6px" }}>
              Not included above: {o.payments} payment{o.payments === 1 ? "" : "s"} in {o.currency}, {o.amount.toLocaleString(market.locale)} in total.
            </p>
          ))}
          <p style={{ margin: 0 }}>
            <strong>Sales</strong> count on the day they were paid, and leave out free orders. A campaign gets a sale, sign-up or posted ad when the
            person&apos;s <strong>first ad click</strong> was that campaign, however long ago, so recent spend can look worse than it turns out. Facebook and
            Instagram buyers are under <em>Not from a Google campaign</em>; what was spent there is not read. Refunds are not taken off, except that a
            refunded Apple purchase disappears. Spend is up to ten minutes old. Today is shown lighter, because it is still counting.
          </p>
        </div>
      </div>
    </div>
  );
}

function Cards({ data, money, comparedWith }: { data: AdsAndSalesDto; money: (n: number) => string; comparedWith: string | null }) {
  const { totals, comparison } = data;
  const { forecast } = data;
  const margin = (t: AdsAndSalesTotals) => (t.spend === null ? null : netSales(t) - t.spend);
  const ratio = (t: AdsAndSalesTotals) => per(netSales(t), t.spend);
  // Refunds are rare, so their cards appear only when there is one to show.
  const refunded = totals.refunds > 0 || (comparison?.previous.refunds ?? 0) > 0;
  const cards: { label: string; pick: (t: AdsAndSalesTotals) => number | null; format: (n: number) => string; hint?: string; plain?: boolean }[] = [
    { label: "Ad spend", pick: (t) => t.spend, format: money },
    { label: "Sales", pick: (t) => t.sales, format: money },
    ...(refunded
      ? [
          { label: "Refunds", pick: (t: AdsAndSalesTotals) => t.refunds, format: money },
          { label: "Net sales", pick: netSales, format: money, hint: "Sales minus refunds" },
        ]
      : []),
    { label: "Sales ÷ spend", pick: ratio, format: (n) => percent(n, 1), hint: "100% is break-even on ad spend", plain: true },
    { label: "Sales minus spend", pick: margin, format: money, plain: true },
    { label: "Payments", pick: (t) => t.payments, format: (n) => n.toLocaleString(adminMarket().locale) },
    { label: "Average payment", pick: (t) => per(t.sales, t.payments), format: money },
    { label: "Spend per ad posted", pick: (t) => per(t.spend, t.adsPosted), format: money, hint: "Ads by people from ad clicks" },
  ];
  return (
    <section style={{ marginBottom: 16 }}>
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
        {cards.map((card) => {
          const value = card.pick(totals);
          const before = comparison && card.pick(comparison.previous);
          const moved = comparison && change(card.pick(comparison.current), before);
          return (
            <div key={card.label} style={{ padding: "12px 14px", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)" }}>
              <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{card.label}</div>
              <div style={{ fontSize: 22, fontWeight: 700, margin: "2px 0" }}>{value === null ? "–" : card.format(value)}</div>
              {comparison && (
                <div style={{ fontSize: 12, color: "var(--text-soft)" }}>
                  {/* A percentage of a percentage, or of a loss, misleads: those say only what it was. */}
                  {before === null ? "Nothing to compare" : card.plain ? `Was ${card.format(before)}` : moved ? `${moved} from ${card.format(before)}` : "Nothing to compare"}
                </div>
              )}
              {card.hint && <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{card.hint}</div>}
            </div>
          );
        })}
      </div>
      {forecast && (
        <p style={{ ...noticeStyle, margin: "10px 0 0" }}>
          At this month&apos;s daily average so far, by {dayLabel(adminMarket(), forecast.monthEnd)} sales would reach about <strong>{money(Math.round(forecast.sales))}</strong>
          {forecast.spend !== null && (
            <>
              {" "}
              and ad spend about <strong>{money(Math.round(forecast.spend))}</strong>
            </>
          )}
          . An estimate from {forecast.days} whole days, whatever period is chosen.
        </p>
      )}
      {comparison && (
        <p style={{ fontSize: 12, color: "var(--muted)", margin: "8px 0 0" }}>
          Changes compare {dayLabel(adminMarket(), comparison.from)} to {dayLabel(adminMarket(), comparison.to, true)} with the same number of days before,{" "}
          {comparedWith}
          {data.to === data.today && ". Today is in the figures but not in the comparison"}.
        </p>
      )}
    </section>
  );
}

function CampaignTable({
  rows,
  totals,
  sp,
  data,
  money,
  locale,
}: {
  rows: AdsAndSalesCampaignRow[];
  totals: AdsAndSalesTotals;
  sp: SearchParams;
  data: AdsAndSalesDto;
  money: (n: number) => string;
  locale: string;
}) {
  const count = (n: number | null) => (n === null ? "–" : n.toLocaleString(locale));
  const amount = (n: number | null) => (n === null ? "–" : money(n));
  const cells = (r: AdsAndSalesTotals): ReactNode[] => [
    <>
      {amount(r.spend)}
      {!!r.spend && !!totals.spend && r !== footer && <span style={{ color: "var(--muted)" }}> ({percent(r.spend, totals.spend)})</span>}
    </>,
    count(r.clicks),
    amount(per(r.spend, r.clicks)),
    count(r.signups),
    count(r.adsPosted),
    count(r.payments),
    amount(r.sales),
    ...(totals.refunds > 0 ? [amount(r.refunds)] : []),
    percent(netSales(r), r.spend),
  ];
  const columns = TABLE.filter((t) => t.column !== "refunds" || totals.refunds > 0);
  // The bottom line of the sign-up and ads columns adds the rows up; the cards count only people from ad clicks.
  const footer = { ...totals, signups: rows.reduce((s, r) => s + r.signups, 0), adsPosted: rows.reduce((s, r) => s + r.adsPosted, 0) };
  const header = (column: TableColumn, label: string) => (
    <SortableHeader label={label} href={buildSuffixSortHref(BASE, sp, column, DEFAULT_SORT)} direction={suffixSortDirectionFor(sp, column, DEFAULT_SORT)} />
  );
  const detail = (id: string) =>
    `/analytics/campaigns?${new URLSearchParams({ groupBy: "adGroup", campaignId: id, from: data.from, to: data.to, attribution: "first_click" }).toString()}`;

  return (
    <section style={{ border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 0 }}>
      <h2 style={{ fontSize: 14, fontWeight: 700, margin: 0, padding: "14px 16px 4px" }}>Campaigns</h2>
      <p style={{ fontSize: 12, color: "var(--muted)", margin: 0, padding: "0 16px 10px" }}>Open a campaign to see its ad groups in Campaign analytics.</p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr style={{ background: "var(--surface-alt)" }}>
              <th style={{ ...tdStyle, textAlign: "left" }}>{header("name", "Campaign")}</th>
              {columns.map((t) => (
                <th key={t.column} style={numStyle}>
                  {header(t.column, t.label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>
                  Nothing in this period.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id ?? "none"} style={{ borderTop: "1px solid var(--border)" }}>
                <td style={{ ...tdStyle, fontWeight: 600 }}>
                  {r.id ? (
                    <Link href={detail(r.id)} prefetch={false} style={{ color: "var(--green)", fontWeight: 700 }}>
                      {r.name}
                    </Link>
                  ) : (
                    r.name
                  )}
                </td>
                {cells(r).map((value, i) => (
                  <td key={i} style={numStyle}>
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr style={{ background: "var(--surface-alt)", fontWeight: 700 }}>
                <td style={tdStyle}>Total</td>
                {cells(footer).map((value, i) => (
                  <td key={i} style={numStyle}>
                    {value}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
}

/** What Google recorded next to what this site counted, then every action behind it. */
function Conversions({ data, money, locale }: { data: AdsAndSalesDto; money: (n: number) => string; locale: string }) {
  const { conversions } = data;
  const count = (n: number) => amountOf(n, locale);
  return (
    <>
      <h2 style={sectionStyle}>What Google Ads recorded</h2>
      <p style={sectionNoteStyle}>
        All conversions, including ones not used for bidding, on the day they happened. The two sides never match exactly: Google leaves out people it
        could not link to an ad, and may credit a different ad click, while this page always uses the first.
      </p>
      <Table
        title="Google's count next to ours"
        note="Ours counts people whose first ad click was a Google campaign."
        headings={["", "Google", "Ours", "Google ÷ ours", "Google's amount", "Our amount"]}
        empty={conversions ? "Nothing in this period." : NO_ANSWER}
        rows={(conversions?.compared ?? []).map((c) => ({
          key: c.kind,
          cells: [
            CONVERSION_KINDS[c.kind],
            count(c.google),
            count(c.ours),
            percent(c.google, c.ours),
            c.googleValue === null ? "–" : money(c.googleValue),
            c.oursValue === null ? "–" : money(c.oursValue),
          ],
        }))}
      />
      <Table
        title="Every conversion action"
        note="Names are as set in Google Ads; “_removed” ones have been retired. Those marked as copied come from Google Analytics and can repeat the others, so they are left out of the comparison above."
        headings={["Action", "All conversions", "Used for bidding", "Amount"]}
        empty={conversions ? "Nothing in this period." : NO_ANSWER}
        rows={(conversions?.rows ?? []).map((c) => ({
          key: c.id,
          cells: [
            <>
              {c.name}
              {c.imported && <span style={{ color: "var(--muted)", fontWeight: 400 }}> (copied from Analytics)</span>}
            </>,
            count(c.all),
            count(c.primary),
            c.value ? money(c.value) : "–",
          ],
        }))}
      />
    </>
  );
}

function Table({ title, note, headings, rows, empty }: { title: string; note: string; headings: string[]; rows: { key: string; cells: ReactNode[] }[]; empty: string }) {
  return (
    <section style={{ border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 0 }}>
      <h3 style={{ fontSize: 14, fontWeight: 700, margin: 0, padding: "14px 16px 4px" }}>{title}</h3>
      <p style={{ fontSize: 12, color: "var(--muted)", margin: 0, padding: "0 16px 10px", maxWidth: 900, lineHeight: 1.5 }}>{note}</p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr style={{ background: "var(--surface-alt)" }}>
              {headings.map((h, i) => (
                <th key={h} style={i ? numStyle : { ...tdStyle, textAlign: "left" }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={headings.length} style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>
                  {empty}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.key} style={{ borderTop: "1px solid var(--border)" }}>
                {r.cells.map((value, i) => (
                  <td key={headings[i]} style={i ? numStyle : { ...tdStyle, fontWeight: 600 }}>
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Total sales four ways. Each group of rows adds up to the same total. */
function SalesTable({ data, money, locale }: { data: AdsAndSalesDto; money: (n: number) => string; locale: string }) {
  const { totals, comparison } = data;
  const headings = ["Sales", "Share", "Payments", "Average payment", ...(comparison ? ["Before", "Change"] : [])];
  const line = (r: { sales: number; payments: number; compared: { current: number; previous: number } | null }) => [
    money(r.sales),
    percent(r.sales, totals.sales),
    r.payments.toLocaleString(locale),
    r.payments ? money(r.sales / r.payments) : "–",
    ...(r.compared ? [money(r.compared.previous), change(r.compared.current, r.compared.previous) ?? "–"] : []),
  ];
  const total = line({ ...totals, compared: comparison && { current: comparison.current.sales, previous: comparison.previous.sales } });
  const cells = (values: string[]) =>
    values.map((value, i) => (
      <td key={headings[i]} style={numStyle}>
        {value}
      </td>
    ));
  return (
    <section style={{ border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 0 }}>
      <h3 style={{ fontSize: 14, fontWeight: 700, margin: 0, padding: "14px 16px 4px" }}>Sales in detail</h3>
      <p style={{ fontSize: 12, color: "var(--muted)", margin: 0, padding: "0 16px 10px" }}>
        The same sales, split four ways.
        {comparison && " Before is the same number of days before the period; the change leaves today out."}
      </p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr style={{ background: "var(--surface-alt)" }}>
              <th style={{ ...tdStyle, textAlign: "left" }}>Group</th>
              {headings.map((h) => (
                <th key={h} style={numStyle}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          {SPLITS.map(({ split, heading }) => {
            const { rows } = salesSplit(data, split);
            return (
              <tbody key={split}>
                <tr style={{ borderTop: "1px solid var(--border)" }}>
                  <th colSpan={headings.length + 1} scope="rowgroup" style={{ ...tdStyle, textAlign: "left", color: "var(--muted)", paddingBottom: 2 }}>
                    {heading}
                  </th>
                </tr>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={headings.length + 1} style={{ ...tdStyle, color: "var(--muted)" }}>
                      No sales in this period.
                    </td>
                  </tr>
                )}
                {rows.map((r) => (
                  <tr key={r.key}>
                    <td style={{ ...tdStyle, fontWeight: 600 }}>{r.name}</td>
                    {cells(line(r))}
                  </tr>
                ))}
              </tbody>
            );
          })}
          <tfoot>
            <tr style={{ background: "var(--surface-alt)", fontWeight: 700 }}>
              <td style={tdStyle}>Total</td>
              {cells(total)}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

/** Counts are whole; averages keep one decimal. */
const amountOf = (n: number, locale: string) => n.toLocaleString(locale, { maximumFractionDigits: 1 });

function categorySeries(data: AdsAndSalesDto): ChartSeries[] {
  const { chartCategories, rows } = data.listings;
  const series = chartCategories.map((c) => ({ name: CATEGORY_LABELS[c.category], color: `var(--series-${c.slot + 3})` }));
  const hasOther = rows.some((r) => !chartCategories.some((c) => c.category === r.category));
  return hasOther ? [...series, { name: "Other categories", color: "var(--muted)" }] : series;
}

function CategoryTable({ data, locale }: { data: AdsAndSalesDto; locale: string }) {
  const { rows, total } = data.listings;
  const compared = data.comparison !== null;
  const weekdayTotals = WEEKDAYS.map((_, i) => rows.reduce((s, r) => s + r.weekdayAverages[i], 0));
  return (
    <section style={{ border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 0 }}>
      <h2 style={{ fontSize: 14, fontWeight: 700, margin: 0, padding: "14px 16px 4px" }}>Every category</h2>
      <p style={{ fontSize: 12, color: "var(--muted)", margin: 0, padding: "0 16px 10px" }}>
        Monday to Sunday are averages for that day of the week.
        {compared && " Before is the same number of days before the period; the change leaves today out."}
      </p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr style={{ background: "var(--surface-alt)" }}>
              <th style={{ ...tdStyle, textAlign: "left" }}>Category</th>
              {["Listings", "Share", ...(compared ? ["Before", "Change"] : []), ...WEEKDAYS].map((h) => (
                <th key={h} style={numStyle}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={compared ? 12 : 10} style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>
                  No listings in this period.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.category} style={{ borderTop: "1px solid var(--border)" }}>
                <td style={{ ...tdStyle, fontWeight: 600 }}>{CATEGORY_LABELS[r.category]}</td>
                <td style={numStyle}>{amountOf(r.count, locale)}</td>
                <td style={numStyle}>{percent(r.count, total)}</td>
                {compared && (
                  <>
                    <td style={numStyle}>{r.compared ? amountOf(r.compared.previous, locale) : "–"}</td>
                    <td style={numStyle}>{(r.compared && change(r.compared.current, r.compared.previous)) ?? "–"}</td>
                  </>
                )}
                {r.weekdayAverages.map((n, i) => (
                  <td key={WEEKDAYS[i]} style={numStyle}>
                    {amountOf(n, locale)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr style={{ background: "var(--surface-alt)", fontWeight: 700 }}>
                <td style={tdStyle}>Total</td>
                <td style={numStyle}>{amountOf(total, locale)}</td>
                <td style={numStyle}>{percent(total, total)}</td>
                {compared && (
                  <>
                    <td style={numStyle}>{amountOf(rows.reduce((s, r) => s + (r.compared?.previous ?? 0), 0), locale)}</td>
                    <td style={numStyle}>
                      {change(rows.reduce((s, r) => s + (r.compared?.current ?? 0), 0), rows.reduce((s, r) => s + (r.compared?.previous ?? 0), 0)) ?? "–"}
                    </td>
                  </>
                )}
                {weekdayTotals.map((n, i) => (
                  <td key={WEEKDAYS[i]} style={numStyle}>
                    {amountOf(n, locale)}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
}

const sectionStyle: React.CSSProperties = { fontSize: 18, fontWeight: 700, margin: "12px 0 0" };
const sectionNoteStyle: React.CSSProperties = { fontSize: 12.5, color: "var(--muted)", margin: "-10px 0 0", maxWidth: 900, lineHeight: 1.6 };
const formStyle: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 12,
  alignItems: "flex-end",
  marginBottom: 16,
  padding: 16,
  border: "1px solid var(--border)",
  borderRadius: 10,
  background: "var(--surface)",
};
const labelStyle: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 700, color: "var(--muted)" };
const inputStyle: React.CSSProperties = { padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13 };
const applyStyle: React.CSSProperties = { padding: "9px 16px", borderRadius: 8, border: "none", background: "var(--green-fill)", color: "var(--on-green)", fontWeight: 700, fontSize: 13, cursor: "pointer" };
const noticeStyle: React.CSSProperties = { fontSize: 13, margin: "0 0 16px", padding: "10px 14px", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)" };
const tdStyle: React.CSSProperties = { padding: "9px 12px", verticalAlign: "top" };
const numStyle: React.CSSProperties = { ...tdStyle, textAlign: "right", whiteSpace: "nowrap" };
