"use strict";
/** Admin-editable rules for ads waiting for a platform fee: how often the seller is nudged, and whether the ad goes live on its
 * own after a wait (docs/plans/auto-release-unpaid-ads.md). Shared so the admin form and the server apply the same limits. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.AUTO_RELEASE_MAX_HOURS = exports.AUTO_RELEASE_MIN_HOURS = exports.NUDGE_MIN_GAP_HOURS = exports.NUDGE_MAX_HOURS = exports.DEFAULT_UNPAID_AD_RELEASE_SETTINGS = void 0;
exports.unpaidAdReleaseProblem = unpaidAdReleaseProblem;
exports.autoReleaseTime = autoReleaseTime;
/** The first row, and what an ad saw before these settings existed: three nudges at 3, 24 and 72 hours, no automatic release. */
exports.DEFAULT_UNPAID_AD_RELEASE_SETTINGS = {
    nudgesEnabled: true,
    nudge1AfterHours: 3,
    nudge2AfterHours: 24,
    nudge3AfterHours: 72,
    autoReleaseEnabled: false,
    autoReleaseAfterHours: 72,
    autoReleaseIncludePreviewOnly: false,
    autoReleaseFrom: null,
};
/** Nudges are only sent for an ad this old or younger (the job stops after a week), so a later time would never fire. */
exports.NUDGE_MAX_HOURS = 7 * 24;
exports.NUDGE_MIN_GAP_HOURS = 6;
/** Automatic release: at least a day (so a seller always has time to pay), at most 30 days. */
exports.AUTO_RELEASE_MIN_HOURS = 24;
exports.AUTO_RELEASE_MAX_HOURS = 30 * 24;
/** Why these settings cannot be saved, or null when they can. */
function unpaidAdReleaseProblem(s) {
    const hours = [s.nudge1AfterHours, s.nudge2AfterHours, s.nudge3AfterHours, s.autoReleaseAfterHours];
    if (!hours.every((h) => Number.isInteger(h)))
        return "Hours must be whole numbers.";
    if (s.nudge1AfterHours < 1)
        return "The first nudge must be at least 1 hour after the ad is saved.";
    if (s.nudge2AfterHours - s.nudge1AfterHours < exports.NUDGE_MIN_GAP_HOURS || s.nudge3AfterHours - s.nudge2AfterHours < exports.NUDGE_MIN_GAP_HOURS) {
        return `Nudges must be at least ${exports.NUDGE_MIN_GAP_HOURS} hours apart, each later than the one before.`;
    }
    if (s.nudge3AfterHours > exports.NUDGE_MAX_HOURS)
        return `The last nudge cannot be later than ${exports.NUDGE_MAX_HOURS} hours (7 days).`;
    if (s.autoReleaseAfterHours < exports.AUTO_RELEASE_MIN_HOURS || s.autoReleaseAfterHours > exports.AUTO_RELEASE_MAX_HOURS) {
        return `Automatic release must be between ${exports.AUTO_RELEASE_MIN_HOURS} hours and ${exports.AUTO_RELEASE_MAX_HOURS} hours (30 days) after the ad is saved.`;
    }
    return null;
}
/** When an ad saved at `savedAt` goes live on its own under these settings, or null when it will not. */
function autoReleaseTime(savedAt, previewOnly, s) {
    if (!s.autoReleaseEnabled)
        return null;
    if (previewOnly && !s.autoReleaseIncludePreviewOnly)
        return null;
    if (s.autoReleaseFrom && savedAt.getTime() < new Date(s.autoReleaseFrom).getTime())
        return null;
    return new Date(savedAt.getTime() + s.autoReleaseAfterHours * 60 * 60 * 1000);
}
