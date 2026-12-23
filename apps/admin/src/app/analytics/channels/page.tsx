import Link from "next/link";
import type { ChannelFigures, ChannelMeasure, ChannelsDto } from "@bhavano/types/channels";
import { PeriodField } from "@/components/AdsAndSalesFilters";
import { Chart } from "@/components/charts/Charts";
import { ShareBars } from "@/components/charts/ShareBars";
import { FullPageLink } from "@/components/FullPageLink";
import { SelectField } from "@/components/SelectField";
import { adsAndSalesQuery, axisLabel, change, dayLabel, finePercent, money as formatAmount, periodsFor, pointLabel } from "@/lib/adsAndSales";
import { fetchChannels } from "@/lib/bff";
import { CHANNEL_GROUPS, MEASURES, shareLabel, shares, unpaid } from "@/lib/channels";
import { marketToday } from "@/lib/dateRangeDefaults";
import { marketZoneLabel } from "@/lib/formatDateTime";
import { adminMarket } from "@/lib/market";
import { CLEAR_FILTERS_PARAM } from "@/lib/rememberedFilters";
import { requireAdmin } from "@/lib/requireAdmin";
import type { SearchParams } from "@/lib/searchParams";

const BASE = "/analytics/channels";
const BUCKETS = { day: "Day", week: "Week", month: "Month" } as const;

export default async function ChannelsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;
  const market = adminMarket();
  const { period, query } = adsAndSalesQuery(market, sp, marketToday());
  const data = await fetchChannels(accessToken, { ...query, campaigns: "" });

  const count = (n: number) => n.toLocaleString(market.locale);
  const formatOf = (measure: ChannelMeasure) => (measure === "sales" ? (n: number) => formatAmount(market, n) : count);
  const range = (a: string, b: string) => `${dayLabel(market, a)} to ${dayLabel(market, b, true)}`;
  const series = data.rows.map((r) => CHANNEL_GROUPS[r.channel]);
  const visitsCut = data.visitsFrom > data.from && data.totals.visits !== null;

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px" }}>Channels</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 20px", maxWidth: 900, lineHeight: 1.6 }}>
          How people found Bhavano, and what they did, {range(data.from, data.to)} ({marketZoneLabel()}). A visit belongs to the link it came from.
          Sign-ups, listings, payments and sales belong to whatever first brought the person, however long ago. Sales are before refunds.
        </p>

        <form method="get" autoComplete="off" style={formStyle}>
          <PeriodField options={[...periodsFor(market)]} value={period} from={query.from ?? data.from} to={data.to} />
          <label style={labelStyle}>
            Show by
            <SelectField name="bucket" defaultValue={query.bucket ?? ""} style={{ ...inputStyle, width: 220 }}>
              <option value="">Automatic</option>
              <option value="day">Day</option>
              <option value="week">Week (Monday to Sunday)</option>
              <option value="month">Month</option>
            </SelectField>
          </label>
          <label style={labelStyle}>
            Compare with
            <SelectField name="compare" defaultValue={query.compare} style={{ ...inputStyle, width: 170 }}>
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
        </form>

        <div style={{ display: "grid", gap: 16 }}>
          <ShareBars
            title="What each channel brought"
            note="Each bar is the whole of that figure, split by channel."
            series={series}
            empty="Nothing in this period"
            bars={MEASURES.map(({ measure, title }) => {
              const parts = shares(data, measure);
              const ads = parts?.find((p) => p.channel === "google_ads");
              return {
                label: title,
                note: `${formatOf(measure)(data.totals[measure] ?? 0)}, ${ads ? shareLabel(ads.percent) : "0%"} from Google Ads`,
                parts:
                  parts &&
                  parts.map((p) => ({ ...CHANNEL_GROUPS[p.channel], percent: p.percent, text: `${CHANNEL_GROUPS[p.channel].name} ${formatOf(measure)(p.value)} (${shareLabel(p.percent)})` })),
              };
            })}
          />

          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 480px), 1fr))" }}>
            {MEASURES.map(({ measure, title }) => (
              <Chart
                key={measure}
                title={`${title} by ${data.bucket}`}
                note={
                  measure === "visits" ? (
                    <>
                      Visits from {market.name} by real browsers and the app, plus every ad click.
                      {data.visitsAbroad > 0 && ` ${count(data.visitsAbroad)} from other countries are left out: many are automated.`}
                      {visitsCut && ` Counted from ${dayLabel(market, data.visitsFrom, true)}; before that they cannot be told from automated ones.`}
                    </>
                  ) : undefined
                }
                kind="stacked"
                series={series}
                labelHeading={BUCKETS[data.bucket]}
                format={formatOf(measure)}
                empty={measure === "visits" && data.totals.visits === null ? `Visits are only known from ${dayLabel(market, data.visitsFrom, true)}.` : undefined}
                columns={data.points.map((p) => ({
                  key: p.start,
                  axis: axisLabel(market, data.bucket, p.start),
                  label: pointLabel(market, data.bucket, p),
                  partial: p.partial,
                  values: p.values[measure],
                }))}
              />
            ))}
            <Chart
              title={`Google Ads' share of sign-ups, by ${data.bucket}`}
              note={`How much of each ${data.bucket}'s new accounts came from Google Ads. A ${data.bucket} with no sign-ups is left out.`}
              kind="line"
              series={[CHANNEL_GROUPS.google_ads]}
              labelHeading={BUCKETS[data.bucket]}
              format={(v) => `${Math.round(v)}%`}
              columns={data.points.map((p) => {
                const total = p.values.signups.reduce<number>((sum, v) => sum + (v ?? 0), 0);
                const ads = p.values.signups[data.rows.findIndex((r) => r.channel === "google_ads")] ?? 0;
                return {
                  key: p.start,
                  axis: axisLabel(market, data.bucket, p.start),
                  label: pointLabel(market, data.bucket, p),
                  partial: p.partial,
                  values: [total ? (ads / total) * 100 : null],
                };
              })}
            />
          </div>

          <ChannelTable data={data} formatOf={formatOf} compared={data.comparison && range(data.comparison.previousFrom, data.comparison.previousTo)} />
        </div>
      </div>
    </div>
  );
}

