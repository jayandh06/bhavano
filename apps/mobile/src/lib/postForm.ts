import AsyncStorage from "@react-native-async-storage/async-storage";
import { inGuidedShare, normalizeRolloutPercent } from "@bhavano/types/guidedPost";
import { fetchPostFormSettings } from "./bffClient";
import { marketKey } from "./marketState";
import { getOrCreateViewerKey } from "./viewerKey";

/** Which Details step a seller gets: the guided questions, or the app's own three-part form. docs/plans/mobile-guided-posting.md */
export type AppPostForm = "guided" | "full";

/** The share last heard from this country's server. A draft picked up right after the app was killed opens before the server can answer. */
const storageKey = () => marketKey("bhavano.appGuidedPercent");

/** `?form=guided` or `?form=full` on a link to the Post screen, for testing. */
export function parseAppPostForm(value: unknown): AppPostForm | null {
  return value === "guided" || value === "full" ? value : null;
}

/** The salt keeps this split apart from the sign-in reminder's, which places people by the same install key. */
export function appPostFormFor(percent: unknown, viewerKey: string): AppPostForm {
  return inGuidedShare(normalizeRolloutPercent(percent), viewerKey ? `post-form:${viewerKey}` : "") ? "guided" : "full";
}

/** `form=` on every funnel step. The app's own form is its original one, so it reads as `v1`. A form forced by a link is `admin`, which the
 * funnel leaves out of every comparison. */
export function appPostFormLabel(form: AppPostForm, forced: boolean): string {
  if (forced) return "admin";
  return form === "guided" ? "guided" : "v1";
}

/** The form by the last known share, with no request: the full form on an install that has never heard one. */
export async function rememberedPostForm(): Promise<AppPostForm> {
  try {
    return appPostFormFor(Number((await AsyncStorage.getItem(storageKey())) ?? 0), await getOrCreateViewerKey());
  } catch {
    return "full";
  }
}

/** Asks the server. Throws when it cannot be reached, and the remembered form then stands. */
export async function fetchPostForm(): Promise<AppPostForm> {
  const key = storageKey();
  const percent = normalizeRolloutPercent((await fetchPostFormSettings()).appGuidedPercent);
  await AsyncStorage.setItem(key, String(percent)).catch(() => undefined);
  return appPostFormFor(percent, await getOrCreateViewerKey());
}
