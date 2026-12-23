import type { ChartSeries } from "./Charts";

interface ShareBar {
  label: string;
  /** At the right of the bar. */
  note: string;
  /** One per part, in order; null when there is nothing to share out. `percent` is of the whole bar. */
  parts: { name: string; color: string; percent: number; text: string }[] | null;
}

/** One full-width bar per row, split by share. Shares are read across the rows, so every bar has the same length whatever its total. */
export function ShareBars({ title, note, series, bars, empty }: { title: string; note?: string; series: ChartSeries[]; bars: ShareBar[]; empty: string }) {
  return (
    <section style={{ padding: "14px 16px", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 0 }}>
      <h2 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>{title}</h2>
      {note && <p style={{ fontSize: 12, color: "var(--muted)", margin: "4px 0 0", lineHeight: 1.5 }}>{note}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", marginTop: 8 }}>
        {series.map((s) => (
          <span key={s.name} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-soft)" }}>
            <span style={{ width: 10, height: 10, borderRadius: 2, background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
      <div style={{ display: "grid", gap: 14, marginTop: 16 }}>
        {bars.map((bar) => (
          <div key={bar.label}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "2px 12px", fontSize: 13, marginBottom: 5 }}>
              <strong>{bar.label}</strong>
              <span style={{ color: "var(--text-soft)" }}>{bar.parts ? bar.note : empty}</span>
            </div>
            <div role="img" aria-label={bar.parts ? `${bar.label}: ${bar.parts.map((p) => p.text).join(", ")}` : `${bar.label}: ${empty}`} style={{ display: "flex", gap: 2, height: 22, borderRadius: 4, overflow: "hidden", background: bar.parts ? undefined : "var(--surface-alt)" }}>
              {bar.parts?.map((p) => (
                <div key={p.name} title={p.text} style={{ flex: `${p.percent} 1 0`, minWidth: 2, background: p.color }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
