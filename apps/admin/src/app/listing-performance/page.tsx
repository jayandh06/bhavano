import { marketZoneLabel } from "@/lib/formatDateTime";
import Link from "next/link";
import { requireAdmin } from "@/lib/requireAdmin";
import { ListingPerformanceSort, ListingPerformanceSortField, fetchAllCitiesCached, fetchAreas, fetchListingPerformance } from "@/lib/bff";
import {
  buildPageHref,
  buildSuffixSortHref,
  parsePage,
  parsePageSize,
  str,
  suffixSortDirectionFor,
  type SearchParams,
} from "@/lib/searchParams";
import { CLEAR_FILTERS_PARAM } from "@/lib/rememberedFilters";
import { marketDaysAgo, marketDayEnd, marketDayStart, marketToday } from "@/lib/dateRangeDefaults";
import { Pagination } from "@/components/Pagination";
import { SortableHeader } from "@/components/SortableHeader";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { SearchableSelect } from "@/components/SearchableSelect";
import { FullPageLink } from "@/components/FullPageLink";
import { ListingPerformanceTable } from "@/components/ListingPerformanceTable";

/** Mirrors the BFF's default (see ListListingPerformanceDto) so the Created column still shows
 * its ▼ before anything has been clicked. */
const DEFAULT_SORT: ListingPerformanceSort = "createdAt_desc";

