import type { MarketId } from "@bhavano/types/market";

/** "View as user" in the app: who staff are viewing, if anyone, with no storage or React in it so anything can ask. `viewingAs.ts` starts, saves
 * and ends it. See docs/plans/admin-view-as-user.md. */
export interface ViewingAs {
  token: string;
  sessionId: string;
  /** Who is being viewed, for the bar. */
  name: string;
  /** Epoch ms. The session is never renewed. */
  expiresAt: number;
  market: MarketId;
  /** The country the app was showing before, when that was another one. */
  returnMarket: MarketId | null;
}

let viewing: ViewingAs | null = null;
const listeners = new Set<() => void>();

export function getViewingAs(): ViewingAs | null {
  return viewing;
}

export function isViewingAs(): boolean {
  return viewing !== null;
}

/** For viewingAs.ts only. Tells the listeners even when nothing changed. */
export function setViewingAs(next: ViewingAs | null): void {
  viewing = next;
  listeners.forEach((listener) => listener());
}

export function subscribeViewingAs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
