"use server";

import { revalidatePath } from "next/cache";
import QRCode from "qrcode";
import type { ListingOwnerDto, SendWelcomeResponseDto, UserRole, WelcomeChannel } from "@bhavano/types";
import { requireAdmin } from "@/lib/requireAdmin";
import { deleteUser, endImpersonation, grantAgentPro, mergeUsers, searchUsers, sendWelcome, setReraVerified, setUserRole, startImpersonation } from "@/lib/bff";
import { adminMarket } from "@/lib/market";
import { publicSiteUrl } from "@/lib/pageTrail";
import { appViewAsUrl } from "@/lib/viewAsLink";

export type ActionResult = { success: true } | { success: false; error: string };

/** Permanent removal — the caller should navigate away from /users/[id], which will 404 after.
 * Revalidates the list so the row's PII is gone there too. */
export async function deleteUserAction(userId: string): Promise<ActionResult> {
  const { accessToken } = await requireAdmin();
  try {
    await deleteUser(accessToken, userId);
    revalidatePath("/users");
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to delete user" };
  }
}

/** Combines two accounts the admin has judged to belong to the same person — see BFF
 * AccountMergeService.mergeAsAdmin. Revalidates the list so both rows (the survivor's filled-in
 * data, the retired one now showing as merged) reflect the result immediately. */
export async function mergeUsersAction(winnerId: string, loserId: string, reason?: string): Promise<ActionResult> {
  const { accessToken } = await requireAdmin();
  try {
    await mergeUsers(accessToken, { winnerId, loserId, reason });
    revalidatePath("/users");
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to merge these accounts" };
  }
}

/** Founding-broker offer: free Agent Pro, stacked on any time the agent already has. */
export async function grantFoundingBrokerProAction(userId: string, months: number): Promise<ActionResult> {
  const { accessToken } = await requireAdmin();
  try {
    await grantAgentPro(accessToken, userId, { months, reason: "founding_broker" });
    revalidatePath(`/users/${userId}`);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to grant Agent Pro" };
  }
}

export async function setReraVerifiedAction(userId: string, verified: boolean): Promise<ActionResult> {
  const { accessToken } = await requireAdmin();
  try {
    await setReraVerified(accessToken, userId, verified);
    revalidatePath(`/users/${userId}`);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to update RERA status" };
  }
}

/** Make admin / Revoke admin on the user page. The BFF refuses your own account and revoking
 * someone the ADMIN_EMAILS / ADMIN_PHONES allowlist would promote again; its message is shown. */
export async function setUserRoleAction(userId: string, role: UserRole): Promise<ActionResult> {
  const { accessToken } = await requireAdmin();
  try {
    await setUserRole(accessToken, userId, role);
    revalidatePath(`/users/${userId}`);
    revalidatePath("/users");
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to change admin access" };
  }
}

/** Backs UserPicker's live search. A read, not a mutation — swallows errors into an empty
 * result set rather than surfacing them, since a failed search just means "no matches yet"
 * from the picker's point of view. */
export async function searchUsersAction(q: string): Promise<ListingOwnerDto[]> {
  const { accessToken } = await requireAdmin();
  try {
    return await searchUsers(accessToken, q, 10);
  } catch {
    return [];
  }
}

/** Backs the Users page's bulk "Send welcome email"/"Send welcome WhatsApp" action — a
 * deliberate, unconditional resend the admin triggered for one or many selected rows at once. */
export async function sendWelcomeAction(
  userIds: string[],
  channel: WelcomeChannel,
): Promise<SendWelcomeResponseDto | { success: false; error: string }> {
  const { accessToken } = await requireAdmin();
  try {
    const result = await sendWelcome(accessToken, { userIds, channel });
    revalidatePath("/users");
    return result;
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to send welcome" };
  }
}

/** "View as user" on the website: returns the address to open in a new tab. The one-time code
 * rides in the URL fragment, which browsers never send to a server, so it stays out of access
 * logs and Referer headers; it is useless after one use or two minutes anyway. See
 * docs/plans/admin-view-as-user.md. */
export async function startViewAsUserAction(
  userId: string,
  reason: string,
): Promise<{ success: true; url: string } | { success: false; error: string }> {
  const { accessToken } = await requireAdmin();
  try {
    const { code } = await startImpersonation(accessToken, userId, { reason, platform: "web" });
    revalidatePath(`/users/${userId}`);
    return { success: true, url: `${publicSiteUrl("/impersonate", adminMarket().id)}#code=${encodeURIComponent(code)}` };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Could not start viewing as this user" };
  }
}

/** "View as user" in the mobile app: the link, its QR code as an image, and when the one-time code runs out. */
export async function startViewAsUserInAppAction(
  userId: string,
  reason: string,
): Promise<{ success: true; url: string; qr: string; expiresAt: string } | { success: false; error: string }> {
  const { accessToken } = await requireAdmin();
  try {
    const { code, codeExpiresAt } = await startImpersonation(accessToken, userId, { reason, platform: "app" });
    const url = appViewAsUrl(code, adminMarket().id);
    const qr = await QRCode.toDataURL(url, { width: 440, margin: 2, errorCorrectionLevel: "M" });
    revalidatePath(`/users/${userId}`);
    return { success: true, url, qr, expiresAt: codeExpiresAt };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Could not start viewing as this user" };
  }
}

export async function endViewAsUserAction(userId: string, sessionId: string): Promise<ActionResult> {
  const { accessToken } = await requireAdmin();
  try {
    await endImpersonation(accessToken, sessionId);
    revalidatePath(`/users/${userId}`);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Could not end the session" };
  }
}
