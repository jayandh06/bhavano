"use server";

import type { City, LinkIdentifierResult, ProfileNudgeDto, UpdateProfileInput, UserProfileDto } from "@bhavano/types";
import type { OwnerAlertChannel, OwnerAlertPreferenceDto } from "@bhavano/types/ownerAlerts";
import { withPrimaryChannel } from "@bhavano/types/ownerAlerts";
import type { ContactSharePreferenceDto } from "@bhavano/types/seekerContact";
import { auth } from "@/auth";
import {
  BffAuthError,
  confirmAccountMerge,
  deleteAccount,
  fetchAlertPreferences,
  fetchContactShare,
  fetchProfile,
  fetchProfileNudge,
  fetchSellerAttention,
  fetchSuggestedCity,
  requestEmailCode,
  saveAlertOffChannels,
  saveAlertPreferences,
  saveContactShare,
  snoozeProfileNudge,
  updateProfile,
  verifyEmail,
} from "@/lib/bff";
import { isAccessTokenValid } from "@/lib/session";

export type ProfileActionResult = { requiresLogin: true } | { requiresLogin: false; profile: UserProfileDto };

export async function fetchProfileAction(): Promise<ProfileActionResult> {
  const session = await auth();
  if (!session?.accessToken) return { requiresLogin: true };
  try {
    return { requiresLogin: false, profile: await fetchProfile(session.accessToken) };
  } catch (error) {
    if (error instanceof BffAuthError) return { requiresLogin: true };
    throw error;
  }
}

/** Email + phone for the `post_ad_success` conversion's Enhanced Conversions user-provided data
 * — the wizard doesn't otherwise have them in scope. Returns an empty object when logged out or
 * on any failure; the conversion still fires, just without in-page user data. */
export async function getUserContactAction(): Promise<{ email?: string; phone?: string }> {
  const session = await auth();
  if (!session?.accessToken) return {};
  try {
    const profile = await fetchProfile(session.accessToken);
    return { email: profile.email ?? undefined, phone: profile.phone ?? undefined };
  } catch {
    return {};
  }
}

/** Whether to show the deferred profile-completion dialog — see
 * docs/plans/profile-completion-dialog.md. Returns `show: false` on logout or any failure so the
 * dialog simply doesn't appear. The caller additionally gates on a return login. */
export async function fetchProfileNudgeAction(): Promise<ProfileNudgeDto> {
  const session = await auth();
  if (!session?.accessToken) return { show: false, missing: [] };
  try {
    return await fetchProfileNudge(session.accessToken);
  } catch {
    return { show: false, missing: [] };
  }
}

/** "Not now" / dismissed — pushes the dialog a week out and counts it toward the lifetime cap. */
export async function snoozeProfileNudgeAction(): Promise<void> {
  const session = await auth();
  if (!session?.accessToken) return;
  try {
    await snoozeProfileNudge(session.accessToken);
  } catch {
    // Best-effort — a failed snooze just means the dialog may reappear next session.
  }
}

/** The advertiser's alert channels, for the one-time question after posting and the Profile card. Null when logged out or the call fails. */
export async function getAlertPreferencesAction(): Promise<OwnerAlertPreferenceDto | null> {
  const session = await auth();
  if (!session?.accessToken) return null;
  try {
    return await fetchAlertPreferences(session.accessToken);
  } catch {
    return null;
  }
}

export async function getContactSharePreferenceAction(): Promise<ContactSharePreferenceDto | null> {
  const session = await auth();
  if (!session?.accessToken) return null;
  try {
    return await fetchContactShare(session.accessToken);
  } catch {
    return null;
  }
}

export async function saveContactShareAction(
  sharing: boolean,
): Promise<{ success: boolean; error?: string; preference?: ContactSharePreferenceDto }> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "Not logged in" };
  try {
    return { success: true, preference: await saveContactShare(session.accessToken, sharing) };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to save" };
  }
}

