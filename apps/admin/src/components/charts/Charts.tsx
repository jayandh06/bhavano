import type { ReactNode } from "react";
import { axisTicks } from "@/lib/adsAndSales";
import { ChartHover, type HoverColumn } from "./ChartHover";

/** Small server-rendered charts: bars side by side, stacked bars, and lines, all on one frame. Each has a table of the same numbers,
 * because hover does not print and some series colours are pale on white. See docs/plans/admin-ads-and-sales-analytics.md. */

export interface ChartSeries {
  name: string;
  color: string;
}

export interface ChartColumn {
  key: string;
  /** Under the axis. */
  axis: string;
  /** In the hover box and the table. */
  label: string;
  /** One per series; null is "not known" and draws nothing. */
  values: (number | null)[];
  /** Still counting: drawn lighter. */
  partial?: boolean;
  /** Further lines for the hover box and the table, after the series. */
  extra?: string[];
}

interface ChartProps {
  title: string;
  note?: ReactNode;
  series: ChartSeries[];
  columns: ChartColumn[];
  kind: "grouped" | "stacked" | "line";
  format: (value: number) => string;
  /** Names of the `extra` values. */
  extraNames?: string[];
  /** What the first table column holds. */
  labelHeading: string;
  /** A marked level, such as break-even. Always kept inside the axis. */
  reference?: { value: number; label: string };
  empty?: string;
}

const HEIGHT = 200;
const GAP = 2;

