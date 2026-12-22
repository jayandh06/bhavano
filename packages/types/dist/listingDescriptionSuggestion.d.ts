import type { ListingCategory, TransactionType } from "./index";
import type { MarketId } from "./market";
/** Shortest "what would a visitor love" answer worth building a description around. */
export declare const DESCRIPTION_NOTE_MIN_LENGTH = 10;
/**
 * A description written from the seller's own words plus the facts they already gave, for the guided posting flow
 * (docs/plans/post-ad-guided-conversation.md, decision 3). It needs no sign-in, unlike the AI writer.
 *
 * Their words always lead, and without them there is nothing to show (null): text made only from a template would read the
 * same on every ad, and these descriptions are on indexed listing pages.
 */
export declare function suggestListingDescription(input: {
    note: string;
    category: ListingCategory | null;
    transactionType: TransactionType | null;
    attributes: Record<string, unknown>;
    area: string;
    city: string;
    marketId: MarketId;
}): string | null;
