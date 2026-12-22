import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { BulkAd } from "./listingBulkActions";

/** The ads ticked on admin Listings, kept while moving between pages of the same list. The page buttons reload the whole page, so
 * React state would be lost; this lives in the browser tab's own storage instead. Only what the bulk bar needs is kept: the ad's
 * title and states, nothing about its owner. */
const STORAGE_KEY = "bhavano_admin_listing_selection";

/** Cuts a row down to what is stored. */
export function toBulkAd(ad: BulkAd): BulkAd {
  return {
    id: ad.id,
    title: ad.title,
    status: ad.status,
    publishState: ad.publishState,
    moderationState: ad.moderationState,
    adminReviewed: ad.adminReviewed,
    isBoosted: ad.isBoosted,
    postedNotificationSent: ad.postedNotificationSent,
    ...(ad.awaitingPayment ? { awaitingPayment: { remindersSent: ad.awaitingPayment.remindersSent } } : {}),
  };
}

/** The stored selection, or nothing when it was made on a list with other filters: ads the admin can no longer see in the list
 * must not stay ticked. `view` identifies the list (its tab and filters, not its page or order). */
export function readSelection(raw: string | null, view: string): BulkAd[] {
  if (!raw) return [];
  try {
    const saved = JSON.parse(raw) as { view?: unknown; ads?: unknown };
    return saved.view === view && Array.isArray(saved.ads) ? (saved.ads as BulkAd[]) : [];
  } catch {
    return [];
  }
}

/** The selection after ticking or unticking one ad. With Shift, every ad between it and the last one clicked gets the same state. */
export function toggledSelection(selected: BulkAd[], pageAds: BulkAd[], id: string, shiftFrom: string | null): BulkAd[] {
  const on = !selected.some((ad) => ad.id === id);
  const to = pageAds.findIndex((ad) => ad.id === id);
  const from = shiftFrom === null ? -1 : pageAds.findIndex((ad) => ad.id === shiftFrom);
  const range = from === -1 ? pageAds.slice(to, to + 1) : pageAds.slice(Math.min(from, to), Math.max(from, to) + 1);
  return withSelected(selected, range, on);
}

/** The selection with these ads ticked or unticked. */
export function withSelected(selected: BulkAd[], ads: BulkAd[], on: boolean): BulkAd[] {
  const ids = new Set(ads.map((ad) => ad.id));
  const others = selected.filter((ad) => !ids.has(ad.id));
  return on ? [...others, ...ads] : others;
}

let current: string | null | undefined;
const listeners = new Set<() => void>();

function snapshot(): string | null {
  if (current === undefined) {
    try {
      current = sessionStorage.getItem(STORAGE_KEY);
    } catch {
      current = null;
    }
  }
  return current;
}

function store(raw: string | null) {
  current = raw;
  try {
    if (raw === null) sessionStorage.removeItem(STORAGE_KEY);
    else sessionStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // Storage is full or blocked: the selection still works on this page.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useListingSelection(view: string): [BulkAd[], (ads: BulkAd[]) => void] {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const selected = useMemo(() => readSelection(raw, view), [raw, view]);
  const select = useCallback(
    (ads: BulkAd[]) => store(ads.length === 0 ? null : JSON.stringify({ view, ads: ads.map(toBulkAd) })),
    [view],
  );
  return [selected, select];
}
