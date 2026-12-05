"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PURCHASE_SOURCE_LABELS = exports.PURCHASE_SOURCE_PARAM = exports.PURCHASE_SOURCES = void 0;
exports.parsePurchaseSource = parsePurchaseSource;
/**
 * Where a checkout was started from, for the places whose sales we want to count — stored on
 * `Payment.source` and shown on the admin Payments page. Carried in the link as `?src=` and passed
 * to the order call; anything not listed here is dropped rather than stored, so a hand-edited link
 * can't invent new values.
 *
 * - `admin_boost_message`: the Boost button (or, in older app versions, the plain link) in the
 *   in-app "Bhavano Admin" Boost message — see docs/plans/admin-in-app-boost-message.md.
 * - `my_listings`: the Boost button on a listing in My listings (web or app), i.e. the seller came back on their own
 * rather than through the post flow or the admin message.
 * - `post_success`: the Boost offer on the post-ad success screen (web), i.e. bought straight after posting.
 * - `listing_detail`: the Featured upsell card on a listing's own page (web). Before this value existed it was recorded as `my_listings`.
 * - `featured_expiry_message`: the Renew button in the in-app "your Featured ad is ending" or "has ended" message (docs/plans/featured-expiry-reminder.md).
 * - `featured_expiry_email`: the button in the email copy of those two messages.
 */
exports.PURCHASE_SOURCES = ["admin_boost_message", "my_listings", "featured_expiry_message", "featured_expiry_email", "post_success", "listing_detail"];
exports.PURCHASE_SOURCE_PARAM = "src";
function parsePurchaseSource(value) {
    return exports.PURCHASE_SOURCES.find((source) => source === value);
}
exports.PURCHASE_SOURCE_LABELS = {
    admin_boost_message: "Admin boost message",
    my_listings: "My listings",
    featured_expiry_message: "Featured expiry reminder",
    featured_expiry_email: "Featured reminder email",
    post_success: "Post-ad success screen",
    listing_detail: "Listing page upsell",
};
