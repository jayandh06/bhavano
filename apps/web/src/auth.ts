import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { exchangeImpersonation, loginWithGoogle, refreshSession, verifyOtp, type VisitContext } from "@/lib/bff";
import { isAccessTokenDueForRenewal } from "@/lib/session";

/** Pulls VisitContext fields back out of a Credentials provider's `credentials` — the flat
 * string-keyed object `signIn()` posts them as (see next-auth's lib/actions.js: every field
 * becomes a URLSearchParams entry). verifyOtpAction/signInWithGoogleOneTapAction put them there
 * explicitly, precisely so `authorize()` below never has to call `cookies()` (or getVisitContext,
 * which calls it) itself — see getVisitContext's own doc comment for why that's unreliable from
 * in here. */
function visitFromCredentials(credentials: Partial<Record<string, unknown>>): VisitContext {
  const str = (key: keyof VisitContext): string | undefined =>
    typeof credentials[key] === "string" ? (credentials[key] as string) : undefined;
  return {
    sessionId: str("sessionId"),
    viewerKey: str("viewerKey"),
    referralCode: str("referralCode"),
    acquisitionSource: str("acquisitionSource"),
    acquisitionMedium: str("acquisitionMedium"),
    acquisitionCampaign: str("acquisitionCampaign"),
    acquisitionGclid: str("acquisitionGclid"),
    acquisitionFbclid: str("acquisitionFbclid"),
    acquisitionFbp: str("acquisitionFbp"),
    acquisitionCampaignId: str("acquisitionCampaignId"),
    acquisitionAdGroupId: str("acquisitionAdGroupId"),
    acquisitionAdId: str("acquisitionAdId"),
  };
}

declare module "next-auth" {
  interface Session {
    accessToken?: string;
    // Only meaningful immediately after the sign-in that set it — read via auth() right after
    // signIn() resolves (see verifyOtpAction), not as a general "is this account new" check on
    // later requests, since the JWT (and this flag with it) persists across the whole session.
    isNewUser?: boolean;
    // Which provider authenticated the current session ("phone-otp" or "google") — lets a caller
    // distinguish signups that already fire their own analytics event synchronously (phone-OTP,
    // in AuthGateProvider) from ones that don't (Google's redirect flow has no such moment on the
    // client — see SignupConversionTracker).
    provider?: string;
    /** Set while staff are viewing the site as this user ("View as user"): every BFF call is
     * read-only and the session ends at `expiresAt`. See docs/plans/admin-view-as-user.md. */
    impersonation?: Impersonation;
  }
  interface User {
    accessToken?: string;
    isNewUser?: boolean;
    impersonation?: Impersonation;
  }
}

export interface Impersonation {
  sessionId: string;
  adminName: string | null;
  /** Epoch ms. */
  expiresAt: number;
}

// The "next-auth/jwt" subpath's types pull in a currently-mismatched @auth/core
// version in this workspace — avoid importing it and just extend the token shape locally.
type TokenWithAccessToken = {
  sub?: string;
  accessToken?: string;
  isNewUser?: boolean;
  provider?: string;
  impersonation?: Impersonation;
};

/** The US build shares the host www.bhavano.com with India, so its sign-in cookies get their own names; otherwise signing in on one
 * would be sent to (and rejected by) the other. India keeps Auth.js's defaults. Set AUTH_URL to the /us auth route for the US build. */
const US_COOKIES =
  process.env.NEXT_PUBLIC_MARKET === "us"
    ? (() => {
        const secure = process.env.NODE_ENV === "production";
        const options = { httpOnly: true, sameSite: "lax" as const, path: "/", secure };
        const named = (name: string) => ({ name: `${secure ? "__Secure-" : ""}authjs.us.${name}`, options });
        return {
          sessionToken: named("session-token"),
          callbackUrl: named("callback-url"),
          csrfToken: named("csrf-token"),
          pkceCodeVerifier: named("pkce.code_verifier"),
          state: named("state"),
          nonce: named("nonce"),
        };
      })()
    : undefined;

