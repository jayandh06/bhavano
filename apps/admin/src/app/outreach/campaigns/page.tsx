import Link from "next/link";
import { requireAdmin } from "@/lib/requireAdmin";
import { fetchCampaigns, fetchCities, fetchOutreachContactCategories } from "@/lib/bff";
import { describeAudience } from "@/lib/campaignAudience";
import { buildPageHref, parsePage, parsePageSize, str, type SearchParams } from "@/lib/searchParams";
import { Pagination } from "@/components/Pagination";
import { CampaignControls } from "@/components/CampaignControls";
import { NewCampaignForm } from "@/components/NewCampaignForm";
import { EditCampaignForm } from "@/components/EditCampaignForm";
import { formatDateTime } from "@/lib/formatDateTime";

const STATUS_COLORS: Record<string, string> = {
  draft: "var(--muted)",
  scheduled: "var(--text-soft)",
  running: "var(--green)",
  paused: "var(--danger)",
  completed: "var(--muted)",
};

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;
  const currentPage = parsePage(str(sp.page));
  const limit = parsePageSize(str(sp.limit));

  const [result, categories, cities] = await Promise.all([
    fetchCampaigns(accessToken, { offset: (currentPage - 1) * limit, limit }),
    fetchOutreachContactCategories(accessToken),
    fetchCities(undefined, true),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / limit));

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>Campaigns</h1>
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 8px" }}>
          Promotional SMS/WhatsApp to outreach contacts.{" "}
          <Link href="/outreach/contacts" style={{ color: "var(--green)", fontWeight: 700 }}>
            Contacts →
          </Link>{" "}
          <Link href="/outreach/scrapes" style={{ color: "var(--green)", fontWeight: 700 }}>
            Scrape history →
          </Link>
        </p>
        <p
          style={{
            fontSize: 12.5,
            color: "var(--muted)",
            margin: "0 0 20px",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "10px 12px",
            background: "var(--surface)",
          }}
        >
          New campaigns start in <strong>dry run</strong> — the runner records what it would have
          sent without contacting anyone. Turn that off (and set <code>MSG91_MARKETING_ENABLED=true</code>{" "}
          on the BFF) only once a preview looks right. Activating an SMS/WhatsApp campaign requires
          a DLT template id and an opt-out instruction in the body.
        </p>

        <NewCampaignForm categories={categories} cities={cities} />

        <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 20 }}>
          {result.total.toLocaleString()} campaign{result.total === 1 ? "" : "s"}
        </p>

        {result.items.length === 0 ? (
          <p style={{ color: "var(--muted)", fontSize: 14, marginTop: 24 }}>No campaigns yet.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
            {result.items.map((campaign) => (
              <div
                key={campaign.id}
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  padding: 14,
                  background: "var(--surface)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{campaign.name}</span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: STATUS_COLORS[campaign.status] ?? "var(--muted)",
                          border: `1px solid ${STATUS_COLORS[campaign.status] ?? "var(--border)"}`,
                          borderRadius: 6,
                          padding: "2px 8px",
                        }}
                      >
                        {campaign.status}
                      </span>
                      <span style={{ fontSize: 11, color: "var(--muted)" }}>{campaign.channel}</span>
                      {campaign.dryRun && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: "var(--danger)",
                            border: "1px solid var(--danger)",
                            borderRadius: 6,
                            padding: "2px 8px",
                          }}
                        >
                          dry run
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 12.5,
                        color: "var(--muted)",
                        marginTop: 6,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      {campaign.bodyTemplate}
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 6 }}>
                      Audience: {describeAudience(campaign.audienceFilter, cities)}
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 6 }}>
                      {`sent ${campaign.stats.sent} · failed ${campaign.stats.failed} · suppressed ${campaign.stats.suppressed}`}
                      {campaign.lastRunAt && ` · last run ${formatDateTime(campaign.lastRunAt)}`}
                      {campaign.cadenceCron ? ` · repeats (${campaign.cadenceCron})` : " · one-shot"}
                    </div>
                    <Link
                      href={`/outreach/sends?campaignId=${campaign.id}`}
                      style={{ fontSize: 12, fontWeight: 700, color: "var(--green)", marginTop: 6, display: "inline-block" }}
                    >
                      View send history →
                    </Link>
                  </div>
                  <CampaignControls campaign={campaign} />
                </div>
                <EditCampaignForm campaign={campaign} categories={categories} cities={cities} />
              </div>
            ))}
          </div>
        )}

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          buildHref={(p) => buildPageHref("/outreach/campaigns", sp, p)}
          pageSize={limit}
          sp={sp}
        />
      </div>
    </div>
  );
}
