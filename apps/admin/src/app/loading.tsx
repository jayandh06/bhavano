/** Shown the moment any admin screen is requested, while its server component waits on the BFF.
 * Every filter change, sort, page link and nav tab here is a full page load, and without this the
 * old page sat frozen until the slowest backend call answered (see
 * docs/plans/admin-slow-load-investigation.md). The nav lives in the root layout, so it paints
 * along with this. Server component, no client JS. */
export default function Loading() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }} aria-busy="true" aria-live="polite">
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <span className="admin-loading-sr">Loading…</span>
        <div className="admin-skeleton" style={{ width: 220, height: 24, marginBottom: 24 }} />
        <div className="admin-skeleton" style={{ height: 76, marginBottom: 20, borderRadius: 10 }} />
        <div style={{ border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", padding: 16 }}>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="admin-skeleton" style={{ height: 18, margin: i === 0 ? "0 0 18px" : "14px 0" }} />
          ))}
        </div>
      </div>
    </div>
  );
}
