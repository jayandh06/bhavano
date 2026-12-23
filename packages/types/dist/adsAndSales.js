"use strict";
/** The admin "Ads and sales" page: Google Ads spend and sales over time. See docs/plans/admin-ads-and-sales-analytics.md.
 * Money is in whole units of the market's currency (rupees, dollars). Days are `YYYY-MM-DD` in the market's time zone. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SALES_BUYERS = exports.SALES_PLATFORMS = exports.SALES_SOURCES = exports.SALES_TYPES = void 0;
/** What was bought, in the order shown. A posting fee and Featured paid together are one payment, so they are a group of their own. */
exports.SALES_TYPES = ["fee_and_featured", "featured", "fee", "plan", "extras"];
/** Where the buyer first came from (their first landing, saved at sign-up). */
exports.SALES_SOURCES = ["google_ads", "meta_ads", "app_store", "other_link", "direct"];
/** Where they paid. Website orders do not record it and neither did old Android versions, so those two share a group. */
exports.SALES_PLATFORMS = ["web_or_unknown", "android", "ios"];
/** Whether it was the person's first payment ever, not just in the period. */
exports.SALES_BUYERS = ["new", "repeat"];
