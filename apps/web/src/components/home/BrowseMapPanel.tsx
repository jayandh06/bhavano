"use client";

import dynamic from "next/dynamic";
import type { BrowseMapPoint } from "@/lib/browseMap";

// Client-only and split out: a crawler, and every visitor who never turns the map on, gets none of
// its code. The Maps script is loaded later still, by BrowseMap itself.
const BrowseMap = dynamic(() => import("./BrowseMap"), { ssr: false });

/**
 * The sticky map column beside the browse results (docs/plans/desktop-split-map-view.md). Its box
 * is server-rendered at a fixed size, so the map filling it moves nothing on the page. Hidden below
 * 1280px, where BrowseMap also never loads the Maps script.
 */
export function BrowseMapPanel({ points, shownCount, pageCount }: { points: BrowseMapPoint[]; shownCount: number; pageCount: number }) {
  return (
    <aside
      data-browse-map
      aria-label="Map of these listings"
      className="hidden xl:block xl:col-start-2 xl:row-start-1 sticky top-[181px] h-[calc(100vh-197px)] min-h-[420px] rounded-2xl overflow-hidden border border-border bg-surface"
    >
      <BrowseMap points={points} />
      <div className="absolute left-2 bottom-2 rounded-md bg-surface/95 px-2 py-1 text-[11.5px] text-text-soft shadow-card pointer-events-none">
        {shownCount < pageCount ? `${shownCount} of ${pageCount} on the map` : `${pageCount} on the map`}
        {points.some((p) => p.approximate) && " · hollow pins: area centre"}
      </div>
    </aside>
  );
}
