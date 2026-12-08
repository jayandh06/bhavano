import type { PageViewDto } from "@bhavano/types";
import type { MarketId } from "@bhavano/types/market";
import { formatDateTime } from "@/lib/formatDateTime";
import { formatTimeOnPage, trailEntry, trailEntryHref, trailPath, trailRows, trailText } from "@/lib/pageTrail";

/** A session's page trail as rows (B6): time on each page, entry and exit marked, and runs of filter changes on one page
 * folded into a single row. Shared by the inline panel on /page-visits and the full /page-visits/[sessionId] page, so
 * the two never read differently. No hooks, so it renders on the server for the full page and inside the client table. */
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
  const rows = trailRows(pageViews, { complete });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {rows.map((row) => {
        const { pv } = row;
        const href = trailEntryHref(pv.path, pv.query, marketId);
        return (
          <div
            key={`${pv.path}-${row.at}-${row.index}`}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 12,
              border: trailEntry(trailPath(pv)).isError ? "1px solid var(--danger)" : "1px solid var(--border)",
              borderRadius: 9,
              padding: full ? "10px 14px" : "8px 12px",
              background: row.isEvent ? "var(--surface-alt)" : "var(--surface)",
              fontSize: 13,
            }}
          >
            {/* Time first, left-aligned at a fixed width, so every row's text starts in the same column. */}
            <div style={{ flexShrink: 0, width: full ? 150 : 130 }}>
              <div style={{ fontSize: full ? 11.5 : 11, color: "var(--muted)" }}>{formatDateTime(row.at)}</div>
              {row.timeOnPageMs !== null && (
                <div style={{ fontSize: full ? 11 : 10.5, color: "var(--text-soft)" }}>{formatTimeOnPage(row.timeOnPageMs)} on this page</div>
              )}
            </div>
            <div style={{ minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 8px" }}>
              <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: full ? 13.5 : 11, overflowWrap: "anywhere" }}>
                {row.index}.{" "}
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: "var(--green)" }}>
                    {trailText(pv, marketId)}
                  </a>
                ) : (
                  trailText(pv, marketId)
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
