import type { MarketId } from "@bhavano/types/market";
import { buildBrowsePath } from "./listingPath";
import { postHref } from "./postHref";

export type HomeIntentKey = "buy" | "rent" | "post";

export interface HomeIntent {
  key: HomeIntentKey;
  label: string;
  href: string;
}

/**
 * The homepage's "What would you like to do?" choices (docs/plans/homepage-intent-row.md).
 *
 * Buy and Rent go to the plain, indexable `/buy` and `/rent-lease`: no tracking param on them, or
 * every tap would mint a second address for a page that ranks. The US lists mostly rentals and its
 * H1 says "Rent, buy", so Rent comes first there.
 */
export function homeIntents(marketId: MarketId): HomeIntent[] {
  const buy: HomeIntent = { key: "buy", label: "Buy", href: buildBrowsePath({ transactionGroup: "buy" }) };
  const rent: HomeIntent = { key: "rent", label: "Rent", href: buildBrowsePath({ transactionGroup: "rent-lease" }) };
  const post: HomeIntent = { key: "post", label: "Post my property", href: postHref(undefined, "home_intent") };
  return marketId === "us" ? [rent, buy, post] : [buy, rent, post];
}
