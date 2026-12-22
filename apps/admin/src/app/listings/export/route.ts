import { requireAdmin } from "@/lib/requireAdmin";
import { openListingsExport, type AdminListingSort } from "@/lib/bff";
import { defaultSortFor, listingFiltersFor, parseTab } from "@/lib/listingTabs";
import { str, type SearchParams } from "@/lib/searchParams";

/** The "Export CSV" link on Listings. Reads the same URL filters as the page through the same builder, and streams the BFF's file
 * back with its name. Admin-only: requireAdmin sends anyone else to the login page. What the file leaves out is decided in
 * apps/bff/src/admin/listing-csv.ts. */
export async function GET(request: Request): Promise<Response> {
  const { accessToken } = await requireAdmin();
  const sp: SearchParams = {};
  for (const [key, value] of new URL(request.url).searchParams) sp[key] = value;
  const tab = parseTab(sp);

  const upstream = await openListingsExport(accessToken, {
    ...listingFiltersFor(sp, tab),
    sort: (str(sp.sort) as AdminListingSort | undefined) ?? defaultSortFor(tab),
  });
  if (!upstream.ok || !upstream.body) {
    return new Response(`Export failed (${upstream.status}). Reload the Listings page and try again.`, {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": upstream.headers.get("Content-Disposition") ?? 'attachment; filename="listings.csv"',
      "Cache-Control": "no-store",
    },
  });
}
