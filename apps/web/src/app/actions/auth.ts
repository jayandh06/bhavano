"use server";

import { signIn, signOut } from "@/auth";
import type { LinkIdentifierResult, UserProfileDto } from "@bhavano/types";
import type { LoginMethodsDto } from "@bhavano/types/loginSettings";
import { fetchLoginMethods, fetchProfile, fetchSeekerContactSettings, getVisitContext, linkPhone, logout, sendOtp, type OtpChannel, type VisitContext } from "@/lib/bff";
import { isAccessTokenValid } from "@/lib/session";
import { underBasePath } from "@/lib/basePath";
import { auth, unstable_update } from "@/auth";

/** `signIn()` posts every field through `URLSearchParams`, which stringifies `undefined` as the
 * literal text "undefined" rather than dropping it — worse than not sending it at all, since a
 * bogus non-empty "sessionId" would look like a real one downstream. Drops anything not already a
 * string before it reaches `signIn()`. */
function definedStrings(visit: VisitContext): Record<string, string> {
  return Object.fromEntries(
    Object.entries(visit).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
}

export async function sendOtpAction(
  phone: string,
  channel?: OtpChannel,
): Promise<{ success: boolean; error?: string; channel?: OtpChannel }> {
  try {
    const sent = await sendOtp(phone, channel);
    return { success: true, channel: sent.channel };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to send OTP" };
  }
}

export async function verifyOtpAction(
  phone: string,
  code: string,
): Promise<{ success: boolean; error?: string; isNewUser?: boolean; profile?: UserProfileDto }> {
  try {
    // Resolved here, not inside authorize() — see getVisitContext's own doc comment for why
    // cookies() isn't reliable called from in there, and threaded through as plain credential
    // strings instead.
    const visit = await getVisitContext().catch(() => ({}) as VisitContext);
    await signIn("phone-otp", { phone, code, ...definedStrings(visit), redirect: false });
    // isNewUser only reflects this login (see the Session type's isNewUser doc comment) — read
    // it now, right after signing in, rather than expecting callers to trust it on future reads.
    const session = await auth();
    // Fetch profile in *this* request — the next client server-action often races the Set-Cookie
    // from signIn and briefly looks logged-out, which used to skip the post-login basics sheet.
    let profile: UserProfileDto | undefined;
    if (isAccessTokenValid(session?.accessToken)) {
      try {
        profile = await fetchProfile(session.accessToken);
      } catch {
        /* caller retries via finishAuthOrPromptBasics */
      }
    }
    return { success: true, isNewUser: session?.isNewUser, profile };
  } catch {
    return { success: false, error: "Incorrect OTP" };
  }
}

/** Whether the login screens should show the "owners of Featured ads may call you" line: the feature is on and everyone is shareable by default (notice mode). */
export async function getSeekerContactNoticeAction(): Promise<boolean> {
  const settings = await fetchSeekerContactSettings();
  return settings.enabled && settings.consentMode === "notice";
}

/** What the login screens may offer right now: Google, and the ways a code can be sent to a phone; see useLoginMethods. */
export async function getLoginMethodsAction(): Promise<LoginMethodsDto> {
  return fetchLoginMethods();
}

/** `redirectTo` is where NextAuth lands the user after the Google round trip. Without it the
 * default is "/", which is why signing in from /post used to dump the user on the listings page
 * with their intent forgotten.
 *
 * Only same-origin paths are honoured. This value reaches the server from the client, so an
 * unchecked pass-through would be an open redirect: "//evil.example" is a protocol-relative URL
 * that browsers treat as absolute. Requiring a single leading slash rejects both that and any
 * scheme-qualified URL. */
export async function signInWithGoogleAction(redirectTo?: string): Promise<void> {
  const safe = redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//") ? redirectTo : undefined;
  await signIn("google", safe ? { redirectTo: underBasePath(safe) } : undefined);
}

/** Google One Tap: `credential` is the Google ID token GIS handed the page. */
export async function signInWithGoogleOneTapAction(
  credential: string,
): Promise<{ success: boolean; isNewUser?: boolean; email?: string }> {
  try {
    const visit = await getVisitContext().catch(() => ({}) as VisitContext);
    await signIn("google-one-tap", { credential, ...definedStrings(visit), redirect: false });
    const session = await auth();
    return { success: true, isNewUser: session?.isNewUser, email: session?.user?.email ?? undefined };
  } catch {
    return { success: false };
  }
}

/** The current session's BFF access token, if any.
 *
 * For the posting wizard, which now renders logged out and only asks for a login at submit: the
 * token arrives as a server-rendered prop, so a wizard that resumes its submission the instant
 * the login dialog closes still holds the `undefined` it mounted with. `router.refresh()` will
 * deliver the real one, but not before the resumed upload needs it. */
export async function getAccessTokenAction(): Promise<string | undefined> {
  const session = await auth();
  return isAccessTokenValid(session?.accessToken) ? session?.accessToken : undefined;
}

/** Whether this browser now holds a valid session.
 *
 * For the Google popup: if the window is closed without having reported back, the login may
 * still have succeeded — the message is the normal path, not a guarantee. Asking the server
 * beats leaving the dialog sitting open over a page the user is, in fact, logged into. */
export async function hasSessionAction(): Promise<boolean> {
  const session = await auth();
  return isAccessTokenValid(session?.accessToken);
}

/** Renews the session's BFF token once it's a day old (the jwt callback decides), so an active
 * visitor never hits the token's expiry. Called by SessionKeepAlive. */
export async function renewSessionAction(): Promise<void> {
  const session = await auth();
  if (!isAccessTokenValid(session?.accessToken)) return;
  await unstable_update({}).catch(() => undefined);
}

/** Google sign-in is a full-page redirect through NextAuth — there's no synchronous "it just
 * succeeded" moment on the client the way phone-OTP has (see verifyOtpAction), so
 * SignupConversionTracker calls this once the app reloads after the redirect back, to check
 * whether that login was a brand-new Google signup. */
export async function checkNewSignupAction(): Promise<{
  isNewUser: boolean;
  provider?: string;
  /** For the `signup_complete` conversion's Enhanced Conversions user-provided data. Google
   * sign-in always carries an email; a phone-OTP signup has none at this point. */
  email?: string;
}> {
  const session = await auth();
  return {
    isNewUser: !!session?.isNewUser,
    provider: session?.provider,
    email: session?.user?.email ?? undefined,
  };
}

export async function signOutAction(): Promise<void> {
  // Best-effort — a failed logout log call should never block the user from actually signing
  // out (e.g. an already-expired token would 401 here, which is fine to ignore).
  const session = await auth();
  if (session?.accessToken) await logout(session.accessToken).catch(() => {});
  await signOut({ redirectTo: underBasePath("/") });
}

/** Links a verified phone number to the currently logged-in user — used by the profile page
 * for Google-login users completing their profile. Distinct from verifyOtpAction (login). */
export async function linkPhoneAction(
  phone: string,
  code: string,
): Promise<{ success: true; result: LinkIdentifierResult } | { success: false; error: string }> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "Not logged in" };

  try {
    return { success: true, result: await linkPhone(session.accessToken, phone, code) };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Incorrect OTP" };
  }
}
