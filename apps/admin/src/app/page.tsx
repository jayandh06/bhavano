import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/requireAdmin";
import { AdminListingSort, fetchAdminListingCount, fetchAdminListings, fetchAllCitiesCached, fetchAreas, fetchTestAdCount } from "@/lib/bff";
import { buildPageHref, parsePage, parsePageSize, str, type SearchParams } from "@/lib/searchParams";
import { CLEAR_FILTERS_PARAM } from "@/lib/rememberedFilters";
import { bulkImportChoice } from "@/lib/bulkImportFilter";
import {
  TABS,
  UNPAID_SPLIT,
  createdRangeFor,
  defaultSortFor,
  hrefForTab,
  listingFilterChips,
  listingFiltersFor,
  listingViewKey,
  parseTab,
  parseUnpaid,
  type FilterTab,
} from "@/lib/listingTabs";
import { UserPicker } from "@/components/UserPicker";
import { ActiveFilterChips } from "@/components/PageVisitsControls";
import { Pagination } from "@/components/Pagination";
import { AdminListingsTable } from "@/components/AdminListingsTable";
import { RemoveTestAds } from "@/components/RemoveTestAds";
import { DateRangeFilter } from "@/components/DateRangeFilter";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;
  const tab = parseTab(sp);
  const unpaid = parseUnpaid(sp);
  const renderId = randomUUID();
  const viewKey = listingViewKey(sp, tab);

  const userId = str(sp.userId);
  const userLabel = str(sp.userLabel);
  // The bare YYYY-MM-DD strings, for the date inputs and DateRangeFilter's preset matching. listingFiltersFor widens the same
  // range to full days for the query.
  const { createdFrom, createdTo } = createdRangeFor(sp, tab);
  const updatedFrom = str(sp.updatedFrom);
  const updatedTo = str(sp.updatedTo);
  const bulkImportSelected = bulkImportChoice(str(sp.bulkImport));
  const cityId = str(sp.cityId);
  const sort = str(sp.sort) as AdminListingSort | undefined;
  const currentPage = parsePage(str(sp.page));
  const limit = parsePageSize(str(sp.limit));

  const [result, allCities, areas] = await Promise.all([
    fetchAdminListings(accessToken, {
      ...listingFiltersFor(sp, tab),
      sort: sort ?? defaultSortFor(tab),
      offset: (currentPage - 1) * limit,
      limit,
    }),
    fetchAllCitiesCached(),
    cityId ? fetchAreas(cityId, undefined, true) : Promise.resolve([]),
  ]);
  // The table only needs id and name, and its props are serialized into every render's payload:
  // the full objects were ~100 KB per load. See docs/plans/admin-slow-load-investigation.md.
  const cities = allCities.map(({ id, name }) => ({ id, name }));
  const chips = listingFilterChips(sp, tab, { cities, areas });
  const totalPages = Math.max(1, Math.ceil(result.total / limit));

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 24px" }}>Listing moderation</h1>

        {/* Streams in on its own: the count is a query over the listings table that the queue
          * itself never needs to wait for. */}
        <Suspense fallback={null}>
          <TestAdsBanner accessToken={accessToken} />
        </Suspense>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: tab === "awaitingPayment" ? 12 : 20 }}>
          {/* prefetch={false} — same reasoning as SortableHeader.tsx/Pagination.tsx: all three
            * tabs are always visible together, so Next would proactively prefetch every one on
            * load (each one harmless data-wise, since hrefForTab always carries a real query, but
            * still a background request nobody asked for). */}
          {TABS.map((t) => (
            <Link
              key={t.value}
              href={hrefForTab(sp, t.value)}
              prefetch={false}
              style={{
                fontSize: 13,
                fontWeight: 700,
                padding: "8px 14px",
                borderRadius: 8,
                border: `1px solid ${tab === t.value ? "var(--green)" : "var(--border)"}`,
                color: tab === t.value ? "var(--green)" : "var(--text-soft)",
                background: tab === t.value ? "var(--surface-alt)" : "var(--surface)",
              }}
            >
              {t.label}
              {t.value !== "all" && <ListingCount accessToken={accessToken} sp={{ ...sp, unpaid: undefined }} tab={t.value} renderId={renderId} />}
            </Link>
          ))}
        </div>

        {tab === "awaitingPayment" && (
          <nav aria-label="Ads awaiting payment" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
            {UNPAID_SPLIT.map((option) => {
              const active = unpaid === option.value;
              return (
                <Link
                  key={option.label}
                  href={hrefForTab(sp, tab, option.value)}
                  prefetch={false}
                  aria-current={active ? "page" : undefined}
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    padding: "5px 12px",
                    borderRadius: 999,
                    border: `1px solid ${active ? "var(--green)" : "var(--border)"}`,
                    color: active ? "var(--green)" : "var(--text-soft)",
                    background: active ? "var(--surface-alt)" : "transparent",
                  }}
                >
                  {option.label}
                  {option.value && <ListingCount accessToken={accessToken} sp={{ ...sp, unpaid: option.value }} tab={tab} renderId={renderId} />}
                </Link>
              );
            })}
          </nav>
        )}

        {/* One form for the whole screen (same shape as logins/page.tsx): top-bar fields and
          * column-header filters submit together via the single "Apply filters" button. A second
          * "Go" submit in the table used to fight this — changing a column filter and then hitting
          * Apply would drop whatever the other form owned, and vice versa. */}
        {/* Keyed by the filters: removing a chip is a link, and without a new key the box it came from would keep the old text and
          * bring the filter back on the next Apply. */}
        <form key={viewKey} method="get" autoComplete="off" id="moderation-filters">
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
            <input type="hidden" name="tab" value={tab} />

            {/* Title/Status/Category/Transaction/City/Area filter from the table column headers
              * below (same form). Only filters with no single column of their own live here. */}
            <Field label="User">
              <UserPicker name="userId" labelName="userLabel" defaultUserId={userId} defaultLabel={userLabel} />
            </Field>

            <Field label="Created (date range)">
              <DateRangeFilter basePath="/" sp={sp} currentFrom={createdFrom ?? ""} currentTo={createdTo ?? ""} fromParam="createdFrom" toParam="createdTo">
                <Field label="Created from">
                  <input type="date" name="createdFrom" defaultValue={createdFrom} style={dateInputStyle} />
                </Field>
                <Field label="Created to">
                  <input type="date" name="createdTo" defaultValue={createdTo} style={dateInputStyle} />
                </Field>
              </DateRangeFilter>
            </Field>
            {/* Bulk imports = listings created by the import tools under the system Bulk Import account and not yet
              * claimed by the business. Admin-assisted listings awaiting a claim are not counted as imports. */}
            <Field label="Bulk imports">
              <select name="bulkImport" defaultValue={bulkImportSelected} style={dateInputStyle}>
                <option value="exclude">Hide bulk imports</option>
                <option value="all">Show all</option>
                <option value="only">Only bulk imports</option>
              </select>
            </Field>
            <Field label="Modified from">
              <input type="date" name="updatedFrom" defaultValue={updatedFrom} style={dateInputStyle} />
            </Field>
            <Field label="Modified to">
              <input type="date" name="updatedTo" defaultValue={updatedTo} style={dateInputStyle} />
            </Field>

            {/* Sort / columns / page size are link-driven, not inputs — carry them so Apply
              * doesn't silently drop them. Column filter values come from the table header. */}
            {sort && <input type="hidden" name="sort" value={sort} />}
            {/* The Awaiting payment split and its own column choice (`unpaid`, `payCols`) are carried by the table. */}
            {str(sp.cols) && <input type="hidden" name="cols" value={str(sp.cols)} />}
            {str(sp.limit) && <input type="hidden" name="limit" value={str(sp.limit)} />}

            <button type="submit" style={applyButtonStyle}>
              Apply filters
            </button>
            {/* CLEAR_FILTERS_PARAM + prefetch={false} — see logins/page.tsx's comment on the same
              * link shape, and rememberedFilters.ts's decideFilterAction for the full reasoning. */}
            <Link
              href={`/?${CLEAR_FILTERS_PARAM}=1`}
              prefetch={false}
              style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)" }}
            >
              Reset
            </Link>
          </div>

          {chips.length > 0 && <ActiveFilterChips chips={chips} resetHref={`/?${CLEAR_FILTERS_PARAM}=1`} />}

          {/* Rendered even with no results — its header carries the column filters, so replacing
              it with a "nothing here" paragraph would take away the controls needed to widen
              whichever filter just emptied the table. The empty state is a row inside it. */}
          <AdminListingsTable items={result.items} sp={sp} tab={tab} viewKey={viewKey} cities={cities} areas={areas} />
        </form>
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          buildHref={(p) => buildPageHref("/", sp, p)}
          pageSize={limit}
          sp={sp}
          formId="moderation-filters"
        />
      </div>
    </div>
  );
}

