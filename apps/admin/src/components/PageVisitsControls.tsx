import Link from "next/link";
import type { PageVisitDailyPoint, PageVisitSummaryDto, PageVisitTopEntry } from "@bhavano/types";
import {
  PAGE_VISIT_COLUMNS,
  columnResetHref,
  columnToggleHref,
  exactTextFilter,
  withParamsHref,
  type PageVisitColumnKey,
} from "@/lib/pageVisitColumns";
import type { FilterChip } from "@/lib/filterChips";
import type { SearchParams } from "@/lib/searchParams";

/** Show or hide Page visits columns. Each choice is a plain link that rewrites `?cols=`, like the Listings table, so
 * the choice is in the URL (shareable, remembered with the screen's other filters) and needs no client JS.
 * prefetch is off: a column toggle is a different page each time and prefetching all 17 would be wasted requests. */
export function ColumnChooser({ sp, visible }: { sp: SearchParams; visible: Set<PageVisitColumnKey> }) {
  const hidden = PAGE_VISIT_COLUMNS.length - visible.size;
  return (
    <details style={{ marginBottom: 8, position: "relative" }}>
      <summary
        style={{
          cursor: "pointer",
          fontSize: 12.5,
          fontWeight: 700,
          color: "var(--text-soft)",
          display: "inline-block",
          padding: "6px 12px",
          border: "1px solid var(--border)",
          borderRadius: 8,
          background: "var(--surface)",
        }}
      >
        Columns ({visible.size}/{PAGE_VISIT_COLUMNS.length})
        {hidden > 0 && <span style={{ color: "var(--muted)", fontWeight: 400 }}> · {hidden} hidden</span>}
      </summary>
      <div
        style={{
          // A dropdown under the button, not inline, so opening it doesn't reflow the legend or push the table down.
          position: "absolute",
          right: 0,
          top: "calc(100% + 6px)",
          zIndex: 10,
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          width: "min(560px, calc(100vw - 48px))",
          padding: 12,
          border: "1px solid var(--border)",
          borderRadius: 10,
          background: "var(--surface)",
          boxShadow: "0 8px 24px var(--shadow)",
        }}
      >
        {PAGE_VISIT_COLUMNS.map((c) => {
          const on = visible.has(c.key);
          const locked = "locked" in c && c.locked;
          const style: React.CSSProperties = {
            fontSize: 12,
            fontWeight: 700,
            padding: "5px 10px",
            borderRadius: 999,
            border: `1px solid ${on ? "var(--green)" : "var(--border)"}`,
            color: on ? "var(--green)" : "var(--muted)",
            background: on ? "var(--surface-alt)" : "transparent",
            whiteSpace: "nowrap",
          };
          return locked ? (
            <span key={c.key} style={{ ...style, opacity: 0.7 }} title="Always shown">
              ✓ {c.label}
            </span>
          ) : (
            <Link key={c.key} href={columnToggleHref(sp, visible, c.key)} prefetch={false} style={style}>
              {on ? "✓ " : ""}
              {c.label}
            </Link>
          );
        })}
        <Link href={columnResetHref(sp)} prefetch={false} style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", alignSelf: "center" }}>
          Reset to default
        </Link>
      </div>
    </details>
  );
}

/** The filters that are on, as removable chips, so a filter typed into a header cell (possibly scrolled off to the
 * right, or in a hidden column) is never forgotten. */
export function ActiveFilterChips({ chips, resetHref }: { chips: FilterChip[]; resetHref: string }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, margin: "0 0 12px" }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginRight: 2 }}>Filtered by</span>
      {chips.map((chip) => (
        <span
          key={chip.label}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12,
            padding: "3px 4px 3px 10px",
            borderRadius: 999,
            border: "1px solid var(--border)",
            background: "var(--surface)",
            color: "var(--text)",
            maxWidth: 320,
          }}
        >
          <span style={{ color: "var(--muted)" }}>{chip.label}:</span>
          <strong style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={chip.value}>
            {chip.value}
          </strong>
          <Link
            href={chip.removeHref}
            prefetch={false}
            aria-label={`Remove the ${chip.label} filter`}
            title="Remove this filter"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 18,
              height: 18,
              borderRadius: 999,
              color: "var(--muted)",
              background: "var(--surface-alt)",
              fontSize: 11,
              lineHeight: 1,
            }}
          >
            ✕
          </Link>
        </span>
      ))}
      {chips.length > 1 && (
        <Link href={resetHref} prefetch={false} style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginLeft: 4 }}>
          Clear all
        </Link>
      )}
    </div>
  );
}

