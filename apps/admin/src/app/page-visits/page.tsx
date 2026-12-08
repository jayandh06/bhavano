import { marketZoneLabel } from "@/lib/formatDateTime";
import Link from "next/link";
import { DEVICE_FILTER_OPTIONS } from "@/lib/pageVisitDeviceFilter";
import { requireAdmin } from "@/lib/requireAdmin";
import {
  AdminPageVisitIdentity,
  AdminPageVisitSort,
  AdminPageVisitSortField,
  AdminPageVisitTraffic,
  fetchPageVisitAdOptions,
  fetchPageVisits,
  fetchPageVisitSummary,
  type PageVisitsQuery,
} from "@/lib/bff";
import {
  buildPageHref,
  buildSuffixSortHref,
  carriedValue,
  parsePage,
  parsePageSize,
  str,
  suffixSortDirectionFor,
  type SearchParams,
} from "@/lib/searchParams";
import { CLEAR_FILTERS_PARAM } from "@/lib/rememberedFilters";
import { marketDaysAgo, marketToday } from "@/lib/dateRangeDefaults";
import { UserPicker } from "@/components/UserPicker";
import { Pagination } from "@/components/Pagination";
import { SelectField } from "@/components/SelectField";
import { SortableHeader } from "@/components/SortableHeader";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { PageVisitLegend, PageVisitsTable } from "@/components/PageVisitsTable";
import { AdFilterPicker } from "@/components/AdFilterPicker";

import { FullPageLink } from "@/components/FullPageLink";
import { adminMarket } from "@/lib/market";
import { DEFAULT_TRAFFIC, HIGHLIGHT_OPTIONS, pageVisitsExportHref, pageVisitsFilters } from "@/lib/pageVisitsQuery";
import {
  PAGE_VISIT_COLUMNS,
  activeFilterChips,
  visiblePageVisitColumns,
  type PageVisitColumnKey,
} from "@/lib/pageVisitColumns";
import { ActiveFilterChips, ColumnChooser, PageVisitSummaryStrip } from "@/components/PageVisitsControls";
/** What the BFF falls back to with no `?sort=` — named here so the Time column's header still
 * shows its ▼ before anything has been clicked. */
const DEFAULT_SORT: AdminPageVisitSort = "lastActivity_desc";

const IDENTITY_OPTIONS: { value: AdminPageVisitIdentity; label: string }[] = [
  { value: "any", label: "All visits" },
  { value: "anonymous", label: "Anonymous only" },
  { value: "logged_in", label: "Logged in only" },
];

const TRAFFIC_OPTIONS: { value: AdminPageVisitTraffic; label: string }[] = [
  { value: "humans", label: "Humans only" },
  { value: "js_confirmed", label: "JS-confirmed only (strictest)" },
  { value: "bots", label: "Crawlers only" },
  { value: "unclassified", label: "Unclassified (pre-filter history)" },
  { value: "any", label: "Everything" },
];

/** Humans-only by default: the screen was otherwise ~99.85% crawler sessions (one row per
 * request, because crawlers discard cookies — see isBotUserAgent). "Unclassified" is where all
 * the pre-filter history lives, since those rows kept no User-Agent to judge after the fact.
 *
 * Still `humans` rather than the stricter `js_confirmed`, deliberately: `js_confirmed` only
 * exists from 2026-09-16 onward, so defaulting to it would make every older session vanish from
 * the screen. Reach for it when a number has to be defensible — it requires that a JS engine
 * actually ran, which a scraper cannot fake by changing its User-Agent the way it can fake
 * `humans`. Revisit this default once there's a full window of confirmed history. */