export function Chart({ title, note, series, columns, kind, format, extraNames = [], labelHeading, reference, empty = "Nothing in this period." }: ChartProps) {
  const total = (values: (number | null)[]) => values.reduce<number>((s, v) => s + (v ?? 0), 0);
  const max = Math.max(0, reference?.value ?? 0, ...columns.map((c) => (kind === "stacked" ? total(c.values) : Math.max(0, ...c.values.map((v) => v ?? 0)))));
  const hasData = columns.some((c) => c.values.some((v) => v !== null && v !== 0));
  const ticks = axisTicks(max);
  const top = ticks[ticks.length - 1];
  const y = (value: number) => (value / top) * 100;

  const hover: HoverColumn[] = columns.map((c) => ({
    label: c.label,
    rows: [
      ...series.flatMap((s, i) => (kind === "stacked" && !c.values[i] ? [] : [{ name: s.name, value: text(c.values[i], format), color: s.color }])),
      ...(kind === "stacked" ? [{ name: "Total", value: format(total(c.values)) }] : []),
      ...extraNames.map((name, i) => ({ name, value: c.extra?.[i] ?? "–" })),
    ],
  }));
  const labelEvery = Math.ceil(columns.length / 8);

  return (
    <section style={{ padding: "14px 16px", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 0 }}>
      <h2 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>{title}</h2>
      {note && <p style={{ fontSize: 12, color: "var(--muted)", margin: "4px 0 0", lineHeight: 1.5 }}>{note}</p>}
      {series.length > 1 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", marginTop: 8 }}>
          {series.map((s) => (
            <span key={s.name} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-soft)" }}>
              <span style={{ width: 10, height: kind === "line" ? 3 : 10, borderRadius: 2, background: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      {!hasData ? (
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "24px 0" }}>{empty}</p>
      ) : (
        <>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <div aria-hidden style={{ display: "grid", fontSize: 11, color: "var(--muted)", textAlign: "right", height: HEIGHT, flexShrink: 0 }}>
              {/* All in one grid cell, so the widest label sets the width; each is then moved to its level. */}
              {ticks.map((t) => (
                <span key={t} style={{ gridArea: "1 / 1", alignSelf: "end", lineHeight: "14px", transform: `translateY(${7 - (y(t) / 100) * HEIGHT}px)` }}>
                  {format(t)}
                </span>
              ))}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ position: "relative", height: HEIGHT }}>
                {ticks.map((t) => (
                  <div key={t} style={{ position: "absolute", left: 0, right: 0, bottom: `${y(t)}%`, height: 1, background: "var(--border)" }} />
                ))}
                {kind === "line" ? <Lines series={series} columns={columns} y={y} /> : <Bars series={series} columns={columns} y={y} stacked={kind === "stacked"} />}
                {reference && (
                  <div style={{ position: "absolute", left: 0, right: 0, bottom: `${y(reference.value)}%`, borderTop: "1px solid var(--text-soft)" }}>
                    <span style={{ position: "absolute", left: 4, bottom: 2, fontSize: 11, color: "var(--text-soft)", background: "var(--surface)", padding: "0 3px" }}>{reference.label}</span>
                  </div>
                )}
                <ChartHover columns={hover} label={title} />
              </div>
              <div aria-hidden style={{ display: "flex", marginTop: 6, fontSize: 11, color: "var(--muted)" }}>
                {columns.map((c, i) => (
                  <span key={c.key} style={{ flex: "1 1 0", minWidth: 0, display: "flex", justifyContent: "center", whiteSpace: "nowrap" }}>
                    {/* On a phone every other label goes, or they run together. */}
                    {i % labelEvery === 0 ? <span className={labelEvery > 1 && (i / labelEvery) % 2 === 1 ? "chart-axis-minor" : undefined}>{c.axis}</span> : null}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <details style={{ marginTop: 10 }}>
            <summary style={{ cursor: "pointer", fontSize: 12, color: "var(--muted)" }}>Show as table</summary>
            <div style={{ overflowX: "auto", maxHeight: 320, marginTop: 6 }}>
              <table style={{ fontSize: 12, borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ color: "var(--muted)" }}>
                    {[labelHeading, ...series.map((s) => s.name), ...(kind === "stacked" ? ["Total"] : []), ...extraNames].map((h, i) => (
                      <th key={h} style={{ ...cell, textAlign: i === 0 ? "left" : "right" }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {columns.map((c) => (
                    <tr key={c.key}>
                      <td style={cell}>{c.label}</td>
                      {[...series.map((_, i) => text(c.values[i], format)), ...(kind === "stacked" ? [format(total(c.values))] : []), ...(c.extra ?? [])].map((v, i) => (
                        <td key={i} style={{ ...cell, textAlign: "right" }}>
                          {v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

const text = (value: number | null, format: (v: number) => string) => (value === null ? "–" : format(value));

const cell: React.CSSProperties = { padding: "3px 14px 3px 0", whiteSpace: "nowrap" };

function Bars({ series, columns, y, stacked }: { series: ChartSeries[]; columns: ChartColumn[]; y: (v: number) => number; stacked: boolean }) {
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex" }}>
      {columns.map((c) => (
        <div key={c.key} style={{ flex: "1 1 0", minWidth: 0, display: "flex", justifyContent: "center", alignItems: "flex-end", opacity: c.partial ? 0.5 : 1 }}>
          <div
            style={{
              width: "76%",
              maxWidth: stacked ? 36 : 56,
              height: "100%",
              display: "flex",
              // Stacked from the baseline up, the first series at the bottom.
              flexDirection: stacked ? "column-reverse" : "row",
              alignItems: stacked ? "stretch" : "flex-end",
              gap: stacked ? 0 : columns.length > 20 ? 1 : GAP,
            }}
          >
            {series.map((s, i) => {
              const value = c.values[i];
              if (!value) return stacked ? null : <div key={s.name} style={{ flex: "1 1 0" }} />;
              const last = stacked && !c.values.slice(i + 1).some(Boolean);
              return (
                <div
                  key={s.name}
                  style={{
                    ...(stacked ? { flexShrink: 0 } : { flex: "1 1 0" }),
                    height: `${y(value)}%`,
                    minHeight: 1,
                    boxSizing: "border-box",
                    background: s.color,
                    // The gap between segments is taken out of the segment, so the stack still ends at its true height.
                    borderTop: stacked && !last && y(value) > 2 ? `${GAP}px solid var(--surface)` : undefined,
                    borderRadius: !stacked || last ? "3px 3px 0 0" : 0,
                  }}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Lines({ series, columns, y }: { series: ChartSeries[]; columns: ChartColumn[]; y: (v: number) => number }) {
  const n = columns.length;
  const x = (i: number) => ((i + 0.5) / n) * 100;
  return (
    <>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
        {series.map((s, si) => {
          let drawing = false;
          const path = columns
            .map((c, i) => {
              const value = c.values[si];
              if (value === null) {
                drawing = false; // An unknown value breaks the line rather than pretending to be 0.
                return "";
              }
              const command = `${drawing ? "L" : "M"}${x(i).toFixed(3)},${(100 - y(value)).toFixed(3)}`;
              drawing = true;
              return command;
            })
            .join("");
          return <path key={s.name} d={path} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      {/* Dots only where there is room for them, and on a point with no neighbour, which has no line to be seen by. */}
      {series.map((s, si) =>
        columns.map((c, i) => {
          const value = c.values[si];
          const alone = (columns[i - 1]?.values[si] ?? null) === null && (columns[i + 1]?.values[si] ?? null) === null;
          if (value === null || (n > 16 && !alone)) return null;
          return (
            <span
              key={`${s.name}-${c.key}`}
              style={{ position: "absolute", left: `${x(i)}%`, bottom: `${y(value)}%`, width: 8, height: 8, margin: "0 0 -4px -4px", borderRadius: "50%", background: s.color, boxShadow: "0 0 0 2px var(--surface)" }}
            />
          );
        }),
      )}
    </>
  );
}