/** Makes `primary` the first channel to try and keeps the rest in their existing order. */
export async function saveAlertPrimaryChannelAction(
  primary: OwnerAlertChannel,
): Promise<{ success: boolean; error?: string; preference?: OwnerAlertPreferenceDto }> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "Not logged in" };
  try {
    const current = await fetchAlertPreferences(session.accessToken);
    const preference = await saveAlertPreferences(session.accessToken, withPrimaryChannel(current.channels, primary));
    return { success: true, preference };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to save" };
  }
}

/** Replaces the set of channels the owner switched off (WhatsApp, SMS, email). */
export async function saveAlertOffChannelsAction(
  offChannels: OwnerAlertChannel[],
): Promise<{ success: boolean; error?: string; preference?: OwnerAlertPreferenceDto }> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "Not logged in" };
  try {
    return { success: true, preference: await saveAlertOffChannels(session.accessToken, offChannels) };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to save" };
  }
}

export async function updateProfileAction(
  input: UpdateProfileInput,
): Promise<{ success: boolean; error?: string; profile?: UserProfileDto }> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "Not logged in" };

  try {
    const profile = await updateProfile(session.accessToken, input);
    return { success: true, profile };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to update profile" };
  }
}

/** Sends a 6-digit code to `email`. Verifying an address is what makes it count as identity —
 * an address merely typed into the form is stored but never treated as proof, so Google
 * sign-in will not adopt this account until it is verified. See
 * docs/plans/account-linking-phone-and-email.md. */
export async function requestEmailCodeAction(email: string): Promise<{ success: boolean; error?: string }> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "Not logged in" };

  try {
    await requestEmailCode(session.accessToken, email);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Couldn't send the code" };
  }
}

export async function verifyEmailAction(
  email: string,
  code: string,
): Promise<{ success: true; result: LinkIdentifierResult } | { success: false; error: string }> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "Not logged in" };

  try {
    return { success: true, result: await verifyEmail(session.accessToken, email, code) };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Couldn't verify the code" };
  }
}

/** Executes a merge the user approved after seeing what the other account holds. */
export async function confirmAccountMergeAction(
  identifier: { phone?: string; email?: string; code: string },
): Promise<{ success: boolean; error?: string }> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "Not logged in" };

  try {
    await confirmAccountMerge(session.accessToken, identifier);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Couldn't merge the accounts" };
  }
}

/** Deletes the account, then the caller is expected to sign out — the session's user no longer
 * has a usable account behind it. */
export async function deleteAccountAction(
  identifier: { phone?: string; email?: string; code: string },
): Promise<{ success: boolean; error?: string }> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "Not logged in" };

  try {
    await deleteAccount(session.accessToken, identifier);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Couldn't delete the account" };
  }
}

/** The city to pre-select in the profile city step (a guess from the person's visit IPs). Null when
 * there is none; nothing is saved by asking. */
export async function fetchSuggestedCityAction(): Promise<City | null> {
  const session = await auth();
  if (!isAccessTokenValid(session?.accessToken)) return null;
  try {
    return (await fetchSuggestedCity(session.accessToken)).city;
  } catch {
    return null;
  }
}

/** After a generic login (no `redirectTo` / `onSuccess`), send sellers with unpaid publish checkout to My listings. */
export async function resolvePostLoginRedirectAction(): Promise<string | null> {
  const session = await auth();
  if (!isAccessTokenValid(session?.accessToken)) return null;
  try {
    const attention = await fetchSellerAttention(session.accessToken);
    if (attention.pendingCheckoutCount === 0) return null;
    if (attention.pendingCheckoutListingId) {
      return `/my-listings?openPublishCheckout=${encodeURIComponent(attention.pendingCheckoutListingId)}`;
    }
    return "/my-listings";
  } catch (error) {
    if (error instanceof BffAuthError) return null;
    throw error;
  }
}
