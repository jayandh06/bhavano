"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.suggestListingTitle = suggestListingTitle;
const listingLimits_1 = require("./listingLimits");
const bedrooms_1 = require("./bedrooms");
/**
 * A title written from the seller's own answers ("2 BHK Apartment for Rent in Whitefield, Bengaluru"), shown in the
 * title box until the seller types their own. The title was the second most common thing blocking Preview
 * (docs/plans/post-preview-confirmation-ux-plan.md, C1); most sellers wrote exactly this by hand anyway.
 *
 * Null when there is nothing worth suggesting yet (no category, a requirement rather than an ad, or too little to
 * reach the minimum length).
 */
function suggestListingTitle(input) {
    const { category, transactionType, attributes, marketId } = input;
    if (!category || !transactionType || transactionType === "buy" || category === "interiors")
        return null;
    const core = coreFor(category, transactionType, attributes, marketId);
    const area = input.area.trim();
    const city = input.city.trim();
    const withCity = area && city && area.toLowerCase() !== city.toLowerCase() ? `${area}, ${city}` : area || city;
    for (const place of [withCity, area || city, ""]) {
        const title = place ? `${core} in ${place}` : core;
        if (title.length <= listingLimits_1.TITLE_MAX_LENGTH)
            return title.length >= listingLimits_1.TITLE_MIN_LENGTH ? title : null;
    }
    return null;
}
const HOMES = new Set(["house", "apartment", "villa", "condo", "townhouse", "multifamily", "manufactured"]);
const TYPE_NAMES = {
    house: "House",
    apartment: "Apartment",
    villa: "Villa",
    pg: "PG",
    storage: "Storage Space",
    coworking: "Coworking Space",
    furniture: "Furniture",
    interiors: "Interiors",
    plot: "Plot",
    commercial: "Commercial Space",
    condo: "Condo",
    townhouse: "Townhouse",
    multifamily: "Multi-Family Home",
    manufactured: "Manufactured Home",
    room: "Room",
};
const DEALS = { sell: "for Sale", rent: "for Rent", lease: "for Lease" };
function positive(value) {
    const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
}
function coreFor(category, transactionType, attributes, marketId) {
    const deal = DEALS[transactionType] ?? "";
    if (category === "pg") {
        const gender = attributes.gender;
        return gender === "men" ? "PG for Men" : gender === "women" ? "PG for Women" : gender === "coed" ? "Co-ed PG" : "PG Accommodation";
    }
    const type = category === "plot" && marketId === "us" ? "Land" : TYPE_NAMES[category];
    if (HOMES.has(category)) {
        const beds = positive(attributes.bedrooms);
        const bedPart = beds === null ? "" : marketId === "us" ? `${(0, bedrooms_1.bedroomLabel)(beds)} Bed ` : `${(0, bedrooms_1.bedroomLabel)(beds)} BHK `;
        const furnished = attributes.furnished === "furnished" ? "Furnished " : attributes.furnished === "semi" ? "Semi-Furnished " : "";
        return `${furnished}${bedPart}${type} ${deal}`.trim();
    }
    return `${type} ${deal}`.trim();
}
