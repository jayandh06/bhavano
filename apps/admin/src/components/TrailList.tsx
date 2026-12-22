"use client";

import { useState } from "react";
import type { PageViewDto } from "@bhavano/types";
import type { MarketId } from "@bhavano/types/market";
import { formatDateTime } from "@/lib/formatDateTime";
import {
  formatTimeOnPage,
  TRAIL_KINDS,
  trailEntryHref,
  trailKind,
  trailPageName,
  trailRows,
  trailText,
  type TrailKind,
} from "@/lib/pageTrail";

/** Colour only backs up the label: every entry also says its kind in words. */
const KIND_COLORS: Record<TrailKind, string> = {
  page: "var(--text-soft)",
  action: "var(--green)",
  shown: "var(--hl-ad-edge)",
  problem: "var(--danger)",
  system: "var(--muted)",
  staff: "var(--hl-requirement-edge)",
};

const KIND_ORDER = Object.keys(TRAIL_KINDS) as TrailKind[];

/** A session's page trail as rows (B6): who caused each entry, time on each page, entry and exit marked, and runs of filter
 * changes on one page folded into a single row. Shared by the inline panel on /page-visits and the full
 * /page-visits/[sessionId] page, so the two never read differently. */
export function TrailList({
  pageViews,
  marketId,
  complete,
  size = "compact",
}: {
  pageViews: PageViewDto[];
  marketId: MarketId;
  /** False when the trail was cut short (more views than were sent), so its last page isn't called the exit. */
  complete: boolean;
  size?: "compact" | "full";
}) {
  const full = size === "full";
  const [only, setOnly] = useState<TrailKind | null>(null);
  // Rows are built from the whole trail, then filtered: time on page and entry/exit don't change with the filter.
  const rows = trailRows(pageViews, { complete }).map((row) => ({ ...row, kind: trailKind(row.pv) }));
  const present = KIND_ORDER.filter((kind) => rows.some((row) => row.kind === kind));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {present.length > 1 && (
        <div role="group" aria-label="Filter the trail" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 4 }}>
          <FilterChip active={only === null} color="var(--text)" onClick={() => setOnly(null)}>
            Everything
          </FilterChip>
          {present.map((kind) => (
            <FilterChip
              key={kind}
              active={only === kind}
              color={KIND_COLORS[kind]}
              title={TRAIL_KINDS[kind].hint}
              onClick={() => setOnly(only === kind ? null : kind)}
            >
              {TRAIL_KINDS[kind].label} ({rows.filter((row) => row.kind === kind).length})
            </FilterChip>
          ))}
        </div>
      )}
      {rows
        .filter((row) => only === null || row.kind === only)
        .map((row) => {
          const { pv, kind } = row;
          const href = trailEntryHref(pv.path, pv.query, marketId);
          const name = trailPageName(pv.path);
          const text = trailText(pv, marketId);
          const color = KIND_COLORS[kind];
          return (
            <div
              key={`${pv.path}-${row.at}-${row.index}`}
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "flex-start",
                gap: "4px 12px",
                border: `1px solid ${kind === "problem" ? "var(--danger)" : "var(--border)"}`,
                borderLeft: `4px solid ${color}`,
                borderRadius: 9,
                padding: full ? "10px 14px" : "8px 12px",
                background: row.isEvent ? "var(--surface-alt)" : "var(--surface)",
                fontSize: 13,
              }}
            >
              {/* Time, then kind, at fixed widths, so every row's text starts in the same column. */}
              <div style={{ flexShrink: 0, width: full ? 150 : 130 }}>
                <div style={{ fontSize: full ? 11.5 : 11, color: "var(--muted)" }}>{formatDateTime(row.at)}</div>
                {row.timeOnPageMs !== null && (
                  <div style={{ fontSize: full ? 11 : 10.5, color: "var(--text-soft)" }}>{formatTimeOnPage(row.timeOnPageMs)} on this page</div>
                )}
              </div>
              <div title={TRAIL_KINDS[kind].hint} style={{ flexShrink: 0, width: 108, fontSize: 11.5, fontWeight: 700, color, cursor: "help" }}>
                {TRAIL_KINDS[kind].label}
              </div>
              {/* Drops to its own line where it can't have 240px (a phone), instead of squeezing into a sliver. */}
              <div style={{ flex: "1 1 240px", minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 8px" }}>
                <span style={{ color: "var(--muted)", fontSize: 11.5 }}>{row.index}.</span>
                {name && <span style={{ fontWeight: 700 }}>{name}</span>}
                {/* A bare path stays in monospace; an event or a form step is a sentence. */}
                <span style={text.startsWith("/") ? { fontFamily: MONO, fontSize: full ? 12.5 : 11, overflowWrap: "anywhere" } : { overflowWrap: "anywhere" }}>
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: "var(--green)" }}>
                      {text}
                    </a>
                  ) : (
                    text
                  )}
                </span>
                {row.isEntry && <Tag>Entry</Tag>}
                {row.isExit && <Tag>Exit</Tag>}
                {row.folded > 0 && (
                  <span style={{ fontSize: 11, color: "var(--muted)" }}>
                    +{row.folded} {row.foldedFilterChanges ? `filter change${row.folded === 1 ? "" : "s"}` : `repeat view${row.folded === 1 ? "" : "s"}`}
                    {row.foldedFilterChanges && " (showing the last)"}
                  </span>
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}

const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

function FilterChip({
  active,
  color,
  title,
  onClick,
  children,
}: {
  active: boolean;
  color: string;
  title?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={active}
      onClick={onClick}
      style={{
        fontSize: 11.5,
        fontWeight: 700,
        padding: "3px 10px",
        borderRadius: 999,
        border: `1px solid ${active ? color : "var(--border)"}`,
        background: active ? "var(--surface-alt)" : "var(--surface)",
        color,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        fontSize: 10,
        fontWeight: 800,
        letterSpacing: "0.05em",
        textTransform: "uppercase",
        padding: "1px 6px",
        borderRadius: 999,
        border: "1px solid var(--green)",
        color: "var(--green)",
      }}
    >
      {children}
    </span>
  );
}
