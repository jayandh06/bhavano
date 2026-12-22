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

export const DEFAULT_PLATFORM_FEE_SETTINGS: PlatformFeeSettings = {
  propertyListingFee: 0,
  coworkingPgStorageListingFee: 0,
  furnitureInteriorsListingFee: 0,
  allowLivePublishWithPendingPayment: false,
};

// Condo, townhouse and room are the US categories for homes; India does not offer them.
const PROPERTY_CATEGORIES = new Set<ListingCategory>(["house", "apartment", "villa", "condo", "townhouse", "multifamily", "manufactured", "room", "plot", "commercial"]);
const MID_VALUE_CATEGORIES = new Set<ListingCategory>(["coworking", "pg", "storage"]);

export function platformFeeFor(
  category: ListingCategory,
  settings: PlatformFeeSettings = DEFAULT_PLATFORM_FEE_SETTINGS,
): number {
  if (PROPERTY_CATEGORIES.has(category)) return settings.propertyListingFee;
  if (MID_VALUE_CATEGORIES.has(category)) return settings.coworkingPgStorageListingFee;
  return settings.furnitureInteriorsListingFee;
}

export function platformFeeApplies(
  category: ListingCategory,
  settings: PlatformFeeSettings = DEFAULT_PLATFORM_FEE_SETTINGS,
): boolean {
  return platformFeeFor(category, settings) > 0;
}

/** What posting costs across the categories a market offers, to say before a category is chosen: the lowest and highest fee. Null where fees
 * are set but not collected (`allowLivePublishWithPendingPayment`), when neither "free" nor a price would be true. */
export function postingFeeRange(
  categories: readonly ListingCategory[],
  settings: PlatformFeeSettings,
): { min: number; max: number } | null {
  if (categories.length === 0) return null;
  const fees = categories.map((category) => platformFeeFor(category, settings));
  const range = { min: Math.min(...fees), max: Math.max(...fees) };
  return range.max > 0 && settings.allowLivePublishWithPendingPayment ? null : range;
}

/** The price line on the first posting screen and the ad landing card, or null to say nothing. */
export function postingFeeLabel(range: { min: number; max: number } | null, currencySymbol: string): string | null {
  if (!range) return null;
  if (range.max === 0) return "Free to post";
  if (range.min === range.max) return `${currencySymbol}${range.max} to post`;
  if (range.min === 0) return `Free or up to ${currencySymbol}${range.max} to post, depending on the category`;
  return `${currencySymbol}${range.min} to ${currencySymbol}${range.max} to post, depending on the category`;
}
