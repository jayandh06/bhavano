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
export const DEFAULT_UNPAID_AD_RELEASE_SETTINGS: UnpaidAdReleaseSettings = {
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
export const NUDGE_MAX_HOURS = 7 * 24;
export const NUDGE_MIN_GAP_HOURS = 6;
/** Automatic release: at least a day (so a seller always has time to pay), at most 30 days. */
export const AUTO_RELEASE_MIN_HOURS = 24;
export const AUTO_RELEASE_MAX_HOURS = 30 * 24;

/** Why these settings cannot be saved, or null when they can. */
export function unpaidAdReleaseProblem(s: UnpaidAdReleaseInput): string | null {
  const hours = [s.nudge1AfterHours, s.nudge2AfterHours, s.nudge3AfterHours, s.autoReleaseAfterHours];
  if (!hours.every((h) => Number.isInteger(h))) return "Hours must be whole numbers.";
  if (s.nudge1AfterHours < 1) return "The first nudge must be at least 1 hour after the ad is saved.";
  if (s.nudge2AfterHours - s.nudge1AfterHours < NUDGE_MIN_GAP_HOURS || s.nudge3AfterHours - s.nudge2AfterHours < NUDGE_MIN_GAP_HOURS) {
    return `Nudges must be at least ${NUDGE_MIN_GAP_HOURS} hours apart, each later than the one before.`;
  }
  if (s.nudge3AfterHours > NUDGE_MAX_HOURS) return `The last nudge cannot be later than ${NUDGE_MAX_HOURS} hours (7 days).`;
  if (s.autoReleaseAfterHours < AUTO_RELEASE_MIN_HOURS || s.autoReleaseAfterHours > AUTO_RELEASE_MAX_HOURS) {
    return `Automatic release must be between ${AUTO_RELEASE_MIN_HOURS} hours and ${AUTO_RELEASE_MAX_HOURS} hours (30 days) after the ad is saved.`;
  }
  return null;
}

/** When an ad saved at `savedAt` goes live on its own under these settings, or null when it will not. */
export function autoReleaseTime(
  savedAt: Date,
  previewOnly: boolean,
  s: Pick<UnpaidAdReleaseSettings, "autoReleaseEnabled" | "autoReleaseAfterHours" | "autoReleaseIncludePreviewOnly" | "autoReleaseFrom">,
): Date | null {
  if (!s.autoReleaseEnabled) return null;
  if (previewOnly && !s.autoReleaseIncludePreviewOnly) return null;
  if (s.autoReleaseFrom && savedAt.getTime() < new Date(s.autoReleaseFrom).getTime()) return null;
  return new Date(savedAt.getTime() + s.autoReleaseAfterHours * 60 * 60 * 1000);
}