/** The `highlight=` value each summary figure applies: the same word, except the summary's camelCase purchasedHere. */
const HIGHLIGHT_PARAM: Record<keyof PageVisitSummaryDto["highlights"], string> = {
  ad: "ad",
  featured: "featured",
  requirement: "requirement",
  purchased: "purchased",
  purchasedHere: "purchased_here",
  active: "active",
};

const HIGHLIGHT_FIGURES: { key: keyof PageVisitSummaryDto["highlights"]; label: string }[] = [
  { key: "ad", label: "Ad posted" },
  { key: "featured", label: "Featured" },
  { key: "requirement", label: "Requirement" },
  { key: "purchased", label: "Purchased (any visit)" },
  { key: "purchasedHere", label: "Paid in this visit" },
  { key: "active", label: "Active purchase" },
];

/** The figures above the Page visits table (B1), for exactly the table's filters. Every figure that can narrow the
 * table is a link that does: a highlight count applies that Highlights filter, a top entry filters to that exact value. */
export function PageVisitSummaryStrip({
  summary,
  sp,
  activeHighlight,
  timeZone,
}: {
  summary: PageVisitSummaryDto;
  sp: SearchParams;
  activeHighlight: string | undefined;
  /** The market's, for naming the previous period's days. */
  timeZone: string;
}) {
  const prev = summary.previous ?? null;
  const anonymous = summary.sessions - summary.loggedInSessions;
  const anonymousShare = summary.sessions > 0 ? Math.round((anonymous / summary.sessions) * 100) : 0;
  return (
    <section
      aria-label="Summary for the current filters"
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
        gap: 12,
        margin: "0 0 16px",
      }}
    >
      <Card title="Sessions">
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <Big>{summary.sessions.toLocaleString()}</Big>
          {prev && <Delta now={summary.sessions} before={prev.sessions} />}
        </div>
        <Small>
          {summary.uniqueUsers.toLocaleString()} logged-in {summary.uniqueUsers === 1 ? "account" : "accounts"}
          {prev && (
            <>
              {" "}
              <Delta now={summary.uniqueUsers} before={prev.uniqueUsers} compact />
            </>
          )}{" "}
          · {anonymousShare}% anonymous
        </Small>
        {prev && <Small>vs {periodLabel(prev.from, prev.to, timeZone)}</Small>}
      </Card>
      <Card title="Highlights">
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", rowGap: 3, columnGap: 10, fontSize: 12.5 }}>
          {HIGHLIGHT_FIGURES.map(({ key, label }) => {
            // purchasedHere is absent from an older BFF (mid-deploy): skip the row rather than show a wrong zero.
            const count = summary.highlights[key];
            if (count === undefined) return null;
            const active = activeHighlight === HIGHLIGHT_PARAM[key];
            return (
              <Row key={key} label={label} active={active}>
                {prev && prev.highlights[key] !== undefined && <Delta now={count} before={prev.highlights[key]!} compact />}{" "}
                {count > 0 && !active ? (
                  <Link href={withParamsHref(sp, { highlight: HIGHLIGHT_PARAM[key] })} prefetch={false} style={{ fontWeight: 700 }}>
                    {count.toLocaleString()}
                  </Link>
                ) : (
                  <span style={{ fontWeight: 700, color: count > 0 ? "var(--text)" : "var(--muted)" }}>{count.toLocaleString()}</span>
                )}
              </Row>
            );
          })}
        </div>
      </Card>
      <TopCard title="Top sources" entries={summary.topSources} href={(e) => (e.value ? withParamsHref(sp, { source: exactTextFilter(e.value) }) : null)} />
      <TopCard
        title="Top landing pages"
        entries={summary.topLandingPaths}
        href={(e) => withParamsHref(sp, { landingPath: exactTextFilter(e.value) })}
      />
      <TopCard title="Top campaigns" entries={summary.topCampaigns} href={(e) => withParamsHref(sp, { campaignId: e.value })} />
      {/* `daily` is absent from a BFF older than this admin (mid-deploy), so read it defensively. */}
      {(summary.daily?.length ?? 0) > 1 && <DailyTrend points={summary.daily} capped={summary.dailyCapped} />}
    </section>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ padding: "12px 14px", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 0 }}>
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 6 }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function Big({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1, color: "var(--text)" }}>{children}</div>;
}

