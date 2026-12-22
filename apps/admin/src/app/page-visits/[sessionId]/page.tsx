import Link from "next/link";
import { notFound } from "next/navigation";
import type { DeviceType } from "@bhavano/types";
import { requireAdmin } from "@/lib/requireAdmin";
import { fetchSessionTrail } from "@/lib/bff";
import { formatDateTime } from "@/lib/formatDateTime";
import { adminMarket } from "@/lib/market";
import { TrailList } from "@/components/TrailList";

const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  desktop: "Desktop",
  mobile: "Mobile",
  tablet: "Tablet",
  mobile_app: "Mobile App",
};

/** Renders a visit/acquisition source the same way the user-activity page does — e.g.
 * "google · cpc · summer_sale" or "direct". */
function formatSource(source: string | null, medium?: string | null, campaign?: string | null): string {
  return [source ?? "unknown", medium, campaign].filter(Boolean).join(" · ");
}

function formatIpLocation(city: string | null, region: string | null, country: string | null): string | null {
  const parts = [city, region, country].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

export default async function SessionTrailPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const marketId = adminMarket().id;
  const { accessToken } = await requireAdmin();
  const { sessionId } = await params;

  const trail = await fetchSessionTrail(accessToken, sessionId).catch(() => null);
  if (!trail) notFound();

  const { visit, pageViews } = trail;
  const ipLocation = formatIpLocation(visit.ipCity, visit.ipRegion, visit.ipCountry);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <Link href="/page-visits" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to Page visits
        </Link>

        <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 20, marginBottom: 24, background: "var(--surface)" }}>
          <h1 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 8px" }}>
            {visit.userId ? (
              <Link href={`/users/${visit.userId}`} style={{ color: "var(--green)" }}>
                {/* See PageVisitsTable.tsx's matching comment — a deleted account's name/
                    phone/email are nulled out by design, not missing data. */}
                {visit.userDeleted ? "Deleted user" : visit.userName ?? visit.userPhone ?? visit.userEmail ?? visit.userId}
              </Link>
            ) : (
              "Anonymous session"
            )}
          </h1>

          {/* Every account that logged in here, not just the one the Visit row names (which is
              only ever the first — see PageVisitDto.sessionLogins). A second account in the same
              session is usually one person who now has two, which is what makes it worth
              calling out rather than just listing. */}
          {visit.sessionLogins.length > 1 && (
            <div
              style={{
                fontSize: 12.5,
                marginBottom: 8,
                padding: "8px 10px",
                border: "1px solid var(--border)",
                borderRadius: 8,
                background: "var(--surface-alt)",
              }}
            >
              <strong style={{ color: "var(--gold)" }}>
                {visit.sessionLogins.length} accounts logged in during this session
              </strong>
              <span style={{ color: "var(--muted)" }}> — possibly one person with duplicate accounts.</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 6 }}>
                {visit.sessionLogins.map((l) => (
                  <Link key={l.userId} href={`/users/${l.userId}`} style={{ color: "var(--green)", fontWeight: 700 }}>
                    {l.deleted ? "Deleted user" : l.name ?? l.phone ?? l.email ?? l.userId}
                    <span style={{ color: "var(--muted)", fontWeight: 400 }}>
                      {" "}
                      · {l.method} · {formatDateTime(l.createdAt)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
          <div style={{ fontSize: 13.5, color: "var(--text-soft)", marginBottom: 4 }}>
            {formatSource(visit.source, visit.medium, visit.campaign)}
          </div>
          <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
            Started {formatDateTime(visit.createdAt)}
            {visit.deviceType ? ` · ${DEVICE_TYPE_LABELS[visit.deviceType]}` : ""}
            {ipLocation ? ` · ${ipLocation} (from IP, approximate)` : ""}
            {visit.ip ? ` · ${visit.ip}` : ""}
          </div>
        </div>

        <h2 style={{ fontSize: 15, fontWeight: 700, margin: "0 0 4px" }}>
          Page trail — {visit.pageViewCount} {visit.pageViewCount === 1 ? "entry" : "entries"}
        </h2>
        <p style={{ fontSize: 12, color: "var(--muted)", margin: "0 0 16px", lineHeight: 1.6 }}>
          What happened in this session, oldest first. The label on each entry says who caused it; hover over one for
          what it means. Some page opens can be missing, because a page already loaded in the background isn&apos;t
          always reported. Staff using View as user are never recorded here.
          {pageViews.length < visit.pageViewCount && ` Showing the first ${pageViews.length.toLocaleString()}.`}
        </p>

        {pageViews.length === 0 ? (
          <p style={{ color: "var(--muted)", fontSize: 14 }}>No page views recorded for this session.</p>
        ) : (
          <TrailList pageViews={pageViews} marketId={marketId} complete={pageViews.length >= visit.pageViewCount} size="full" />
        )}
      </div>
    </div>
  );
}