/** " (18)" after a tab's name: how many ads it lists with the current filters. Streams in on its own, so the list never waits for
 * it. `renderId` must differ on every render: a Suspense boundary that is reused, as it would be for a tab whose filters didn't
 * change, holds the whole navigation back until its count has loaded. */
function ListingCount({ accessToken, sp, tab, renderId }: { accessToken: string; sp: SearchParams; tab: FilterTab; renderId: string }) {
  return (
    <Suspense key={renderId} fallback={<span style={{ fontWeight: 400 }}> (…)</span>}>
      <ListingCountValue accessToken={accessToken} filters={listingFiltersFor(sp, tab)} />
    </Suspense>
  );
}

async function ListingCountValue({ accessToken, filters }: { accessToken: string; filters: ReturnType<typeof listingFiltersFor> }) {
  // A failed count leaves the tab without a number; it never breaks the queue.
  const total = await fetchAdminListingCount(accessToken, filters).catch(() => null);
  return total === null ? null : <span style={{ fontWeight: 400 }}> ({total})</span>;
}

async function TestAdsBanner({ accessToken }: { accessToken: string }) {
  // Never lets a failed count break the moderation queue.
  const count = await fetchTestAdCount(accessToken).catch(() => 0);
  return <RemoveTestAds count={count} />;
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
