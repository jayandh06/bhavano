"use strict";
/** The admin "Channels" page: what each way of finding Bhavano brings. See docs/plans/admin-channels-analytics.md.
 * Money is in whole units of the market's currency. Days are `YYYY-MM-DD` in the market's time zone. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CHANNEL_MEASURES = exports.CHANNELS = void 0;
/** In the order shown everywhere. */
exports.CHANNELS = ["google_ads", "meta_ads", "app", "search", "social", "ai", "direct", "other"];
exports.CHANNEL_MEASURES = ["visits", "signups", "listings", "payments", "sales"];
