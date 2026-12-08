"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import type { ListingVideoDto } from "@bhavano/types";
import { MediaLightbox } from "./MediaLightbox";

export type MediaItem =
  | { kind: "photo"; url: string }
  | { kind: "video"; url: string; posterUrl: string; durationSec: number };

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** How many items the desktop mosaic shows: one large plus up to four tiles. */
const MOSAIC_ITEMS = 5;

/** Desktop (lg+) placement of item `i` in a mosaic of `n` items, on a 3-column
 * (`2fr 1fr 1fr`), 2-row grid. Item 0 is always the large one on the left; the rest fill the
 * right-hand 2×2 so there is never an empty cell, whatever the count. */
function mosaicCellClass(i: number, n: number): string {
  if (i === 0) return n === 1 ? "lg:col-span-3 lg:row-span-2" : "lg:row-span-2";
  if (i >= MOSAIC_ITEMS) return "lg:hidden";
  if (n === 2) return "lg:col-span-2 lg:row-span-2";
  if (n === 3) return "lg:col-span-2";
  if (n === 4 && i === 1) return "lg:col-span-2";
  return "";
}

/** The listing-detail media (docs/plans/responsive-layout-space-use.md, phase 3).
 *
 * One list of slides, laid out two ways by CSS alone so every image exists once in the HTML
 * (the first is the page's LCP image and must not be fetched twice):
 * - below lg: a full-bleed, swipeable strip (CSS scroll-snap, no carousel library) with a "1 / 7"
 *   counter. Replaces the old fixed 320px hero plus 80px thumbnail row.
 * - lg and up: a mosaic, one large photo and up to four tiles, with "+N" on the last tile when
 *   there are more.
 * Tapping any slide opens MediaLightbox at that item. Videos show their poster with a play mark
 * and play in the lightbox (preload none, as before).
 *
 * Still a Client Component only for the counter and lightbox state; Next server-renders it, so the
 * first image is in the initial HTML with `priority`, as before. */
