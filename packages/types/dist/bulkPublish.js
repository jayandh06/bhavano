"use strict";
/** Bulk actions on admin Listings (docs/plans/admin-listings-bulk-publish.md). Shared so the confirmation the admin reads and
 * what the server then does follow the same rules. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECENT_CHECKOUT_MINUTES = exports.BULK_PUBLISH_FACEBOOK_LIMIT = exports.PAYMENT_REMINDER_GAP_HOURS = exports.PAYMENT_REMINDER_COUNT = exports.MAX_BULK_ADS = void 0;
exports.summarizeBulkPublish = summarizeBulkPublish;
/** Most ads one bulk request may act on. */
exports.MAX_BULK_ADS = 50;
/** An unpaid ad gets at most this many payment reminders, whether the hourly job or staff send them. */
exports.PAYMENT_REMINDER_COUNT = 3;
/** Staff cannot send a payment reminder this soon after the last one. */
exports.PAYMENT_REMINDER_GAP_HOURS = 12;
/** A batch that puts more than this many ads live skips the Facebook Page post for all of them, so the Page does not get a
 * burst of posts. */
exports.BULK_PUBLISH_FACEBOOK_LIMIT = 5;
/** A payment window opened this recently may still be paid, so the confirmation warns about it. */
exports.RECENT_CHECKOUT_MINUTES = 30;
function summarizeBulkPublish(items, includePreviewOnly) {
    const publishing = items.filter((i) => i.kind !== null && (i.kind !== "preview" || includePreviewOnly));
    const count = (kind) => publishing.filter((i) => i.kind === kind).length;
    return {
        publishing,
        payment: count("payment"),
        preview: count("preview"),
        scheduled: count("scheduled"),
        previewSelected: items.filter((i) => i.kind === "preview").length,
        feeWaived: publishing.reduce((sum, i) => sum + i.fee, 0),
        skipped: items.filter((i) => i.kind === null),
        checkoutOpenedRecently: publishing.filter((i) => i.checkoutOpenedRecently),
        skipsFacebook: publishing.length > exports.BULK_PUBLISH_FACEBOOK_LIMIT,
    };
}