function ChannelTable({ data, formatOf, compared }: { data: ChannelsDto; formatOf: (m: ChannelMeasure) => (n: number) => string; compared: string | null }) {
  const show = (f: ChannelFigures, m: ChannelMeasure) => (f[m] === null ? "–" : formatOf(m)(f[m]));
  const shareOf = (f: ChannelFigures, m: ChannelMeasure) => {
    const [value, total] = [f[m], data.totals[m]];
    return value && total ? shareLabel((value / total) * 100) : "";
  };
  const free = unpaid(data.rows);
  const hasAds = data.rows.some((r) => r.channel === "google_ads" || r.channel === "meta_ads");
  const rate = (f: ChannelFigures) => finePercent(f.signups, f.visits);
  return (
    <section style={{ border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 0 }}>
      <h2 style={{ fontSize: 14, fontWeight: 700, margin: 0, padding: "14px 16px 4px" }}>Every channel</h2>
      <p style={{ fontSize: 12, color: "var(--muted)", margin: 0, padding: "0 16px 10px", lineHeight: 1.5 }}>
        The percentage is the channel&apos;s share.{compared && ` Under it, the change from ${compared}, leaving today out.`}
      </p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr style={{ background: "var(--surface-alt)" }}>
              <th style={{ ...tdStyle, textAlign: "left" }}>Channel</th>
              {MEASURES.map((m) => (
                <th key={m.measure} style={numStyle}>
                  {m.label}
                </th>
              ))}
              <th style={numStyle}>Sign-ups ÷ visits</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.length === 0 && (
              <tr>
                <td colSpan={7} style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>
                  Nothing in this period.
                </td>
              </tr>
            )}
            {data.rows.map((r) => {
              const group = CHANNEL_GROUPS[r.channel];
              return (
                <tr key={r.channel} style={{ borderTop: "1px solid var(--border)" }}>
                  <td style={{ ...tdStyle, minWidth: 210 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontWeight: 600 }}>
                      <span aria-hidden style={{ width: 10, height: 10, borderRadius: 2, background: group.color, flexShrink: 0 }} />
                      {group.name}
                    </span>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 3, maxWidth: 340, lineHeight: 1.45 }}>{group.includes}</div>
                  </td>
                  {MEASURES.map(({ measure }) => {
                    const moved = r.compared && change(r.compared.current[measure], r.compared.previous[measure]);
                    return (
                      <td key={measure} style={numStyle}>
                        {show(r, measure)} <span style={{ color: "var(--muted)" }}>{shareOf(r, measure)}</span>
                        {moved && <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 3 }}>{moved}</div>}
                      </td>
                    );
                  })}
                  {/* An app visit is anyone opening the app, not a newcomer, so the two do not divide. */}
                  <td style={numStyle}>{r.channel === "app" ? "–" : rate(r)}</td>
                </tr>
              );
            })}
          </tbody>
          {data.rows.length > 0 && (
            <tfoot>
              {hasAds && (
                <tr style={{ background: "var(--surface-alt)", borderTop: "1px solid var(--border)" }}>
                  <td style={tdStyle}>All but ads</td>
                  {MEASURES.map(({ measure }) => (
                    <td key={measure} style={numStyle}>
                      {show(free, measure)} <span style={{ color: "var(--muted)" }}>{shareOf(free, measure)}</span>
                    </td>
                  ))}
                  <td style={numStyle}>–</td>
                </tr>
              )}
              <tr style={{ background: "var(--surface-alt)", fontWeight: 700 }}>
                <td style={tdStyle}>Total</td>
                {MEASURES.map(({ measure }) => (
                  <td key={measure} style={numStyle}>
                    {show(data.totals, measure)}
                  </td>
                ))}
                <td style={numStyle}>–</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
}

const formStyle: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end", marginBottom: 16, padding: 16, border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)" };
const labelStyle: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 700, color: "var(--muted)" };
const inputStyle: React.CSSProperties = { padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13 };
const applyStyle: React.CSSProperties = { padding: "9px 16px", borderRadius: 8, border: "none", background: "var(--green-fill)", color: "var(--on-green)", fontWeight: 700, fontSize: 13, cursor: "pointer" };
const tdStyle: React.CSSProperties = { padding: "9px 12px", verticalAlign: "top" };
const numStyle: React.CSSProperties = { ...tdStyle, textAlign: "right", whiteSpace: "nowrap" };
