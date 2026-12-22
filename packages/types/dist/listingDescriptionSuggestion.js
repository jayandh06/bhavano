"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DESCRIPTION_NOTE_MIN_LENGTH = void 0;
exports.suggestListingDescription = suggestListingDescription;
const areaUnit_1 = require("./areaUnit");
const categoryFields_1 = require("./categoryFields");
const listingTitleSuggestion_1 = require("./listingTitleSuggestion");
/** Shortest "what would a visitor love" answer worth building a description around. */
exports.DESCRIPTION_NOTE_MIN_LENGTH = 10;
/**
 * A description written from the seller's own words plus the facts they already gave, for the guided posting flow
 * (docs/plans/post-ad-guided-conversation.md, decision 3). It needs no sign-in, unlike the AI writer.
 *
 * Their words always lead, and without them there is nothing to show (null): text made only from a template would read the
 * same on every ad, and these descriptions are on indexed listing pages.
 */
function suggestListingDescription(input) {
    const note = input.note.trim();
    const { category, transactionType, attributes, marketId } = input;
    if (!category || !transactionType || note.length < exports.DESCRIPTION_NOTE_MIN_LENGTH)
        return null;
    const fields = (0, categoryFields_1.categoryFieldsFor)(category, marketId);
    const text = (key) => {
        const field = fields.find((f) => f.key === key);
        const value = attributes[key];
        if (!field || value === undefined || value === "" || (Array.isArray(value) && value.length === 0))
            return "";
        return (0, categoryFields_1.formatFieldValue)(field, value, marketId);
    };
    const area = (key) => {
        const n = Number(attributes[key]);
        if (!text(key) || !(n > 0))
            return "";
        return (0, areaUnit_1.formatArea)(n, attributes[`${key}Unit`] ?? "sqft", marketId);
    };
    const facts = [];
    const size = area("carpetAreaSqft") || area("sqft") || area("plotAreaSqft") || area("sizeSqft");
    if (size)
        facts.push(size);
    const baths = Number(text("bathrooms"));
    if (baths > 0)
        facts.push(`${baths} ${baths === 1 ? "bathroom" : "bathrooms"}`);
    const floor = text("floor");
    if (floor) {
        const total = Number(text("totalFloors"));
        facts.push(`${/floor$/i.test(floor) ? floor : `${floor} floor`}${total > 0 ? ` of ${total}` : ""}`);
    }
    if (text("entranceFacing"))
        facts.push(`${text("entranceFacing")} facing`);
    if (text("unitCount"))
        facts.push(`${text("unitCount")} units`);
    for (const key of ["purpose", "sharingType", "seatType", "roomType", "bathroom", "condition", "serviceType"]) {
        if (text(key))
            facts.push(text(key));
    }
    const headline = (0, listingTitleSuggestion_1.suggestListingTitle)({ category, transactionType, attributes, area: input.area, city: input.city, marketId });
    const sentence = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);
    const opening = sentence(note.charAt(0).toUpperCase() + note.slice(1));
    const closing = [headline ? sentence(headline) : "", facts.length > 0 ? sentence(facts.join(", ")) : ""].filter(Boolean).join(" ");
    return closing ? `${opening}\n\n${closing}` : opening;
}
