import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sessionCookieOptions } from "@/lib/sessionCookie";
import { cookieName } from "@/lib/cookieNames";
import { VIEWING_AS_COOKIE } from "@/lib/viewingAs";

const SESSION_COOKIE = cookieName("bhavano_sid");
const BFF_URL = process.env.BFF_INTERNAL_URL ?? "http://localhost:4000";

/**
 * Records one soft (client-side) navigation — see SoftNavPageViews.
 *
 * Same hop as `/api/analytics/confirm` and `/api/analytics/search`: `bhavano_sid` is httpOnly, so
 * the session id is read here rather than trusted from the client. Under `/api`, so middleware
 * skips this request and does not log a page view of the analytics call itself.
 *
 * Always 204: a dropped analytics write must never surface on the visitor's screen.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const jar = await cookies();
  // Staff viewing as a user: not a page view by anyone (see lib/viewingAs.ts).
  if (jar.has(VIEWING_AS_COOKIE)) return new NextResponse(null, { status: 204 });
  const sessionId = jar.get(SESSION_COOKIE)?.value;
  if (!sessionId) return new NextResponse(null, { status: 204 });

  let body: { path?: unknown; query?: unknown };
  try {
    body = (await request.json()) as { path?: unknown; query?: unknown };
  } catch {
    return new NextResponse(null, { status: 204 });
  }

  const path = typeof body.path === "string" ? body.path.slice(0, 500) : "";
  if (!path.startsWith("/")) return new NextResponse(null, { status: 204 });
  const query = typeof body.query === "string" ? body.query.slice(0, 1000) : undefined;

  try {
    await fetch(`${BFF_URL}/analytics/pageview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        path,
        query,
        userAgent: request.headers.get("user-agent") ?? undefined,
      }),
    });
  } catch {
    // Best-effort, same as middleware.ts's waitUntil pageview fetch.
  }
  // A client-side navigation is a page view too: push the session's 30-minute expiry forward, since no document request (which
  // middleware.ts would refresh it on) happens while someone browses by client-side links (lib/sessionCookie.ts).
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions(process.env.NODE_ENV === "production"));
  return response;
}
