import { BUILDER_SELLS_LABELS } from "@bhavano/types/builderLead";
import { requireAdmin } from "@/lib/requireAdmin";
import { fetchAdminBuilderLeads } from "@/lib/bff";
import { buildPageHref, parsePage, parsePageSize, str, type SearchParams } from "@/lib/searchParams";
import { formatDateTime, marketZoneLabel } from "@/lib/formatDateTime";
import { FullPageLink } from "@/components/FullPageLink";
import { Pagination } from "@/components/Pagination";

/** Builders who answered our invitation on the /builders page, newest first (docs/plans/builder-project-ads.md). */
export default async function BuilderLeadsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;
  const currentPage = parsePage(str(sp.page));
  const limit = parsePageSize(str(sp.limit));
  const { items, total } = await fetchAdminBuilderLeads(accessToken, { offset: (currentPage - 1) * limit, limit });

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px" }}>Builder responses</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 20px" }}>
          {total.toLocaleString()} response{total === 1 ? "" : "s"}. Times are {marketZoneLabel()}. Responses are deleted after 12 months.
        </p>

        <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", color: "var(--muted)", fontSize: 11.5 }}>
                <th style={cell}>Received</th>
                <th style={cell}>Company</th>
                <th style={cell}>City</th>
                <th style={cell}>Contact</th>
                <th style={cell}>Project</th>
                <th style={{ ...cell, minWidth: 260 }}>Message</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>
                    No builder has responded yet.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} style={{ borderTop: "1px solid var(--border)", verticalAlign: "top" }}>
                    <td style={cell}>{formatDateTime(row.createdAt)}</td>
                    <td style={cell}>
                      <strong>{row.company}</strong>
                      {/* Shown as text, not a link: a stranger typed it. */}
                      {row.companyWebsite && <div style={{ fontSize: 11, color: "var(--muted)", wordBreak: "break-all" }}>{row.companyWebsite}</div>}
                    </td>
                    <td style={cell}>{row.city}</td>
                    <td style={cell}>
                      {row.contactName}
                      <div>
                        <a href={`mailto:${row.email}`} style={{ color: "var(--text)" }}>
                          {row.email}
                        </a>
                      </div>
                      <div>
                        <a href={`tel:+91${row.phone}`} style={{ color: "var(--text)" }}>
                          {row.phone}
                        </a>
                      </div>
                    </td>
                    <td style={cell}>
                      {row.projectName ?? "—"}
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>{BUILDER_SELLS_LABELS[row.sells]}</div>
                    </td>
                    <td style={{ ...cell, whiteSpace: "pre-wrap" }}>{row.message ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={Math.max(1, Math.ceil(total / limit))}
          buildHref={(p) => buildPageHref("/builder-leads", sp, p)}
          pageSize={limit}
          sp={sp}
        />
      </div>
    </div>
  );
}

const cell: React.CSSProperties = { padding: "10px 12px" };