export const { handlers, signIn, signOut, auth, unstable_update } = NextAuth({
  ...(US_COOKIES ? { cookies: US_COOKIES } : {}),
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      id: "phone-otp",
      name: "Phone OTP",
      credentials: {
        phone: { label: "Phone", type: "text" },
        code: { label: "OTP", type: "text" },
      },
      async authorize(credentials) {
        const phone = credentials?.phone as string | undefined;
        const code = credentials?.code as string | undefined;
        if (!phone || !code) return null;

        const session = await verifyOtp(phone, code, visitFromCredentials(credentials));
        return {
          id: session.user.id,
          name: session.user.name ?? session.user.phone,
          email: session.user.email,
          // Carried through to the jwt() callback below via the `user` param.
          accessToken: session.accessToken,
          isNewUser: session.isNewUser,
        };
      },
    }),
    // Google One Tap hands the page a Google ID token directly, with no OAuth redirect, so it
    // can't go through the Google provider below. The BFF verifies the token itself (its `aud`
    // is this same web client ID).
    Credentials({
      id: "google-one-tap",
      name: "Google One Tap",
      credentials: { credential: { label: "Credential", type: "text" } },
      async authorize(credentials) {
        const credential = credentials?.credential as string | undefined;
        if (!credential) return null;
        const session = await loginWithGoogle(credential, visitFromCredentials(credentials));
        return {
          id: session.user.id,
          name: session.user.name ?? session.user.email,
          email: session.user.email,
          accessToken: session.accessToken,
          isNewUser: session.isNewUser,
        };
      },
    }),
    // "View as user": the admin site hands staff a one-time code; the BFF swaps it for a 60-minute,
    // read-only token as the user. See docs/plans/admin-view-as-user.md.
    Credentials({
      id: "impersonation",
      name: "View as user",
      credentials: { code: { label: "Code", type: "text" } },
      async authorize(credentials) {
        const code = credentials?.code as string | undefined;
        if (!code) return null;
        const session = await exchangeImpersonation(code);
        return {
          id: session.user.id,
          name: session.user.name ?? session.user.phone ?? session.user.email,
          email: session.user.email,
          accessToken: session.accessToken,
          impersonation: {
            sessionId: session.sessionId,
            adminName: session.adminName,
            expiresAt: new Date(session.expiresAt).getTime(),
          },
        };
      },
    }),
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  callbacks: {
    async jwt({ token, user, account, trigger }) {
      const t = token as TokenWithAccessToken;

      // A viewing session ends with its token: drop the whole session rather than keep a cookie
      // whose BFF token now gets 401s. Returning null clears the session cookie.
      if (t.impersonation && t.impersonation.expiresAt <= Date.now()) return null;

      // Only on an explicit update (renewSessionAction): a server component's auth() call runs this
      // callback too, but can't write the renewed token back to the cookie.
      if (trigger === "update") {
        // A viewing session is never renewed; it just ends after its hour.
        if (t.accessToken && !t.impersonation && isAccessTokenDueForRenewal(t.accessToken)) {
          try {
            t.accessToken = (await refreshSession(t.accessToken)).accessToken;
          } catch {
            // Keep the current token; it's still valid, and the next visit tries again.
          }
        }
        return token;
      }
      // `account` is only present on the actual sign-in call, not on later token reads/refreshes —
      // recorded here so it survives on the token for every subsequent request in the session.
      if (account?.provider) t.provider = account.provider;

      // Phone-OTP sign-in: the accessToken came straight from the BFF via authorize().
      if (user?.accessToken) {
        t.accessToken = user.accessToken;
        t.sub = user.id;
        t.isNewUser = user.isNewUser;
        t.impersonation = user.impersonation;
        return token;
      }

      // Google sign-in: NextAuth's own OAuth flow never touches the BFF, so this app
      // has no BFF user/identity for this session yet. Mint one now (same Google ID
      // token NextAuth just verified) so every web session — phone or Google — has a
      // real BFF user id + accessToken, needed for favourites/messaging.
      if (account?.provider === "google" && account.id_token) {
        try {
          const bffSession = await loginWithGoogle(account.id_token);
          t.accessToken = bffSession.accessToken;
          t.sub = bffSession.user.id;
          t.isNewUser = bffSession.isNewUser;
        } catch (error) {
          const message = error instanceof Error ? error.message : "Google sign-in failed";
          console.error("[auth] BFF loginWithGoogle failed:", message);
          throw new Error(message);
        }
      }

      return token;
    },
    async session({ session, token }) {
      const t = token as TokenWithAccessToken;
      session.accessToken = t.accessToken;
      session.isNewUser = t.isNewUser;
      session.provider = t.provider;
      session.impersonation = t.impersonation;
      if (t.sub) session.user.id = t.sub;
      return session;
    },
  },
});
