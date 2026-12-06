import type { ListingCategory, TransactionType } from "./index";
import type { MarketId } from "./market";
/**
 * A title written from the seller's own answers ("2 BHK Apartment for Rent in Whitefield, Bengaluru"), shown in the
 * title box until the seller types their own. The title was the second most common thing blocking Preview
 * (docs/plans/post-preview-confirmation-ux-plan.md, C1); most sellers wrote exactly this by hand anyway.
 *
 * Null when there is nothing worth suggesting yet (no category, a requirement rather than an ad, or too little to
 * reach the minimum length).
 */
export declare function suggestListingTitle(input: {
    category: ListingCategory | null;
    transactionType: TransactionType | null;
    attributes: Record<string, unknown>;
    area: string;
    city: string;
    marketId: MarketId;
}): string | null;
