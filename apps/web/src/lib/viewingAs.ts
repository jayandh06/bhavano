import { cookieName } from "@/lib/cookieNames";

/**
 * "View as user": the marker cookie set while staff are viewing the site as a user. Not
 * httpOnly, because client code reads it: the banner shows who is being viewed and when it ends,
 * and the root layout's inline scripts skip GTM and the Meta pixel, so a staff session never counts
 * as that user's activity or as an ad conversion. Middleware skips visit and page-view logging on
 * it too.
 *
 * It holds nothing that grants access (that is the NextAuth session), only the expiry and the name
 * to show. See docs/plans/admin-view-as-user.md.
 */
export const VIEWING_AS_COOKIE = cookieName("bhavano_viewing_as");

export interface ViewingAs {
  /** Epoch ms when the session ends. */
  expiresAt: number;
  /** The name of the user being viewed, for the banner. */
  name: string;
}

export function formatViewingAs(value: ViewingAs): string {
  return `${value.expiresAt}~${encodeURIComponent(value.name)}`;
}

export function parseViewingAs(raw: string | undefined | null): ViewingAs | null {
  if (!raw) return null;
  const sep = raw.indexOf("~");
  if (sep < 1) return null;
  const expiresAt = Number(raw.slice(0, sep));
  if (!Number.isFinite(expiresAt)) return null;
  let name: string;
  try {
    name = decodeURIComponent(raw.slice(sep + 1));
  } catch {
    return null;
  }
  return { expiresAt, name };
}

/** Reads the cookie in the browser. */
export function readViewingAsCookie(cookieString: string): ViewingAs | null {
  const prefix = `${VIEWING_AS_COOKIE}=`;
  const part = cookieString.split("; ").find((c) => c.startsWith(prefix));
  return parseViewingAs(part?.slice(prefix.length));
}
