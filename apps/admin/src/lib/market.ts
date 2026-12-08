import { getMarket, type MarketConfig } from "@bhavano/types/market";

/** The global the root layout's inline script sets in the browser, so client code knows the market before it hydrates. */
export const ADMIN_MARKET_GLOBAL = "__BHAVANO_ADMIN_MARKET__";

declare global {
  interface Window {
    [ADMIN_MARKET_GLOBAL]?: string;
  }
}

/** The market this admin site runs, from MARKET (set in docker-compose.us.yml). Unset means India. The same image serves both, so this is read
 * on the server at request time: pass what a client component needs as a prop. */
export function adminMarket(): MarketConfig {
  return getMarket(process.env.MARKET);
}

/** The admin market wherever this runs: MARKET on the server, and in the browser the value the root layout wrote into the
 * page (`ADMIN_MARKET_GLOBAL`). Shared helpers that both server and client components call, such as `formatDateTime`,
 * use this so a US page renders US time in both places and hydration matches. */
export function currentAdminMarket(): MarketConfig {
  if (typeof window !== "undefined") return getMarket(window[ADMIN_MARKET_GLOBAL]);
  return adminMarket();
}
