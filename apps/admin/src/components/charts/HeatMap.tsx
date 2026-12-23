import type { ReactNode } from "react";
import { ChartHover } from "./ChartHover";

interface HeatMapProps {
  title: string;
  note?: ReactNode;
  /** Down the side. */
  rowNames: string[];
  /** Along the top of the hover box and the table; `axis` is blank where there is no room for it. */
  columns: { label: string; axis: string }[];
  /** One list per row. */
  values: number[][];
  format: (value: number) => string;
  color: string;
}

const ROW_HEIGHT = 22;

/** Rows by columns of one colour, darker for more. Hover reads a whole column; the table has the same numbers. */
export function HeatMap({ title, note, rowNames, columns, values, format, color }: HeatMapProps) {
  const max = Math.max(0, ...values.flat());
  // From 12%, so the smallest amount still differs from nothing.
  const shade = (value: number) => (value > 0 ? `color-mix(in srgb, ${color} ${Math.round(12 + (value / max) * 88)}%, var(--surface))` : "var(--surface-alt)");
  const hover = columns.map((c, i) => ({ label: c.label, rows: rowNames.map((name, r) => ({ name, value: format(values[r][i]), color: shade(values[r][i]) })) }));

  return (
    <section style={{ padding: "14px 16px", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 0 }}>
      <h2 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>{title}</h2>
      {note && <p style={{ fontSize: 12, color: "var(--muted)", margin: "4px 0 0", lineHeight: 1.5 }}>{note}</p>}
      {max === 0 ? (
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "24px 0" }}>Nothing in this period.</p>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 12, color: "var(--text-soft)" }}>
            {format(0)}
            <span style={{ width: 90, height: 10, borderRadius: 2, background: `linear-gradient(to right, ${shade(max / 1000)}, ${color})` }} />
            {format(max)}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <div aria-hidden style={{ fontSize: 11, color: "var(--muted)", textAlign: "right", flexShrink: 0 }}>
              {rowNames.map((name) => (
                <div key={name} style={{ height: ROW_HEIGHT, lineHeight: `${ROW_HEIGHT}px` }}>
                  {name}
                </div>
              ))}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ position: "relative" }}>
                {values.map((row, r) => (
                  <div key={rowNames[r]} style={{ display: "flex", height: ROW_HEIGHT }}>
                    {row.map((value, i) => (
                      <div key={i} style={{ flex: "1 1 0", minWidth: 0, padding: 1 }}>
                        <div style={{ height: "100%", borderRadius: 2, background: shade(value) }} />
                      </div>
                    ))}
                  </div>
                ))}
                <ChartHover columns={hover} label={title} />
              </div>
              <div aria-hidden style={{ display: "flex", marginTop: 6, fontSize: 11, color: "var(--muted)" }}>
                {columns.map((c) => (
                  <span key={c.label} style={{ flex: "1 1 0", minWidth: 0, display: "flex", justifyContent: "center", whiteSpace: "nowrap" }}>
                    {c.axis}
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
                    <th style={{ ...cell, textAlign: "left" }}>Hour</th>
                    {rowNames.map((name) => (
                      <th key={name} style={cell}>
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {columns.map((c, i) => (
                    <tr key={c.label}>
                      <td style={{ ...cell, textAlign: "left" }}>{c.label}</td>
                      {values.map((row, r) => (
                        <td key={rowNames[r]} style={cell}>
                          {format(row[i])}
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

const cell: React.CSSProperties = { padding: "3px 14px 3px 0", whiteSpace: "nowrap", textAlign: "right" };
