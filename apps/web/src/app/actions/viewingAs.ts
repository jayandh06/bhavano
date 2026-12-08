"use server";

import { cookies } from "next/headers";
import { auth, signIn, signOut } from "@/auth";
import { endImpersonation } from "@/lib/bff";
import { BASE_PATH, underBasePath } from "@/lib/basePath";
import { formatViewingAs, VIEWING_AS_COOKIE } from "@/lib/viewingAs";

/**
 * "View as user": the server side of the /impersonate handoff and of the banner's End button.
 * See docs/plans/admin-view-as-user.md.
 */
export async function startViewingAsAction(code: string): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await signIn("impersonation", { code, redirect: false });
  } catch {
    return { success: false, error: "This link has expired or was already used. Start again from the admin site." };
  }
  const session = await auth();
  const impersonation = session?.impersonation;
  if (!impersonation) return { success: false, error: "Could not start viewing as this user." };
  (await cookies()).set(VIEWING_AS_COOKIE, formatViewingAs({ expiresAt: impersonation.expiresAt, name: session.user?.name ?? "this user" }), {
    path: BASE_PATH || "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: false,
    expires: new Date(impersonation.expiresAt),
  });
  return { success: true };
}

/** Ends the viewing session on the server (so the token stops working at once), clears the marker
 * cookie, and signs out. Safe to call when the session has already expired. */
export async function endViewingAsAction(): Promise<void> {
  const session = await auth();
  if (session?.impersonation && session.accessToken) await endImpersonation(session.accessToken).catch(() => {});
  (await cookies()).delete({ name: VIEWING_AS_COOKIE, path: BASE_PATH || "/" });
  // Only sign out a viewing session: if the marker outlived it, whoever is signed in now is someone else.
  if (session?.impersonation || !session) await signOut({ redirectTo: underBasePath("/") });
}