function Small({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{children}</div>;
}

function Row({ label, active, children }: { label: string; active?: boolean; children: React.ReactNode }) {
  return (
    <>
      <span
        style={{ color: active ? "var(--text)" : "var(--text-soft)", fontWeight: active ? 700 : 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
      >
        {label}
        {active ? " (filtered)" : ""}
      </span>
      <span style={{ textAlign: "right" }}>{children}</span>
    </>
  );
}

function TopCard({
  title,
  entries,
  href,
}: {
  title: string;
  entries: PageVisitTopEntry[];
  href: (entry: PageVisitTopEntry) => string | null;
}) {
  return (
    <Card title={title}>
      {entries.length === 0 ? (
        <Small>None in this range</Small>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", rowGap: 3, columnGap: 10, fontSize: 12.5 }}>
          {entries.map((e) => {
            const link = href(e);
            return (
              <Row key={`${e.value}|${e.label}`} label={e.label}>
                <span style={{ fontWeight: 700 }}>{e.sessions.toLocaleString()}</span>
                {link && (
                  <Link href={link} prefetch={false} title={`Show only ${e.label}`} style={{ marginLeft: 6, fontSize: 11, fontWeight: 700 }}>
                    →
                  </Link>
                )}
              </Row>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/** "3 Dec" for a YYYY-MM-DD day. The day is already the market's, so format it as UTC to avoid shifting it again. */
function shortDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

const TREND_H = 72;
const SEGMENT_GAP = 2;

/** Sessions per day across the range (B2): one stacked bar a day, logged-in below anonymous, no chart library and no
 * client JS. Each day has a native hover tooltip on its full-height column, and the same numbers are
 * one click away as a table, because the anonymous colour is below 3:1 on the light surface. */
function DailyTrend({ points, capped }: { points: PageVisitDailyPoint[]; capped: boolean }) {
  const max = Math.max(1, ...points.map((p) => p.sessions));
  const peak = points.reduce((best, p) => (p.sessions > best.sessions ? p : best), points[0]);
  // Pixel heights, leaving room for the segment gap so the tallest bar still fits.
  const scale = (n: number) => (n > 0 ? Math.max(1, (n / max) * (TREND_H - SEGMENT_GAP)) : 0);
  return (
    <div style={{ gridColumn: "1 / -1", padding: "12px 14px", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 0 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 14, marginBottom: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--muted)" }}>Sessions per day</div>
        <Legend color="var(--series-1)" label="Logged in" />
        <Legend color="var(--series-2)" label="Anonymous" />
        <span style={{ fontSize: 12, color: "var(--muted)", marginLeft: "auto" }}>
          Peak {peak.sessions.toLocaleString()} on {shortDay(peak.day)}
          {capped && " · busiest range: oldest days left out"}
        </span>
      </div>
      <div
        role="img"
        aria-label={`Sessions per day, ${shortDay(points[0].day)} to ${shortDay(points[points.length - 1].day)}; peak ${peak.sessions} on ${shortDay(peak.day)}`}
        style={{ display: "flex", alignItems: "flex-end", gap: points.length > 60 ? 1 : 2, height: TREND_H, borderBottom: "1px solid var(--border)" }}
      >
        {points.map((p) => {
          const loggedH = scale(p.loggedIn);
          const anonH = scale(p.sessions - p.loggedIn);
          return (
            // The whole column is the hover target, so a quiet day's tooltip is as easy to reach as the peak's.
            <div
              key={p.day}
              title={`${shortDay(p.day)}: ${p.sessions.toLocaleString()} session${p.sessions === 1 ? "" : "s"} (${p.loggedIn.toLocaleString()} logged in)`}
              style={{ flex: "1 1 0", minWidth: 0, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center" }}
            >
              <div style={{ width: "72%", maxWidth: 28, display: "flex", flexDirection: "column", gap: loggedH > 0 && anonH > 0 ? SEGMENT_GAP : 0 }}>
                {anonH > 0 && <div style={{ height: anonH, background: "var(--series-2)", borderRadius: "4px 4px 0 0" }} />}
                {loggedH > 0 && <div style={{ height: loggedH, background: "var(--series-1)", borderRadius: anonH > 0 ? 0 : "4px 4px 0 0" }} />}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
        <span>{shortDay(points[0].day)}</span>
        <span>{shortDay(points[points.length - 1].day)}</span>
      </div>
      <details style={{ marginTop: 6 }}>
        <summary style={{ cursor: "pointer", fontSize: 12, color: "var(--muted)" }}>Show as table</summary>
        <table style={{ marginTop: 6, fontSize: 12, borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ color: "var(--muted)", textAlign: "right" }}>
              <th style={{ textAlign: "left", padding: "2px 12px 2px 0", fontWeight: 700 }}>Day</th>
              <th style={{ padding: "2px 12px", fontWeight: 700 }}>Sessions</th>
              <th style={{ padding: "2px 12px", fontWeight: 700 }}>Logged in</th>
              <th style={{ padding: "2px 0 2px 12px", fontWeight: 700 }}>Anonymous</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.day} style={{ textAlign: "right", color: "var(--text)" }}>
                <td style={{ textAlign: "left", padding: "2px 12px 2px 0" }}>{shortDay(p.day)}</td>
                <td style={{ padding: "2px 12px" }}>{p.sessions.toLocaleString()}</td>
                <td style={{ padding: "2px 12px" }}>{p.loggedIn.toLocaleString()}</td>
                <td style={{ padding: "2px 0 2px 12px" }}>{(p.sessions - p.loggedIn).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--text-soft)" }}>
      <span aria-hidden style={{ width: 10, height: 10, borderRadius: 2, background: color }} />
      {label}
    </span>
  );
}

/** "22 Nov – 28 Nov": the previous period's days, in the market's time zone (the bounds are that zone's midnights). */
function periodLabel(from: string, to: string, timeZone: string): string {
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone });
  const a = day(from);
  const b = day(to);
  return a === b ? a : `${a} – ${b}`;
}

/** ▲ / ▼ against the previous period (B8). In text inks, not green/red: more sessions isn't "good" for every figure,
 * and the arrow plus the number carry the direction without colour. The exact previous figure is in the tooltip. */
function Delta({ now, before, compact }: { now: number; before: number; compact?: boolean }) {
  const diff = now - before;
  const title = `Previous period: ${before.toLocaleString()}`;
  const style: React.CSSProperties = { fontSize: compact ? 11 : 12, fontWeight: 700, color: diff === 0 ? "var(--muted)" : "var(--text-soft)", whiteSpace: "nowrap" };
  if (diff === 0) return <span title={title} style={style}>{compact ? "=" : "no change"}</span>;
  const arrow = diff > 0 ? "▲" : "▼";
  // A percentage from zero is meaningless, so a figure that was 0 shows the plain difference.
  const amount = before === 0 ? `+${diff.toLocaleString()}` : `${Math.round((Math.abs(diff) / before) * 100)}%`;
  return (
    <span title={title} aria-label={`${diff > 0 ? "up" : "down"} ${amount} on the previous period (${before.toLocaleString()})`} style={style}>
      {arrow} {amount}
    </span>
  );
}
