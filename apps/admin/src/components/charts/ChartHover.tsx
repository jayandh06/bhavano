"use client";

import { useState } from "react";

export interface HoverColumn {
  label: string;
  rows: { name: string; value: string; color?: string }[];
}

/** The hover layer over a chart whose columns are equally wide: the whole column is the target, so a small bar is as easy to read as a
 * tall one. Also works by keyboard (focus the chart, then the arrow keys) and by tap. Only labels reach the browser, not chart code. */
export function ChartHover({ columns, label }: { columns: HoverColumn[]; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const n = columns.length;
  const column = active === null ? null : columns[active];
  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * n)));
  };

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={`${label}. Use the left and right arrow keys to read each value.`}
      onPointerMove={(e) => setActive(at(e))}
      onPointerDown={(e) => setActive(at(e))}
      onPointerLeave={() => setActive(null)}
      onFocus={() => setActive((i) => i ?? n - 1)}
      onBlur={() => setActive(null)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        setActive((i) => Math.min(n - 1, Math.max(0, (i ?? n - 1) + (e.key === "ArrowLeft" ? -1 : 1))));
      }}
      style={{ position: "absolute", inset: 0 }}
    >
      {column && active !== null && (
        <>
          <div
            style={{ position: "absolute", top: 0, bottom: 0, left: `${(active / n) * 100}%`, width: `${100 / n}%`, background: "var(--muted)", opacity: 0.14, pointerEvents: "none" }}
          />
          <div
            role="status"
            style={{
              position: "absolute",
              top: 0,
              // On whichever side has room, so it never covers the column it describes.
              ...(active < n / 2 ? { left: `calc(${((active + 1) / n) * 100}% + 8px)` } : { right: `calc(${((n - active) / n) * 100}% + 8px)` }),
              zIndex: 2,
              pointerEvents: "none",
              width: "max-content",
              maxWidth: 260,
              padding: "8px 10px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              boxShadow: "0 4px 14px var(--shadow)",
              fontSize: 12,
              color: "var(--text)",
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 4 }}>{column.label}</div>
            {column.rows.map((row) => (
              <div key={row.name} style={{ display: "flex", alignItems: "center", gap: 6, lineHeight: 1.6 }}>
                {row.color && <span style={{ width: 8, height: 8, borderRadius: 2, background: row.color, flexShrink: 0 }} />}
                <span style={{ color: "var(--text-soft)" }}>{row.name}</span>
                <strong style={{ marginLeft: "auto", paddingLeft: 10 }}>{row.value}</strong>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
