"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_PLATFORM_FEE_SETTINGS = void 0;
exports.platformFeeFor = platformFeeFor;
exports.platformFeeApplies = platformFeeApplies;
exports.postingFeeRange = postingFeeRange;
exports.postingFeeLabel = postingFeeLabel;
exports.DEFAULT_PLATFORM_FEE_SETTINGS = {
    propertyListingFee: 0,
    coworkingPgStorageListingFee: 0,
    furnitureInteriorsListingFee: 0,
    allowLivePublishWithPendingPayment: false,
};
// Condo, townhouse and room are the US categories for homes; India does not offer them.
const PROPERTY_CATEGORIES = new Set(["house", "apartment", "villa", "condo", "townhouse", "multifamily", "manufactured", "room", "plot", "commercial"]);
const MID_VALUE_CATEGORIES = new Set(["coworking", "pg", "storage"]);
function platformFeeFor(category, settings = exports.DEFAULT_PLATFORM_FEE_SETTINGS) {
    if (PROPERTY_CATEGORIES.has(category))
        return settings.propertyListingFee;
    if (MID_VALUE_CATEGORIES.has(category))
        return settings.coworkingPgStorageListingFee;
    return settings.furnitureInteriorsListingFee;
}
function platformFeeApplies(category, settings = exports.DEFAULT_PLATFORM_FEE_SETTINGS) {
    return platformFeeFor(category, settings) > 0;
}
/** What posting costs across the categories a market offers, to say before a category is chosen: the lowest and highest fee. Null where fees
 * are set but not collected (`allowLivePublishWithPendingPayment`), when neither "free" nor a price would be true. */
function postingFeeRange(categories, settings) {
    if (categories.length === 0)
        return null;
    const fees = categories.map((category) => platformFeeFor(category, settings));
    const range = { min: Math.min(...fees), max: Math.max(...fees) };
    return range.max > 0 && settings.allowLivePublishWithPendingPayment ? null : range;
}
/** The price line on the first posting screen and the ad landing card, or null to say nothing. */
function postingFeeLabel(range, currencySymbol) {
    if (!range)
        return null;
    if (range.max === 0)
        return "Free to post";
    if (range.min === range.max)
        return `${currencySymbol}${range.max} to post`;
    if (range.min === 0)
        return `Free or up to ${currencySymbol}${range.max} to post, depending on the category`;
    return `${currencySymbol}${range.min} to ${currencySymbol}${range.max} to post, depending on the category`;
}
