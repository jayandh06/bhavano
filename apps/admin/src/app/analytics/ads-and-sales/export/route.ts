import { adsAndSalesQuery } from "@/lib/adsAndSales";
import { openAdsAndSalesExport } from "@/lib/bff";
import { marketToday } from "@/lib/dateRangeDefaults";
import { adminMarket } from "@/lib/market";
import { requireAdmin } from "@/lib/requireAdmin";
import type { SearchParams } from "@/lib/searchParams";

/** The "Download CSV" link on Ads and sales: the page's filters, one row per day and campaign, no personal details. */
export async function GET(request: Request): Promise<Response> {
  const { accessToken } = await requireAdmin();
  const sp: SearchParams = Object.fromEntries(new URL(request.url).searchParams);
  const upstream = await openAdsAndSalesExport(accessToken, adsAndSalesQuery(adminMarket(), sp, marketToday()).query);
  if (!upstream.ok || !upstream.body) {
    const reason = upstream.status === 503 ? "Google Ads did not answer, so the file would have had no spend in it." : `The download failed (${upstream.status}).`;
    return new Response(`${reason} Go back and try again in a minute.`, { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": upstream.headers.get("Content-Disposition") ?? 'attachment; filename="ads-and-sales.csv"',
      "Cache-Control": "no-store",
    },
  });
}