export function ListingMediaGallery({
  photosFull,
  videos,
  title,
  tag,
  closedLabel,
  imgColors,
  imgLabel,
}: {
  photosFull: string[];
  videos: ListingVideoDto[];
  title: string;
  tag: string;
  /** The listing's own status label ("Sold"/"Rented"/"Deactivated") when the owner/admin has
   * explicitly closed it — `null`/`undefined` while still active. Replaces an age-based
   * "Expired" badge (see docs/plans/explicit-close-not-auto-expire.md): nothing here is ever
   * shown just because a listing is old, only because someone closed it. */
  closedLabel?: string | null;
  imgColors: [string, string];
  imgLabel: string;
}) {
  const items: MediaItem[] = [
    ...photosFull.map((url): MediaItem => ({ kind: "photo", url })),
    ...videos.map((v): MediaItem => ({ kind: "video", url: v.url, posterUrl: v.posterUrl, durationSec: v.durationSec })),
  ];
  const [activeIndex, setActiveIndex] = useState(0);
  const [visibleIndex, setVisibleIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const n = items.length;
  const hiddenOnDesktop = Math.max(0, n - MOSAIC_ITEMS);

  function open(i: number) {
    setActiveIndex(i);
    setLightboxOpen(true);
  }

  // Only meaningful while the strip scrolls (below lg); on the desktop grid scrollLeft stays 0.
  function onStripScroll() {
    const el = stripRef.current;
    if (!el || el.clientWidth === 0) return;
    setVisibleIndex(Math.min(n - 1, Math.round(el.scrollLeft / el.clientWidth)));
  }

  return (
    <>
      {/* Full bleed below sm (the page pads 16px, so -mx-4 reaches the screen edges); rounded,
        * in-column from sm. Height comes from the aspect ratio below lg and is fixed on the
        * mosaic, so the box is reserved before any image loads (no layout shift). */}
      <div className="relative -mx-4 sm:mx-0 mb-5">
        <div
          ref={stripRef}
          onScroll={onStripScroll}
          className="flex overflow-x-auto snap-x snap-mandatory scrollbar-none aspect-[4/3] sm:aspect-[16/9] sm:rounded-2xl lg:aspect-auto lg:h-[440px] lg:overflow-hidden lg:grid lg:grid-cols-[2fr_1fr_1fr] lg:grid-rows-2 lg:gap-2"
          style={
            n > 0
              ? undefined
              : { background: `repeating-linear-gradient(135deg, ${imgColors[0]}, ${imgColors[0]} 14px, ${imgColors[1]} 14px, ${imgColors[1]} 28px)` }
          }
        >
          {n === 0 && (
            <span className="m-auto font-mono text-[13px] text-[#ffffffcc] bg-[#00000030] px-3 py-1.5 rounded-md">{imgLabel}</span>
          )}
          {items.map((item, i) => (
            <button
              key={item.kind === "photo" ? item.url : item.url + item.posterUrl}
              type="button"
              onClick={() => open(i)}
              aria-label={i === 0 ? "View full size" : `View ${item.kind} ${i + 1} of ${n}`}
              className={`relative shrink-0 w-full h-full snap-start border-0 p-0 bg-surface-alt cursor-zoom-in overflow-hidden lg:w-auto lg:rounded-xl ${mosaicCellClass(i, n)}`}
            >
              <Image
                src={item.kind === "photo" ? item.url : item.posterUrl}
                alt={i === 0 ? title : `${title} ${item.kind} ${i + 1}`}
                fill
                priority={i === 0}
                // The large slot and a tile spanning two columns (2–4 items) are ~600px on desktop;
                // a single tile ~300px.
                sizes={
                  i === 0 || mosaicCellClass(i, n).includes("col-span-2")
                    ? "(max-width: 1023px) 100vw, 640px"
                    : "(max-width: 1023px) 100vw, 320px"
                }
                className="object-cover"
              />
              {item.kind === "video" && (
                <>
                  <span className="absolute inset-0 flex items-center justify-center bg-[#00000033] text-white text-3xl">▶</span>
                  <span className="absolute bottom-2 left-2 bg-[#000000aa] text-white text-[11px] font-bold px-1.5 rounded">
                    {formatDuration(item.durationSec)}
                  </span>
                </>
              )}
              {i === MOSAIC_ITEMS - 1 && hiddenOnDesktop > 0 && (
                <span className="hidden lg:flex absolute inset-0 items-center justify-center bg-[#00000066] text-white text-lg font-bold">
                  +{hiddenOnDesktop}
                </span>
              )}
            </button>
          ))}
        </div>
        <span className="absolute top-3 left-3 sm:top-4 sm:left-4 bg-green text-on-green text-xs font-bold px-3 py-[5px] rounded-md pointer-events-none">
          {tag}
        </span>
        {closedLabel && (
          <span className="absolute top-3 right-3 sm:top-4 sm:right-4 bg-[#242420] text-[#F5F1E6] text-xs font-bold px-3 py-[5px] rounded-md pointer-events-none">
            {closedLabel}
          </span>
        )}
        {n > 1 && (
          <span className="lg:hidden absolute bottom-3 right-3 bg-[#000000a6] text-white text-[12px] font-bold px-2 py-1 rounded-md pointer-events-none tabular-nums">
            {visibleIndex + 1} / {n}
          </span>
        )}
        {n > 1 && (
          <button
            type="button"
            onClick={() => open(0)}
            className="hidden lg:flex absolute bottom-4 left-4 items-center gap-1.5 bg-surface text-text border border-border rounded-lg px-3 py-1.5 text-[13px] font-bold cursor-pointer shadow-card"
          >
            Show all {n} {videos.length > 0 ? "photos and videos" : "photos"}
          </button>
        )}
      </div>

      {lightboxOpen && (
        <MediaLightbox
          items={items}
          index={activeIndex}
          title={title}
          onClose={() => setLightboxOpen(false)}
          onIndexChange={setActiveIndex}
        />
      )}
    </>
  );
}
