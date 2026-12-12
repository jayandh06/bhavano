import { rolloutBucket } from "@bhavano/types/loginNudge";

/** Which version of the post-ad Details form a visitor sees. `v1` is the long-standing form; `v2` is the redesign in
 * docs/plans/post-ad-simpler-form.md, rolled out gradually so the admin funnel can compare the two (the variant is written
 * into every funnel event as `form=`). `guided` is the question-by-question flow (docs/plans/post-ad-guided-conversation.md). A step-by-step `v3` existed briefly and was removed on 2026-11-15; an old `?form=v3` link
 * is ignored and gets the normal form. */
export type PostFormVariant = "v1" | "v2" | "guided";

/** What the funnel records as `form=` for a session. Admins see v2 by default, but their sessions are labelled `admin` so staff testing
 * never counts towards the v1 / v2 comparison. */
export type PostFormTrackLabel = PostFormVariant | "admin";

export function parsePostFormVariant(value: unknown): PostFormVariant | null {
  return value === "v1" || value === "v2" || value === "guided" ? value : null;
}

/** The rollout share from the admin setting: a whole number from 0 to 100, and 0 (nobody) for anything else, so a bad value can never
 * switch the new form on for everyone. */
export function normalizeRolloutPercent(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/** Admins get the newest form, `v2`, by default (so the team uses the latest design), and can pick any version with `override` (the `?form=`
 * query param; the post page has a switch for it). For everyone else `override` wins too, for testing; otherwise the visitor's stable bucket
 * decides, so the same browser keeps the same form across visits. Without a viewer key there is no bucket, so only 100% includes them.
 *
 * The guided share is cut from the top of the 0-99 range and v2's from the bottom, so raising one does not reshuffle the other until they
 * meet; where they do, guided wins. Both are percentages of everyone: v2 50 and guided 50 leaves nobody on v1. */
export function resolvePostFormVariant(input: {
  isAdmin?: boolean;
  override: PostFormVariant | null;
  percent: number;
  guidedPercent?: number;
  viewerKey: string;
}): PostFormVariant {
  if (input.override) return input.override;
  if (input.isAdmin) return "v2";
  const guidedPercent = input.guidedPercent ?? 0;
  if (guidedPercent >= 100) return "guided";
  const bucket = input.viewerKey ? rolloutBucket(input.viewerKey) : null;
  if (guidedPercent > 0 && bucket !== null && bucket >= 100 - guidedPercent) return "guided";
  if (input.percent >= 100) return "v2";
  return bucket !== null && bucket < input.percent ? "v2" : "v1";
}

/** The `form=` value to record for a session: `admin` for admins, otherwise the version they were shown. */
export function postFormTrackLabel(variant: PostFormVariant, isAdmin: boolean): PostFormTrackLabel {
  return isAdmin ? "admin" : variant;
}

const POST_FORM_KEY = "bhavano.postFormKey";

/** A random id kept in this browser, used only to bucket the visitor. Empty when storage is unavailable (private mode),
 * which resolves to `v1`: better to show the known form than to flip between versions on every visit. */
export function getPostFormViewerKey(): string {
  try {
    const existing = localStorage.getItem(POST_FORM_KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(POST_FORM_KEY, created);
    return created;
  } catch {
    return "";
  }
}
