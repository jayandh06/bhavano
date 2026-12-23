import { requireAdmin } from "@/lib/requireAdmin";
import { fetchCallbackRequestAdmin } from "@/lib/bff";
import { CallbackRequestSettingsForm } from "@/components/CallbackRequestSettingsForm";
import { FullPageLink } from "@/components/FullPageLink";

const cell = { padding: "8px 12px", borderBottom: "1px solid var(--border)", textAlign: "right" } as const;
const KIND_LABELS = { pg: "PG", rent: "Rent and lease", sell: "Sell" } as const;

export default async function CallbackRequestSettingsPage() {
  const { accessToken } = await requireAdmin();
  const { settings, stats } = await fetchCallbackRequestAdmin(accessToken);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          &larr; Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>Callback requests</h1>
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 24px", maxWidth: 680 }}>
          Adds &ldquo;Request a callback&rdquo; to ads on the India website. A seeker leaves a name and a number confirmed by a code, without an account, and the owner
          gets it free by app notification and WhatsApp and in My listings. Each request costs a code and a WhatsApp message. See docs/plans/callback-requests.md.
        </p>
        <CallbackRequestSettingsForm initial={settings} />
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: "28px 0 8px" }}>Last 30 days</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", fontSize: 13.5, background: "var(--surface)", border: "1px solid var(--border)" }}>
            <thead>
              <tr>
                {["Ad type", "Form sent", "Number confirmed", "Opened by owner", "Owner called or messaged"].map((h, i) => (
                  <th key={h} scope="col" style={{ ...cell, textAlign: i === 0 ? "left" : "right", color: "var(--muted)", fontWeight: 700 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.map((s) => (
                <tr key={s.kind}>
                  <th scope="row" style={{ ...cell, textAlign: "left", fontWeight: 700 }}>{KIND_LABELS[s.kind]}</th>
                  <td style={cell}>{s.codesSent}</td>
                  <td style={cell}>{s.confirmed}</td>
                  <td style={cell}>{s.opened}</td>
                  <td style={cell}>{s.contacted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 12.5, color: "var(--muted)", maxWidth: 680 }}>
          Forms that were never confirmed are deleted after 7 days, so &ldquo;Form sent&rdquo; is complete only for the last week. &ldquo;Called or messaged&rdquo; means the
          owner tapped Call or WhatsApp in My listings; a call made straight from a notification is not counted.
        </p>
      </div>
    </div>
  );
}
