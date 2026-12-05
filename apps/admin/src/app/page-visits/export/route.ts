import { requireAdmin } from "@/lib/requireAdmin";
import { openPageVisitExport } from "@/lib/bff";
import { pageVisitsFilters } from "@/lib/pageVisitsQuery";
import type { SearchParams } from "@/lib/searchParams";

/** The "Export CSV" link on Page visits (B7 in docs/plans/admin-page-visits-v2-and-dark-theme.md). Reads the same URL
 * filters as the page through the same builder, and streams the BFF's file back with its name. Admin-only: requireAdmin
 * sends anyone else to the login page. The file has no email, phone, IP or names (apps/bff/src/admin/page-visit-csv.ts). */
export async function GET(request: Request): Promise<Response> {
  const { accessToken } = await requireAdmin();
  const sp: SearchParams = {};
  for (const [key, value] of new URL(request.url).searchParams) sp[key] = value;

  const upstream = await openPageVisitExport(accessToken, pageVisitsFilters(sp));
  if (!upstream.ok || !upstream.body) {
    return new Response(`Export failed (${upstream.status}). Try a shorter date range, or reload and try again.`, {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": upstream.headers.get("Content-Disposition") ?? 'attachment; filename="page-visits.csv"',
      "Cache-Control": "no-store",
    },
  });
}
