import { NextResponse } from "next/server";

/**
 * Receives InteractionReporter's report of a page with a slow interaction and writes it to the server log as one `[inp]` JSON
 * line (the log goes to Loki). No database: this is a short diagnostic to find what makes interactions slow for real visitors.
 *
 * Under `/api`, so middleware skips it and no page view is logged for it. Everything is clamped, because the body is
 * client-supplied. Always 204.
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const b = (await request.json()) as Record<string, unknown>;
    const num = (v: unknown) => Math.max(0, Math.min(60_000, Math.round(Number(v) || 0)));
    const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
    const scripts = Array.isArray(b.scripts)
      ? b.scripts.slice(0, 5).map((s: { src?: unknown; invoker?: unknown; ms?: unknown }) => ({
          src: str(s.src, 80),
          invoker: str(s.invoker, 60),
          ms: num(s.ms),
        }))
      : [];
    console.warn(
      "[inp] " +
        JSON.stringify({
          inp: num(b.inp),
          type: str(b.type, 30),
          target: str(b.target, 120),
          at: num(b.at),
          inputDelay: num(b.inputDelay),
          processing: num(b.processing),
          presentation: num(b.presentation),
          path: str(b.path, 200),
          width: num(b.width),
          ua: (request.headers.get("user-agent") ?? "").slice(0, 160),
          scripts,
        }),
    );
  } catch {
    // Malformed report: ignore.
  }
  return new NextResponse(null, { status: 204 });
}