export default async function PageVisitsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;

  const currentPage = parsePage(str(sp.page));
  const limit = parsePageSize(str(sp.limit));
  const userId = str(sp.userId);
  const userLabel = str(sp.userLabel);
  const identity = str(sp.identity) as AdminPageVisitIdentity | undefined;
  const traffic = (str(sp.traffic) as AdminPageVisitTraffic | undefined) ?? DEFAULT_TRAFFIC;
  const deviceTypeRaw = str(sp.deviceType);
  const highlightRaw = str(sp.highlight);
  const highlight = HIGHLIGHT_OPTIONS.some((o) => o.value === highlightRaw && o.value !== "all") ? highlightRaw : undefined;
  const groupMode = str(sp.group) === "user_day" ? "user_day" : str(sp.group) === "user" ? "user" : "session";
  const groupByUser = groupMode !== "session";
  // Same silent-default pattern as DEFAULT_TRAFFIC above: absent from/to defaults to a 1-day
  // window rather than unbounded history, but doesn't redirect the URL to show it — the URL only
  // gains ?from=&to= once the visitor actually picks a range (a preset or Custom).
  const from = str(sp.from) ?? marketDaysAgo(1);
  const to = str(sp.to) ?? marketToday();
  const source = str(sp.source);
  const medium = str(sp.medium);
  const ip = str(sp.ip);
  const campaignId = str(sp.campaignId);
  const adGroupId = str(sp.adGroupId);
  const landingPath = str(sp.landingPath);
  const pagePath = str(sp.pagePath);
  const city = str(sp.city);
  const region = str(sp.region);
  const country = str(sp.country);
  const email = str(sp.email);
  const phone = str(sp.phone);
  const sort = str(sp.sort) as AdminPageVisitSort | undefined;

  const adOptions = await fetchPageVisitAdOptions(accessToken).catch(() => ({ campaigns: [], adGroups: [] }));
  // The filters come from the same builder the CSV export uses, so the two can't disagree about what's shown.
  const visitsQuery: PageVisitsQuery = { ...pageVisitsFilters(sp), offset: (currentPage - 1) * limit, limit };
  // The summary is a nicety: if it fails the table still renders, with no figures above it.
  const [result, summary] = await Promise.all([
    fetchPageVisits(accessToken, visitsQuery),
    fetchPageVisitSummary(accessToken, visitsQuery).catch(() => null),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / limit));

  const sortHref = (field: AdminPageVisitSortField) => buildSuffixSortHref("/page-visits", sp, field, DEFAULT_SORT);
  const sortDir = (field: AdminPageVisitSortField) => suffixSortDirectionFor(sp, field, DEFAULT_SORT);

  const visibleCols = visiblePageVisitColumns(str(sp.cols));
  const shownColumns = PAGE_VISIT_COLUMNS.filter((c) => visibleCols.has(c.key));
  // A hidden column's filter still applies; carried as a hidden field so Apply (or Enter) doesn't drop it.
  const hiddenFilterParams = PAGE_VISIT_COLUMNS.filter((c) => !visibleCols.has(c.key) && "filter" in c)
    .map((c) => (c as { filter: string }).filter)
    .filter((name) => str(sp[name]));
  const chips = activeFilterChips(sp, {
    defaultTraffic: DEFAULT_TRAFFIC,
    labels: {
      identity: labelMap(IDENTITY_OPTIONS),
      traffic: labelMap(TRAFFIC_OPTIONS),
      highlight: labelMap(HIGHLIGHT_OPTIONS),
      device: labelMap(DEVICE_FILTER_OPTIONS),
      campaigns: Object.fromEntries(adOptions.campaigns.map((c) => [c.id, c.name])),
      adGroups: Object.fromEntries(adOptions.adGroups.map((g) => [g.id, g.name])),
    },
  });

  const sortable = (label: string, field: AdminPageVisitSortField) => (
    <SortableHeader label={label} href={sortHref(field)} direction={sortDir(field)} />
  );
  const textFilter = (name: string, value: string | undefined, placeholder: string) => (
    <input name={name} defaultValue={value} placeholder={placeholder} style={headerInputStyle} />
  );

  function headerFor(key: PageVisitColumnKey): React.ReactNode {
    switch (key) {
      case "time":
        return (
          <>
            {sortable(`Last active (${marketZoneLabel()})`, "lastActivity")}
            <div style={{ fontSize: 10.5, fontWeight: 400, color: "var(--muted)" }}>{sortable("started", "createdAt")}</div>
          </>
        );
      case "user":
        return sortable("User", "user");
      // Not sortable: these filter Visit.user (a relation); see ListPageVisitsDto's email/phone comments.
      case "email":
        return "Email";
      case "phone":
        return "Mobile";
      // Counted from PageView in a separate groupBy, not a column on Visit, so it can't be ordered on.
      case "pages":
        return "Pages";
      case "device":
        return sortable("Device", "deviceType");
      case "source":
        return sortable("Source", "source");
      case "medium":
        return sortable("Medium", "medium");
      case "utmCampaign":
        return sortable("UTM campaign", "campaign");
      case "campaign":
        return sortable("Campaign", "campaignId");
      case "adGroup":
        return sortable("Ad group", "adGroupId");
      // Google's per-click id: only useful for comparing two rows, not for ordering (see PageVisitDto.gclid).
      case "gclid":
        return "gclid";
      case "landingPath":
        return sortable("Landing path", "landingPath");
      case "ip":
        return sortable("IP", "ip");
      case "city":
        return sortable("City", "city");
      case "region":
        return sortable("Region", "region");
      case "country":
        return sortable("Country", "country");
    }
  }

  function filterFor(key: PageVisitColumnKey): React.ReactNode {
    switch (key) {
      case "email":
        return textFilter("email", email, "name@mail.com");
      case "phone":
        return textFilter("phone", phone, "98765");
      case "pages":
        return textFilter("pagePath", pagePath, "/get-app%");
      case "device":
        return (
          <SelectField name="deviceType" defaultValue={deviceTypeRaw ?? "any"} style={headerSelectStyle}>
            {DEVICE_FILTER_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SelectField>
        );
      case "source":
        return textFilter("source", source, "google");
      case "medium":
        return textFilter("medium", medium, "cpc");
      case "landingPath":
        return textFilter("landingPath", landingPath, adminMarket().id === "us" ? "/austin-tx/… (without /us)" : "/bengaluru/…");
      case "ip":
        return textFilter("ip", ip, "103.21.");
      case "city":
        return textFilter("city", city, "Bengaluru");
      case "region":
        return textFilter("region", region, "Karnataka");
      case "country":
        return textFilter("country", country, "India");
      default:
        return null;
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      {/* Same 1280px container every other admin table uses (Listings included) — this table has
          more columns than any other, but Listings already lives with horizontal scroll at this
          width despite having plenty of its own, so a one-off uncapped exception here wasn't
          actually justified. */}
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px" }}>Page visits</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 8px" }}>
          One row per browser session. {result.total.toLocaleString()} match the current filters. Times and the
          date range are {marketZoneLabel()}.
          {result.avgPageViewsPerSession !== null && (
            <>
              {" "}
              Avg <strong>{result.avgPageViewsPerSession.toFixed(1)}</strong> pages/session in the
              selected date range.
            </>
          )}
        </p>
        <p style={{ fontSize: 12, color: "var(--muted)", margin: "0 0 20px", lineHeight: 1.6 }}>
          Text filters: <Code>text</Code> contains · <Code>text%</Code> starts with · <Code>%text</Code> ends with ·{" "}
          <Code>{"{a, b, c}"}</Code> is any of (exact) · <Code>!</Code> prefix negates (e.g. <Code>!{"{google}"}</Code>,{" "}
          <Code>!spam%</Code>). All case-insensitive. <strong>Pages</strong> matches any page view anywhere in the
          session (not just the landing page) — e.g. <Code>/get-app%</Code> finds every session that tapped or
          dismissed a get-the-app control.
        </p>

        {/* One form around both the range/identity bar and the table, so the per-column filter
            inputs living in the header cells submit together with these — a <form> can't be a
            child of <table>, but inputs inside cells associate with an ancestor form just fine.
            Sorting is the exception: those are plain links (SortableHeader), so clicking a column
            doesn't require pressing Apply. */}
        {summary && <PageVisitSummaryStrip summary={summary} sp={sp} activeHighlight={highlight} timeZone={adminMarket().timeZone} />}
        <form method="get" autoComplete="off">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 12,
              alignItems: "flex-end",
              marginBottom: 12,
              padding: 16,
              border: "1px solid var(--border)",
              borderRadius: 10,
              background: "var(--surface)",
            }}
          >
            {/* These four don't map onto a single column the way the header filters do — a user
                lookup is an autocomplete, identity is a null-vs-not-null question about the user
                column, and the dates bound the range the summary counts above describe. */}
            <Field label="User">
              <UserPicker name="userId" labelName="userLabel" defaultUserId={userId} defaultLabel={userLabel} />
            </Field>

            <Field label="Identity">
              <SelectField name="identity" defaultValue={identity ?? "any"} style={selectStyle}>
                {IDENTITY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </Field>

            {/* Several of each allowed; the ad group list follows the campaigns ticked. */}
            <AdFilterPicker options={adOptions} defaultCampaignIds={campaignId} defaultAdGroupIds={adGroupId} />

            <Field label="Traffic">
              <SelectField name="traffic" defaultValue={traffic} style={selectStyle}>
                {TRAFFIC_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </Field>

            <Field label="View">
              <SelectField name="group" defaultValue={groupMode} style={selectStyle}>
                <option value="session">One row per session</option>
                <option value="user">Group by user</option>
                <option value="user_day">One row per user per day</option>
              </SelectField>
            </Field>

            <Field label="Highlights">
              <SelectField name="highlight" defaultValue={highlight ?? "all"} style={selectStyle}>
                {HIGHLIGHT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </Field>

            <Field label={`Active in range (${marketZoneLabel()})`}>
              <DateRangeFilter basePath="/page-visits" sp={sp} currentFrom={from} currentTo={to}>
                <Field label={`From (${marketZoneLabel()})`}>
                  <input type="date" name="from" defaultValue={from} style={dateInputStyle} />
                </Field>
                <Field label={`To (${marketZoneLabel()})`}>
                  <input type="date" name="to" defaultValue={to} style={dateInputStyle} />
                </Field>
              </DateRangeFilter>
            </Field>

            <button type="submit" style={applyButtonStyle}>
              Apply filters
            </button>
            {/* CLEAR_FILTERS_PARAM + prefetch={false} — see logins/page.tsx's comment on the same
              * link shape, and rememberedFilters.ts's decideFilterAction for the full reasoning.
              * This screen is where the bug was actually observed: a plain bare "/page-visits"
              * href here was indistinguishable, to middleware.ts, from clicking the nav's own
              * "Page visits" tab while already on this screen — which isn't a reset at all. */}
            <Link
              href={`/page-visits?${CLEAR_FILTERS_PARAM}=1`}
              prefetch={false}
              style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)" }}
            >
              Reset
            </Link>
          </div>

          {/* Carried so a header-filter submit doesn't silently drop the active sort (links set
              it, this preserves it) or the chosen page size. Page deliberately isn't carried —
              changing a filter should land back on page 1. */}
          {sort && <input type="hidden" name="sort" value={sort} />}
          {str(sp.limit) && <input type="hidden" name="limit" value={str(sp.limit)} />}
          {str(sp.cols) && <input type="hidden" name="cols" value={str(sp.cols)} />}
          {hiddenFilterParams.map((name) => (
            <input key={name} type="hidden" name={name} value={str(sp[name])} />
          ))}
          {chips.length > 0 && <ActiveFilterChips chips={chips} resetHref={`/page-visits?${CLEAR_FILTERS_PARAM}=1`} />}

          {groupByUser && (
            <p style={{ margin: "0 0 8px", fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
              {groupMode === "user_day"
                ? "One row per logged-in user per day (Indian time, by the day a session started), newest first (sorting by column is off). Each row combines that user's sessions of the day: the first session's source and device, the latest activity and the total pages."
                : "One row per logged-in user, newest activity first (sorting by column is off). Each row combines that user's sessions: it shows the first session's source and device, the latest activity and the total pages."}{" "}
              Visits nobody logged in on stay one row each.
              {result.groupedScanCapped && " This range has more visits than grouping looks at, so the oldest are left out. Narrow the dates to see them."}
            </p>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 12, justifyContent: "space-between" }}>
            <PageVisitLegend />
            <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              {/* A plain link, not next/link: it's a file download, and prefetching it would build the file on hover. */}
              <a
                href={pageVisitsExportHref(sp)}
                download
                title="Every row for these filters as a spreadsheet file (up to 50,000, one row per session). No email, phone, IP or names."
                style={{
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: "var(--text-soft)",
                  padding: "6px 12px",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  background: "var(--surface)",
                  textDecoration: "none",
                  whiteSpace: "nowrap",
                }}
              >
                Export CSV
              </a>
              <ColumnChooser sp={sp} visible={visibleCols} />
            </div>
          </div>
          {/* Its own scroll box (both ways) so the header and the time column can stick: a sticky element only sticks
              inside its nearest scrolling ancestor. The height leaves room for the sticky admin nav. */}
          <div className="pv-table-scroll" style={{ overflowX: "auto", overflowY: "auto", maxHeight: "calc(100vh - 90px)", border: "1px solid var(--border)", borderRadius: 10 }}>
            <table className="pv-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "var(--surface-alt)", textAlign: "left" }}>
                  {shownColumns.map((c) => (
                    <th key={c.key} style={thStyle} className={c.key === "time" ? "pv-sticky-col" : undefined}>
                      {headerFor(c.key)}
                    </th>
                  ))}
                </tr>
                {/* Filter row: one input per filterable column, directly under its own heading. Enter submits (it's a
                    real form). A hidden column's filter is carried as a hidden field below instead. */}
                <tr style={{ background: "var(--surface-alt)" }}>
                  {shownColumns.map((c) => (
                    <th key={c.key} style={filterThStyle} className={c.key === "time" ? "pv-sticky-col" : undefined}>
                      {filterFor(c.key)}
                    </th>
                  ))}
                </tr>
              </thead>
              <PageVisitsTable
                items={result.items}
                columns={shownColumns.map((c) => c.key)}
                traffic={traffic}
                unclassifiedHref={buildTrafficHref(sp, "unclassified")}
                everythingHref={buildTrafficHref(sp, "any")}
              />
            </table>
          </div>
        </form>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          buildHref={(p) => buildPageHref("/page-visits", sp, p)}
          pageSize={limit}
          sp={sp}
        />
      </div>
    </div>
  );
}

/** Same URL with a different Traffic value, keeping every other filter and dropping `page`
 * (a different traffic class has a different row count, so an old page number can be out of
 * range). Used by the empty state's "try Unclassified/Everything" links. */
function buildTrafficHref(sp: SearchParams, traffic: AdminPageVisitTraffic): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (key === "traffic" || key === "page") continue;
    const v = carriedValue(key, value);
    if (v !== undefined) params.set(key, v);
  }
  params.set("traffic", traffic);
  return `/page-visits?${params.toString()}`;
}

