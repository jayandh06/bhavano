"use client";

import { useState } from "react";
import { RECENT_CHECKOUT_MINUTES, summarizeBulkPublish, type BulkPublishCheckItemDto } from "@bhavano/types/bulkPublish";
import { formatMoney } from "@bhavano/types/market";
import { adminMarket } from "@/lib/market";

export const adsText = (n: number) => `${n} ${n === 1 ? "ad" : "ads"}`;

/** The confirmation before publishing several unpaid ads: what goes live, what it waives and what is left out. The caller runs
 * the publish. */
export function BulkPublishPanel({
  items,
  alreadyLive,
  pending,
  onConfirm,
  onCancel,
}: {
  items: BulkPublishCheckItemDto[];
  /** Selected ads that were live to begin with, so were never checked. */
  alreadyLive: number;
  pending: boolean;
  onConfirm: (includePreviewOnly: boolean) => void;
  onCancel: () => void;
}) {
  const [includePreview, setIncludePreview] = useState(false);
  const summary = summarizeBulkPublish(items, includePreview);
  const count = summary.publishing.length;
  const kinds = [
    summary.payment > 0 && `${summary.payment} payment pending`,
    summary.preview > 0 && `${summary.preview} saved at Preview`,
    summary.scheduled > 0 && `${summary.scheduled} scheduled, going live early`,
  ].filter(Boolean);

  return (
    <section aria-label="Confirm publishing" style={panelStyle}>
      <h3 style={{ margin: 0, fontSize: 14 }}>
        {count > 0 ? `Publish ${adsText(count)} without payment?` : "None of these ads can be published as selected"}
      </h3>
      {count > 0 && (
        <ul style={listStyle}>
          <li>{kinds.join(", ")}</li>
          <li>
            Platform fee waived: <strong>{formatMoney(adminMarket().id, summary.feeWaived)}</strong>
          </li>
          <li>Each owner gets the &quot;ad is live&quot; message and a note in the ad&apos;s thread. Matching buyers are alerted.</li>
          {summary.skipsFacebook && <li>These ads won&apos;t be posted to the Facebook Page, because there are more than 5.</li>}
        </ul>
      )}
      {summary.previewSelected > 0 && (
        <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13 }}>
          <input
            type="checkbox"
            checked={includePreview}
            disabled={pending}
            onChange={(e) => setIncludePreview(e.target.checked)}
            // The table sits inside the filter form, which Enter would submit.
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          />
          <span>
            Include {adsText(summary.previewSelected)} the seller never posted{" "}
            <span style={{ color: "var(--muted)" }}>(only saved at Preview)</span>
          </span>
        </label>
      )}
      {summary.checkoutOpenedRecently.length > 0 && (
        <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--gold)" }}>
          The seller opened payment in the last {RECENT_CHECKOUT_MINUTES} minutes and may still pay:{" "}
          {summary.checkoutOpenedRecently.map((i) => i.title).join(", ")}. If they pay after you publish, they are still charged.
        </p>
      )}
      {(summary.skipped.length > 0 || alreadyLive > 0) && (
        <div style={{ fontSize: 13, color: "var(--text-soft)" }}>
          Left out:
          <ul style={listStyle}>
            {summary.skipped.map((i) => (
              <li key={i.listingId}>
                {i.title}: {i.skipReason}
              </li>
            ))}
            {alreadyLive > 0 && <li>{adsText(alreadyLive)} already live</li>}
          </ul>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {count > 0 && (
          <button type="button" disabled={pending} onClick={() => onConfirm(includePreview)} style={confirmStyle}>
            {pending ? "Publishing…" : `Publish ${adsText(count)}`}
          </button>
        )}
        <button type="button" disabled={pending} onClick={onCancel} style={cancelStyle}>
          {count > 0 ? "Cancel" : "Close"}
        </button>
      </div>
    </section>
  );
}

export const panelStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 10,
  marginBottom: 12,
  padding: "14px 16px",
  border: "1px solid var(--border)",
  borderRadius: 10,
  background: "var(--surface)",
  maxWidth: 640,
};
export const listStyle: React.CSSProperties = { margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6 };
const buttonStyle: React.CSSProperties = { borderRadius: 8, padding: "8px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer" };
export const confirmStyle: React.CSSProperties = { ...buttonStyle, background: "var(--green-fill)", color: "var(--on-green)", border: "none" };
export const cancelStyle: React.CSSProperties = { ...buttonStyle, background: "none", color: "var(--text)", border: "1px solid var(--border)" };
