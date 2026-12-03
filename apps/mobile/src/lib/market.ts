import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { appMarket, isMarketId, type MarketConfig, type MarketId } from "@bhavano/types/market";
import {
  askForFirstMarket,
  completeFirstChoice,
  completeMarketSwitch,
  finishMarketLoad,
  getCurrentMarketId,
  getMarketPhase,
  isMarketOffered,
  SESSION_TOKEN_NAME,
  requestMarketSwitch,
  subscribeMarket,
  type MarketPhase,
} from "./marketState";
import { isUsPhone } from "./deviceRegion";
import { appPlatform } from "./platform";

export { getCurrentMarketId, marketKey, marketSwitchEnabled } from "./marketState";

/**
 * The market the app is showing: India unless something has chosen another one. Saved on the phone, so the choice lasts across launches. The root
 * layout shows nothing until it is known, so no request can go to the wrong market's server. Every screen reads it through `useMarket`.
 *
 * On a build that offers the US, a phone set up for the US (region and time zone) is asked once: a new install, and also an update from an
 * earlier version where nobody is signed in. Someone signed in to India stays there without a question, as does every other phone.
 * See docs/plans/mobile-market-switch.md.
 */
const STORAGE_KEY = "bhavano.market";
/** Set once the question is settled. Without it a saved "in" may only be what version 1.6.0 wrote by itself on an update. */
const SETTLED_KEY = "bhavano.market.asked";

let hydration: Promise<void> | null = null;

async function load(): Promise<void> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  const saved = isMarketId(raw) && isMarketOffered(raw) ? raw : null;
  // A saved choice of another country needs no question.
  if ((saved === null || saved === "in") && isMarketOffered("us") && isUsPhone()) {
    if (await needsToAsk()) return askForFirstMarket();
  }
  finishMarketLoad(saved);
}

/** For a US phone on India or on nothing saved. When the answer is no, India is saved, so a later launch never asks. */
async function needsToAsk(): Promise<boolean> {
  // Must be read before anything else writes: the app's screens, which do, are not drawn yet.
  const keys = await AsyncStorage.getAllKeys();
  if (keys.length === 0) return true;
  if (keys.includes(SETTLED_KEY)) return false;
  // Data under a US name means they have used the US app and went back to India themselves.
  if (!keys.some((key) => key.endsWith(".us")) && !(await signedInToIndia())) return true;
  await save("in");
  return false;
}

/** Unreadable counts as signed in: better not to ask than to move someone away from their account. */
async function signedInToIndia(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(SESSION_TOKEN_NAME)) !== null;
  } catch {
    return true;
  }
}

async function save(id: MarketId): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, id);
  await AsyncStorage.setItem(SETTLED_KEY, "1");
}

/** Loads the saved market once. A stored value that is not a known, offered market, or storage failing, means India. Resolves once the app knows
 * what to do, which on a first launch may be to ask (the phase is then "choosing"). */
export function hydrateMarket(): Promise<void> {
  hydration ??= load().catch(() => finishMarketLoad(null));
  return hydration;
}

/** The person's answer to the first question. */
export function chooseFirstMarket(id: MarketId): void {
  if (completeFirstChoice(id)) void save(id).catch(() => undefined);
}

/** Moves the app to another market. The root layout finishes the switch by calling `applyMarketSwitch`. */
export async function switchMarket(id: MarketId): Promise<void> {
  await hydrateMarket();
  await requestMarketSwitch(id);
}

/** For the root layout only: call once the old market's screens have been removed. */
export function applyMarketSwitch(): void {
  const id = completeMarketSwitch();
  if (id) void save(id).catch(() => undefined);
}

export function useMarketPhase(): MarketPhase {
  return useSyncExternalStore(subscribeMarket, getMarketPhase, getMarketPhase);
}

/** The market config for the screen being drawn; re-renders when the market changes. `paymentsEnabled` here means this app sells. */
export function useMarket(): MarketConfig {
  return appMarket(useSyncExternalStore(subscribeMarket, getCurrentMarketId, getCurrentMarketId), appPlatform());
}