function labelMap(options: { value: string; label: string }[]): Record<string, string> {
  return Object.fromEntries(options.map((o) => [o.value, o.label]));
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code
      style={{
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 11,
        background: "var(--surface-alt)",
        border: "1px solid var(--border)",
        borderRadius: 5,
        padding: "1px 5px",
        color: "var(--text)",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </code>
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

const textInputStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "8px 10px",
  fontSize: 13.5,
  background: "var(--surface)",
  color: "var(--text)",
  minWidth: 150,
};

const selectStyle: React.CSSProperties = { ...textInputStyle };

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

const thStyle: React.CSSProperties = { padding: "10px 12px", fontSize: 11.5, fontWeight: 700, color: "var(--muted)", whiteSpace: "nowrap" };

/** The filter row sits tight under the labels it belongs to — less vertical padding than the
 * label row above it, and a bottom border so the two read as one header block rather than the
 * filter inputs looking like a first data row. */
const filterThStyle: React.CSSProperties = {
  padding: "0 8px 8px",
  borderBottom: "1px solid var(--border)",
  verticalAlign: "top",
};

/** Narrower than the standalone filter-bar inputs (textInputStyle's 150px min would force the
 * 14-column table far wider than it already is) — these only need to hold a short prefix. */
const headerInputStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 7,
  padding: "5px 7px",
  fontSize: 12,
  background: "var(--surface)",
  color: "var(--text)",
  width: 110,
  fontWeight: 400,
};

const headerSelectStyle: React.CSSProperties = { ...headerInputStyle, width: 120 };
