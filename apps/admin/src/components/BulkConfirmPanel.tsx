"use client";

import type { AdminListingRowDto } from "@bhavano/types";
import { PAYMENT_REMINDER_GAP_HOURS, RECENT_CHECKOUT_MINUTES } from "@bhavano/types/bulkPublish";
import { adsText, cancelStyle, confirmStyle, listStyle, panelStyle } from "@/components/BulkPublishPanel";

/** The confirmation before reminding or deactivating several ads: what happens, and which sellers or ads it leaves alone. The
 * caller runs it. */
export function BulkConfirmPanel({
  action,
  ads,
  leftOut,
  pending,
  onConfirm,
  onCancel,
}: {
  action: "remind" | "deactivate";
  ads: AdminListingRowDto[];
  /** Selected ads this action doesn't apply to. */
  leftOut: number;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const remind = action === "remind";
  const featured = ads.filter((ad) => ad.isBoosted);
  const count = adsText(ads.length);

  return (
    <section aria-label={remind ? "Confirm reminders" : "Confirm deactivating"} style={panelStyle}>
      <h3 style={{ margin: 0, fontSize: 14 }}>{remind ? `Send a payment reminder for ${count}?` : `Deactivate ${count}?`}</h3>
      {remind ? (
        <ul style={listStyle}>
          <li>Each seller gets their next reminder now, by app, email or WhatsApp. Each of the three goes only once.</li>
          <li>
            Skipped: sellers reminded in the last {PAYMENT_REMINDER_GAP_HOURS} hours, who opened payment in the last{" "}
            {RECENT_CHECKOUT_MINUTES} minutes, or who have posted another ad since.
          </li>
        </ul>
      ) : (
        <ul style={listStyle}>
          <li>Buyers won&apos;t find them in search and can&apos;t contact the owner. Each ad&apos;s own page stays up, marked Deactivated.</li>
          <li>Each owner gets a note in the ad&apos;s thread, and can make the ad active again. To keep an ad down, flag it instead.</li>
        </ul>
      )}
      {!remind && featured.length > 0 && (
        <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--gold)" }}>
          Featured now, so its days keep running while it is off: {featured.map((ad) => ad.title).join(", ")}
        </p>
      )}
      {leftOut > 0 && (
        <p style={{ margin: 0, fontSize: 13, color: "var(--text-soft)" }}>
          Left out: {adsText(leftOut)} {remind ? "not waiting for payment, or already sent all three" : "already sold, rented or deactivated"}
        </p>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          disabled={pending}
          onClick={onConfirm}
          style={remind ? confirmStyle : { ...confirmStyle, background: "none", color: "var(--danger)", border: "1px solid var(--danger)" }}
        >
          {remind ? (pending ? "Sending…" : `Remind ${count}`) : pending ? "Deactivating…" : `Deactivate ${count}`}
        </button>
        <button type="button" disabled={pending} onClick={onCancel} style={cancelStyle}>
          Cancel
        </button>
      </div>
    </section>
  );
}
