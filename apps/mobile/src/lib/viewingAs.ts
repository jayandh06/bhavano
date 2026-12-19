import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import type { ImpersonationExchangeResponse } from "@bhavano/types";
import { isMarketId, type MarketId } from "@bhavano/types/market";
import { setAnalyticsCollection } from "./firebaseAnalytics";
import { apiUrl } from "./marketEndpoints";
import { getCurrentMarketId, isMarketOffered, onMarketChange, requestMarketSwitch } from "./marketState";
import { appPlatform } from "./platform";
import { withTimeLimit } from "./timeLimit";
import { getViewingAs, setViewingAs, subscribeViewingAs, type ViewingAs } from "./viewingAsState";

export { getViewingAs, isViewingAs } from "./viewingAsState";

/**
 * "View as user" in the app: staff see the app as one user, read-only, for at most an hour. See docs/plans/admin-view-as-user.md.
 *
 * The viewing token is kept apart from the phone's own session, which is never touched: while there is one, HomeSheetsProvider uses it instead
 * of the stored session, and when it is gone the stored session is simply read again. MarketRoot redraws the whole app, with an empty query
 * cache, whenever it starts or ends, so nothing of one account shows in the other.
 */
const STORAGE_KEY = "bhavano.viewingAs";
const REQUEST_LIMIT_MS = 15_000;
/** Storage that never answers must not hold the app on its splash colour. */
const READ_LIMIT_MS = 3_000;

/** Started, and waiting for the app to finish moving to its country. */
let waiting: ViewingAs | null = null;
let usedCode: string | null = null;
let loaded = false;
let hydration: Promise<void> | null = null;
let ending: Promise<boolean> | null = null;

export function useViewingAs(): ViewingAs | null {
  return useSyncExternalStore(subscribeViewingAs, getViewingAs, getViewingAs);
}

/** False until the saved session has been looked for. The app must not draw before that, or it would act as the phone's own account first. */
export function useViewingAsLoaded(): boolean {
  return useSyncExternalStore(subscribeViewingAs, () => loaded, () => loaded);
}

/** The link this code came from has done its work: opening it again (a redraw reports the launch link again) must not ask again. */
export function isViewAsCodeUsed(code: string): boolean {
  return code === usedCode;
}

export function parseStoredViewing(raw: string | null): ViewingAs | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<ViewingAs>;
    if (typeof v.token !== "string" || typeof v.sessionId !== "string" || typeof v.expiresAt !== "number" || !isMarketId(v.market)) return null;
    return {
      token: v.token,
      sessionId: v.sessionId,
      name: typeof v.name === "string" ? v.name : "this user",
      expiresAt: v.expiresAt,
      market: v.market,
      returnMarket: isMarketId(v.returnMarket) ? v.returnMarket : null,
    };
  } catch {
    return null;
  }
}

/** Looks once for a session from before the app was closed, after the country is known. An expired one is cleared, and the app goes back to the
 * country it came from. */
export function hydrateViewingAs(): Promise<void> {
  hydration ??= (async () => {
    let live: ViewingAs | null = null;
    // Throws in a browser, where there is no secure storage.
    const stored = parseStoredViewing(await withTimeLimit(Promise.resolve().then(() => SecureStore.getItemAsync(STORAGE_KEY)), READ_LIMIT_MS).catch(() => null));
    if (stored && stored.market === getCurrentMarketId() && stored.expiresAt > Date.now()) {
      await setAnalyticsCollection(false);
      live = stored;
    } else if (stored) {
      void clear(stored);
      if (stored.returnMarket && stored.market === getCurrentMarketId()) await requestMarketSwitch(stored.returnMarket);
    }
    loaded = true;
    setViewingAs(live);
  })();
  return hydration;
}

async function post(path: string, market: MarketId, init: { token?: string; body?: unknown }): Promise<Response> {
  return withTimeLimit(
    fetch(`${apiUrl(market)}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Client": "app",
        "X-App-Platform": appPlatform(),
        ...(init.token && { Authorization: `Bearer ${init.token}` }),
      },
      body: JSON.stringify(init.body ?? {}),
    }),
    REQUEST_LIMIT_MS,
  );
}

/** Everything a finished session leaves behind. The server is told so the token stops working at once; offline, it runs out by itself. */
async function clear(session: ViewingAs): Promise<void> {
  if (session.expiresAt > Date.now()) void post("/auth/impersonation/end", session.market, { token: session.token }).catch(() => undefined);
  // Before the record goes: the phone remembers "off" between launches, and the record is what says it must be turned on again.
  await setAnalyticsCollection(true);
  await Promise.resolve().then(() => SecureStore.deleteItemAsync(STORAGE_KEY)).catch(() => undefined);
}

// Runs as the country changes: either the move a new session asked for, or leaving the country of the session being viewed.
onMarketChange(() => {
  const left = getViewingAs();
  if (left) void clear(left);
  const arrived = waiting?.market === getCurrentMarketId() ? waiting : null;
  waiting = null;
  setViewingAs(arrived);
});

export type StartViewingResult = { success: true } | { success: false; error: string };

const LINK_DEAD = "This link has expired or was already used. Make a new code on the admin site.";

/** Swaps the one-time code for a viewing session and shows the app as that user. */
export async function startViewing(code: string, market: MarketId): Promise<StartViewingResult> {
  if (getViewingAs()) return { success: false, error: "End the current viewing first." };
  if (!isMarketOffered(market)) return { success: false, error: "This version of the app does not include that country." };

  let session: ImpersonationExchangeResponse;
  try {
    const res = await post("/auth/impersonation/exchange", market, { body: { code } });
    if (!res.ok) {
      return { success: false, error: res.status === 401 || res.status === 400 ? LINK_DEAD : "Could not start viewing. Please try again." };
    }
    session = (await res.json()) as ImpersonationExchangeResponse;
  } catch {
    return { success: false, error: "Couldn't reach Bhavano. Check your connection and try again." };
  }
  usedCode = code;

  const from = getCurrentMarketId();
  const { user } = session;
  const next: ViewingAs = {
    token: session.accessToken,
    sessionId: session.sessionId,
    name: user.name ?? user.phone ?? user.email ?? "this user",
    expiresAt: Date.parse(session.expiresAt),
    market,
    returnMarket: market === from ? null : from,
  };
  // Not kept where there is no secure storage (the browser preview): it then lasts until the app is closed.
  await Promise.resolve().then(() => SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(next))).catch(() => undefined);
  await setAnalyticsCollection(false);

  if (market === from) {
    setViewingAs(next);
    return { success: true };
  }
  waiting = next;
  if (await requestMarketSwitch(market)) return { success: true };
  waiting = null;
  await clear(next);
  return { success: false, error: "Could not change country. Make a new code and try again." };
}

/** Back to the phone's own account, and the country it was on. Safe to call twice. True if this call is the one that ended it. */
export async function endViewing(): Promise<boolean> {
  if (ending) {
    await ending;
    return false;
  }
  const session = getViewingAs();
  if (!session) return false;
  ending = (async () => {
    // Moving country clears the session as it happens (above), so the viewed country's own account is never shown in between.
    if (session.returnMarket && session.returnMarket !== getCurrentMarketId() && (await requestMarketSwitch(session.returnMarket))) return true;
    if (getViewingAs() !== session) return true;
    setViewingAs(null);
    await clear(session);
    return true;
  })().finally(() => {
    ending = null;
  });
  return ending;
}