export default async function ListingPerformancePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;

  const currentPage = parsePage(str(sp.page));
  const limit = parsePageSize(str(sp.limit));
  const cityId = str(sp.cityId);
  const areaId = str(sp.areaId);
  // Silent default to a 30-day window — see docs/plans/admin-listing-performance-screen.md's
  // "Default date range" section: this screen reviews posted-listing performance over a stretch,
  // not recent activity volume, so it needs longer than page-visits' 1 day or post-funnel's 7.
  const createdFrom = str(sp.createdFrom) ?? marketDaysAgo(30);
  const createdTo = str(sp.createdTo) ?? marketToday();
  const sort = str(sp.sort) as ListingPerformanceSort | undefined;

  const [result, cities, areas] = await Promise.all([
    fetchListingPerformance(accessToken, {
      cityId,
      areaId,
      // Widened to full market-zone day instants — see page.tsx's own comment on the same pattern: the
      // BFF does `new Date(createdFrom)` directly, and a bare "YYYY-MM-DD" parses as UTC midnight.
      createdFrom: marketDayStart(createdFrom),
      createdTo: marketDayEnd(createdTo),
      sort,
      offset: (currentPage - 1) * limit,
      limit,
    }),
    fetchAllCitiesCached(),
    cityId ? fetchAreas(cityId, undefined, true) : Promise.resolve([]),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / limit));

  const sortHref = (field: ListingPerformanceSortField) => buildSuffixSortHref("/listing-performance", sp, field, DEFAULT_SORT);
  const sortDir = (field: ListingPerformanceSortField) => suffixSortDirectionFor(sp, field, DEFAULT_SORT);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px" }}>Listing performance</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 20px" }}>
          One row per listing — click a row to open it on the live site in a new tab.{" "}
          {result.total.toLocaleString()} match the current filters. Date range filters by when the listing was
          posted — every stat shown is that listing&apos;s lifetime total, not activity within the window.
        </p>

        <form method="get" autoComplete="off">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 12,
              alignItems: "flex-end",
              marginBottom: 20,
              padding: 16,
              border: "1px solid var(--border)",
              borderRadius: 10,
              background: "var(--surface)",
            }}
          >
            <Field label="City">
              <SearchableSelect
                name="cityId"
                defaultValue={cityId}
                autoSubmit
                resetFieldsOnChange={["areaId"]}
                width={180}
                ariaLabel="Filter by city"
                placeholder="Search cities…"
                options={cities.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Field>

            <Field label="Area">
              <SearchableSelect
                name="areaId"
                defaultValue={areaId}
                autoSubmit
                disabled={!cityId}
                disabledLabel="Pick a city"
                width={180}
                ariaLabel="Filter by area"
                placeholder="Search areas…"
                options={areas.map((a) => ({ value: a.id, label: a.name }))}
              />
            </Field>

            <Field label={`Posted (date range, ${marketZoneLabel()})`}>
              <DateRangeFilter basePath="/listing-performance" sp={sp} currentFrom={createdFrom} currentTo={createdTo} fromParam="createdFrom" toParam="createdTo">
                <Field label={`From (${marketZoneLabel()})`}>
                  <input type="date" name="createdFrom" defaultValue={createdFrom} style={dateInputStyle} />
                </Field>
                <Field label={`To (${marketZoneLabel()})`}>
                  <input type="date" name="createdTo" defaultValue={createdTo} style={dateInputStyle} />
                </Field>
              </DateRangeFilter>
            </Field>

            {sort && <input type="hidden" name="sort" value={sort} />}
            {str(sp.limit) && <input type="hidden" name="limit" value={str(sp.limit)} />}

            <button type="submit" style={applyButtonStyle}>
              Apply filters
            </button>
            <Link
              href={`/listing-performance?${CLEAR_FILTERS_PARAM}=1`}
              prefetch={false}
              style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)" }}
            >
              Reset
            </Link>
          </div>

          <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: 10 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "var(--surface-alt)", textAlign: "left" }}>
                  <th style={thStyle}>
                    <SortableHeader label="Posted" href={sortHref("createdAt")} direction={sortDir("createdAt")} />
                  </th>
                  <th style={thStyle}>
                    <SortableHeader label="Title" href={sortHref("title")} direction={sortDir("title")} />
                  </th>
                  <th style={thStyle}>
                    <SortableHeader label="Category" href={sortHref("category")} direction={sortDir("category")} />
                  </th>
                  <th style={thStyle}>
                    <SortableHeader label="Type" href={sortHref("transactionType")} direction={sortDir("transactionType")} />
                  </th>
                  <th style={thStyle}>
                    <SortableHeader label="Total views" href={sortHref("viewCount")} direction={sortDir("viewCount")} />
                  </th>
                  <th style={thStyle}>
                    <SortableHeader label="Unique signed-in views" href={sortHref("organicViewCount")} direction={sortDir("organicViewCount")} />
                  </th>
                  <th style={thStyle}>
                    <SortableHeader label="Anonymous views" href={sortHref("anonymousViewCount")} direction={sortDir("anonymousViewCount")} />
                  </th>
                  <th style={thStyle}>
                    <SortableHeader label="Enquiries" href={sortHref("enquiryCount")} direction={sortDir("enquiryCount")} />
                  </th>
                  <th style={thStyle}>Messages</th>
                  <th style={thStyle}>Unique senders</th>
                  <th style={thStyle}>Reply rate</th>
                  <th style={thStyle}>
                    <SortableHeader label="Favourites" href={sortHref("likeCount")} direction={sortDir("likeCount")} />
                  </th>
                  <th style={thStyle}>
                    <SortableHeader label="Contact reveals" href={sortHref("contactRevealCount")} direction={sortDir("contactRevealCount")} />
                  </th>
                  <th style={thStyle}>
                    <SortableHeader label="Boosted" href={sortHref("boosted")} direction={sortDir("boosted")} />
                  </th>
                </tr>
              </thead>
              <ListingPerformanceTable items={result.items} />
            </table>
          </div>
        </form>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          buildHref={(p) => buildPageHref("/listing-performance", sp, p)}
          pageSize={limit}
          sp={sp}
        />
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <label style={{ fontSize: 11.5, fontWeight: 700, color: "var(--muted)" }}>{label}</label>
      {children}
    </div>
  );
}

const dateInputStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "8px 10px",
  fontSize: 13.5,
  background: "var(--surface)",
  color: "var(--text)",
};

const applyButtonStyle: React.CSSProperties = {
  background: "var(--green-fill)",
  color: "var(--on-green)",
  border: "none",
  borderRadius: 8,
  padding: "10px 16px",
  fontSize: 13.5,
  fontWeight: 700,
  cursor: "pointer",
};

const thStyle: React.CSSProperties = {
  padding: "10px 12px",
  fontSize: 11.5,
  fontWeight: 700,
  color: "var(--muted)",
  whiteSpace: "nowrap",
};
