import { NextResponse } from "next/server";
import { isBotUserAgent } from "@bhavano/types/botUserAgent";

const BFF_URL = process.env.BFF_INTERNAL_URL ?? "http://localhost:4000";

/** Counts a view or click of a sponsored card. The BFF validates the body and refuses projects that are not running.
 * Always 204: a count is not worth an error on a visitor's screen. */
export async function POST(request: Request): Promise<NextResponse> {
  if (!isBotUserAgent(request.headers.get("user-agent"))) {
    try {
      const { slug, placement, type } = (await request.json()) as { slug?: unknown; placement?: unknown; type?: unknown };
      if (typeof slug === "string" && /^[a-z0-9-]{1,80}$/.test(slug)) {
        await fetch(`${BFF_URL}/projects/${slug}/events`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ placement, type }),
        });
      }
    } catch {
      // Best-effort.
    }
  }
  return new NextResponse(null, { status: 204 });
}
