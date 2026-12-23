import type { ApplePriceRow, ApplePrices } from "@bhavano/types/applePrices";

const cell = { padding: "8px 10px 8px 0", fontSize: 13, verticalAlign: "top" } as const;
const button = {
  background: "var(--surface)",
  color: "var(--text)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: "8px 12px",
  fontSize: 13,
  fontWeight: 700,
  cursor: "pointer",
} as const;

/** What the iPhone app charges for the platform fee. Apple keeps those prices, and only allows certain amounts. */
export function ApplePricesPanel({
  prices,
  error,
  busy,
  unsaved,
  currency,
  labels,
  onCheck,
  checkDisabled,
  onUpdate,
}: {
  prices: ApplePrices | null;
  error: string | null;
  busy: boolean;
  unsaved: boolean;
  currency: string;
  labels: { property: string; middle: string };
  onCheck: () => void;
  checkDisabled: boolean;
  onUpdate: (productId?: string) => void;
}) {
  const money = (value: number | null) => (value === null ? "–" : `${currency}${value}`);
  const different = prices?.rows.filter((row) => row.state === "different") ?? [];
  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, background: "var(--surface)" }}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>iPhone prices</div>
      <p style={{ fontSize: 12, color: "var(--muted)", margin: "0 0 12px" }}>
        The iPhone app charges the price kept at Apple. Saving a new fee sends the nearest price Apple allows, for the fee alone and for the
        fee sold with Featured. Apple does not let a price increase be undone once it takes effect, only changed again.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button type="button" style={button} disabled={busy || checkDisabled} onClick={onCheck}>
          {busy ? "Asking Apple…" : unsaved ? "Preview iPhone prices for this fee" : "Check iPhone prices"}
        </button>
        {different.length > 0 && !unsaved && (
          <button type="button" style={button} disabled={busy} onClick={() => onUpdate()}>
            Update all {different.length} at Apple
          </button>
        )}
      </div>
      {error && <p style={{ fontSize: 13, color: "var(--danger)", margin: "12px 0 0" }}>{error}</p>}
      {prices && !prices.configured && (
        <p style={{ fontSize: 13, margin: "12px 0 0" }}>
          This server has no App Store Connect key, so iPhone prices must be changed by hand in App Store Connect.
        </p>
      )}
      {prices && prices.rows.length > 0 && (
        <div style={{ overflowX: "auto", marginTop: 12 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ textAlign: "left", color: "var(--muted)" }}>
                {["Product", "At Apple now", "From this fee", "Apple's nearest", ""].map((title) => (
                  <th key={title} style={{ ...cell, fontSize: 11.5 }}>
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {prices.rows.map((row) => (
                <tr key={row.productId} style={{ borderTop: "1px solid var(--border)" }}>
                  <td style={cell}>
                    <div>{row.boostDays ? `Fee + Featured, ${row.boostDays} days` : "Platform fee"}</div>
                    <div style={{ fontSize: 11.5, color: "var(--muted)" }}>{row.tier === "property" ? labels.property : labels.middle}</div>
                    {row.onSale === false && (
                      <div style={{ fontSize: 11.5, color: "var(--danger)" }}>Not on sale in this country at Apple</div>
                    )}
                  </td>
                  <td style={cell}>{money(row.current)}</td>
                  <td style={cell}>{money(row.wanted)}</td>
                  <td style={cell}>{money(row.target)}</td>
                  <td style={cell}>
                    <RowState row={row} canUpdate={!unsaved} busy={busy} onUpdate={() => onUpdate(row.productId)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function RowState({ row, canUpdate, busy, onUpdate }: { row: ApplePriceRow; canUpdate: boolean; busy: boolean; onUpdate: () => void }) {
  if (row.state === "no_fee") return <span style={{ color: "var(--muted)" }}>No fee, not used</span>;
  if (row.state === "same") return <span style={{ color: "var(--green)" }}>{row.note ?? "Matches"}</span>;
  return (
    <div>
      {row.note && <div style={{ color: "var(--danger)", fontSize: 12, marginBottom: 6 }}>{row.note}</div>}
      {row.state === "different" &&
        (canUpdate ? (
          <button type="button" style={{ ...button, padding: "5px 10px", fontSize: 12 }} disabled={busy} onClick={onUpdate}>
            Update
          </button>
        ) : (
          <span>Changes when saved</span>
        ))}
    </div>
  );
}
