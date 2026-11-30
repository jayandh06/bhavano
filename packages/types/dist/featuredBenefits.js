"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FEATURED_BENEFITS = exports.FEATURED_LEAD_CONTACT_BENEFIT = void 0;
exports.featuredBenefits = featuredBenefits;
const market_1 = require("./market");
const photoLimits_1 = require("./photoLimits");
const videoLimits_1 = require("./videoLimits");
const PHONE_ALERTS_BENEFIT = "Instant alerts by email and WhatsApp when someone messages you";
/** Without WhatsApp and SMS, what Featured adds is the email about interest: new messages are emailed for every ad, and someone with
 * the app gets a notification instead. */
const EMAIL_ALERTS_BENEFIT = "An email when someone shows interest in your ad, if you don't use the app";
/** What a Featured ad actually gets, in the words shown on the post-ad offer screen (web and mobile
 * share this list so they can never disagree). Every line is true today: the card styling and photo
 * cycling are driven by `isBoosted`, ordering by `boostRank`, the home rail by the Featured rail, Instant
 * Alerts are included in every boost, and the media limits come from the same constants the BFF enforces.
 * Never promise a fixed position: only 8 guaranteed slots exist across the first two pages. See
 * docs/plans/featured-ad-benefits-and-media-limits.md. */
/** True only while an admin has Admin -> Settings -> Seeker contact switched on, so the list never promises a number nobody can see. */
exports.FEATURED_LEAD_CONTACT_BENEFIT = "See the phone number of people interested in your ad and call them directly";
/** The benefits to show right now in a market: with seeker contact on, the number benefit leads the list. */
function featuredBenefits(leadContactOn, marketId = "in") {
    const benefits = market_1.MARKETS[marketId].phoneAlerts
        ? exports.FEATURED_BENEFITS
        : exports.FEATURED_BENEFITS.map((benefit) => (benefit === PHONE_ALERTS_BENEFIT ? EMAIL_ALERTS_BENEFIT : benefit));
    return leadContactOn ? [exports.FEATURED_LEAD_CONTACT_BENEFIT, ...benefits] : benefits;
}
exports.FEATURED_BENEFITS = [
    "A gold Featured badge and card styling",
    "Priority placement above regular ads (the exact spot is not guaranteed)",
    "May appear in the Featured section on the home page",
    "Your card cycles through your photos as people browse",
    PHONE_ALERTS_BENEFIT,
    `Up to ${photoLimits_1.PHOTO_LIMITS.elevated.maxPhotos} photos and ${videoLimits_1.VIDEO_LIMITS.elevated.maxVideos} videos (up to ${videoLimits_1.VIDEO_LIMITS.elevated.maxDurationSec / 60} minutes each)`,
];
