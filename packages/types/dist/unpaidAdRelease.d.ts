/** Admin-editable rules for ads waiting for a platform fee: how often the seller is nudged, and whether the ad goes live on its
 * own after a wait (docs/plans/auto-release-unpaid-ads.md). Shared so the admin form and the server apply the same limits. */
export interface UnpaidAdReleaseSettings {
    /** Send the payment nudges at all. Off: nothing goes out, whatever the hours below say. */
    nudgesEnabled: boolean;
    /** Hours after the ad was saved when the first, second and third nudge go. Strictly rising, at least NUDGE_MIN_GAP_HOURS apart. */
    nudge1AfterHours: number;
    nudge2AfterHours: number;
    nudge3AfterHours: number;
    /** Put an ad that is still unpaid live without payment after `autoReleaseAfterHours`. Off by default. */
    autoReleaseEnabled: boolean;
    autoReleaseAfterHours: number;
    /** Also release ads the seller only saved at the Preview step and never asked to post. Off by default: the seller never
     * pressed Post on those. */
    autoReleaseIncludePreviewOnly: boolean;
    /** When automatic release was last switched on. Only ads saved after this are released, so turning it on never puts the
     * existing backlog live in one go. Null while it has never been on. Set by the server, ignored in a save. */
    autoReleaseFrom: string | null;
}
/** What the admin form sends: everything except the field the server sets. */
export type UnpaidAdReleaseInput = Omit<UnpaidAdReleaseSettings, "autoReleaseFrom">;
/** The first row, and what an ad saw before these settings existed: three nudges at 3, 24 and 72 hours, no automatic release. */
export declare const DEFAULT_UNPAID_AD_RELEASE_SETTINGS: UnpaidAdReleaseSettings;
/** Nudges are only sent for an ad this old or younger (the job stops after a week), so a later time would never fire. */
export declare const NUDGE_MAX_HOURS: number;
export declare const NUDGE_MIN_GAP_HOURS = 6;
/** Automatic release: at least a day (so a seller always has time to pay), at most 30 days. */
export declare const AUTO_RELEASE_MIN_HOURS = 24;
export declare const AUTO_RELEASE_MAX_HOURS: number;
/** Why these settings cannot be saved, or null when they can. */
export declare function unpaidAdReleaseProblem(s: UnpaidAdReleaseInput): string | null;
/** When an ad saved at `savedAt` goes live on its own under these settings, or null when it will not. */
export declare function autoReleaseTime(savedAt: Date, previewOnly: boolean, s: Pick<UnpaidAdReleaseSettings, "autoReleaseEnabled" | "autoReleaseAfterHours" | "autoReleaseIncludePreviewOnly" | "autoReleaseFrom">): Date | null;
