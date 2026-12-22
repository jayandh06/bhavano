import type { ListingCategory } from "./index";
/** Admin-editable platform fee per category value-tier (same grouping as boost pricing).
 * 0 = no fee for that tier — not shown, not charged, not mandatory. */
export interface PlatformFeeSettings {
    propertyListingFee: number;
    coworkingPgStorageListingFee: number;
    furnitureInteriorsListingFee: number;
    /**
     * When true, new listings go live immediately even if a platform fee is configured or the
     * advertiser selected Boost/IA at publish — the checkout gate is skipped. Existing
     * `pending_checkout` rows are unchanged (still payable or force-publishable). Default false.
     */
    allowLivePublishWithPendingPayment: boolean;
}
export declare const DEFAULT_PLATFORM_FEE_SETTINGS: PlatformFeeSettings;
export declare function platformFeeFor(category: ListingCategory, settings?: PlatformFeeSettings): number;
export declare function platformFeeApplies(category: ListingCategory, settings?: PlatformFeeSettings): boolean;
/** What posting costs across the categories a market offers, to say before a category is chosen: the lowest and highest fee. Null where fees
 * are set but not collected (`allowLivePublishWithPendingPayment`), when neither "free" nor a price would be true. */
export declare function postingFeeRange(categories: readonly ListingCategory[], settings: PlatformFeeSettings): {
    min: number;
    max: number;
} | null;
/** The price line on the first posting screen and the ad landing card, or null to say nothing. */
export declare function postingFeeLabel(range: {
    min: number;
    max: number;
} | null, currencySymbol: string): string | null;
