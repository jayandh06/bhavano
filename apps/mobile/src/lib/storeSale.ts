import { appMarket, type MarketConfig } from "@bhavano/types/market";
import type { PlayAlternativeBilling } from "../../modules/play-alternative-billing";
import { getCurrentMarketId } from "./marketState";
import { appPlatform } from "./platform";

/** Reads as a cancellation to the payment screens (`isRazorpayUserCancel`), which then show nothing. */
export const SALE_CANCELLED = "Purchase cancelled";
export const SALE_UNAVAILABLE = "Google Play can't handle this purchase on this phone right now. Please try again.";

type StoreMarket = Pick<MarketConfig, "androidPaymentsEnabled" | "androidReportsToGoogle">;

/** Whether this app may send someone to the website to buy something. Never on iOS, and not where Android sales go through
 * Google's alternative billing: linking out is a separate Google programme the app is not in. */
export function mayPointToWebsiteToBuy(market: StoreMarket, platform: string): boolean {
  if (platform === "ios") return false;
  return !(platform === "android" && market.androidReportsToGoogle);
}

/**
 * The headers a payment order from this app needs. Where Android sales are reported to Google, that is the token from Google's
 * billing steps, taken now, just before the order; elsewhere nothing. Any failure stops the purchase.
 */
export async function storeSaleHeaders(
  market: StoreMarket,
  platform: string,
  billing: () => PlayAlternativeBilling | null,
): Promise<Record<string, string>> {
  // Where Android sells nothing the screens offer nothing, and the server refuses an order anyway.
  if (platform !== "android" || !market.androidPaymentsEnabled || !market.androidReportsToGoogle) return {};
  const play = billing();
  if (!play) throw new Error(SALE_UNAVAILABLE);
  try {
    return { "X-Google-Billing-Token": await play.prepare() };
  } catch (error) {
    const cancelled = (error as { code?: string } | null)?.code === "ERR_BILLING_CANCELED";
    throw new Error(cancelled ? SALE_CANCELLED : SALE_UNAVAILABLE);
  }
}

/** `storeSaleHeaders` for the market and phone the app is on. */
export function currentSaleHeaders(): Promise<Record<string, string>> {
  return storeSaleHeaders(appMarket(getCurrentMarketId(), appPlatform()), appPlatform(), () =>
    // Loaded only when needed: the module exists in Android builds alone.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require("../../modules/play-alternative-billing") as { default: PlayAlternativeBilling | null }).default,
  );
}
