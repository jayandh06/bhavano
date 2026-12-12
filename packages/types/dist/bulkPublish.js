"use strict";
/** Publishing several unpaid ads at once from admin Listings (docs/plans/admin-listings-bulk-publish.md). Shared so the
 * confirmation the admin reads and what the server then does follow the same rules. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECENT_CHECKOUT_MINUTES = exports.BULK_PUBLISH_FACEBOOK_LIMIT = exports.MAX_BULK_PUBLISH = void 0;
exports.summarizeBulkPublish = summarizeBulkPublish;
/** Most ads one request may publish. */
exports.MAX_BULK_PUBLISH = 50;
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
