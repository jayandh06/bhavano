"use client";

import { useState } from "react";
import type { ApplePrices } from "@bhavano/types/applePrices";
import type { PlatformFeeSettings } from "@bhavano/types/platformFeePricing";
import { getMarket, type MarketId } from "@bhavano/types/market";
import { tierLabels } from "@/lib/priceTiers";
import { checkApplePricesAction, updateApplePricesAction, updatePlatformFeeAction, type ApplePricesResult } from "@/app/actions/admin";
import { ApplePricesPanel } from "@/components/ApplePricesPanel";

export function PlatformFeeSettingsForm({ initial, marketId }: { initial: PlatformFeeSettings; marketId: MarketId }) {
  const currency = getMarket(marketId).currencySymbol;
  const labels = tierLabels(marketId);
  const [propertyListingFee, setPropertyListingFee] = useState(String(initial.propertyListingFee));
  const [coworkingPgStorageListingFee, setCoworkingPgStorageListingFee] = useState(
    String(initial.coworkingPgStorageListingFee),
  );
  const [furnitureInteriorsListingFee, setFurnitureInteriorsListingFee] = useState(
    String(initial.furnitureInteriorsListingFee),
  );
  const [allowLivePublishWithPendingPayment, setAllowLivePublishWithPendingPayment] = useState(
    initial.allowLivePublishWithPendingPayment ?? false,
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // The fees as saved: Apple gets these, never what is only typed.
  const [saved, setSaved] = useState({ property: initial.propertyListingFee, other: initial.coworkingPgStorageListingFee });
  const [prices, setPrices] = useState<ApplePrices | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [pricesBusy, setPricesBusy] = useState(false);

  const parsed: PlatformFeeSettings = {
    propertyListingFee: Number(propertyListingFee || "0"),
    coworkingPgStorageListingFee: Number(coworkingPgStorageListingFee || "0"),
    furnitureInteriorsListingFee: Number(furnitureInteriorsListingFee || "0"),
    allowLivePublishWithPendingPayment,
  };
  const feeAmountsValid = [parsed.propertyListingFee, parsed.coworkingPgStorageListingFee, parsed.furnitureInteriorsListingFee].every(
    (n) => Number.isInteger(n) && n >= 0,
  );

  const feesUnsaved = parsed.propertyListingFee !== saved.property || parsed.coworkingPgStorageListingFee !== saved.other;

  async function withApple(run: () => Promise<ApplePricesResult>) {
    setPricesBusy(true);
    setPriceError(null);
    const result = await run();
    setPricesBusy(false);
    if (result.success) setPrices(result.prices);
    else setPriceError(result.error);
  }

  async function onSave() {
    setSaving(true);
    setMessage(null);
    const result = await updatePlatformFeeAction(parsed);
    setSaving(false);
    setMessage(
      result.success ? { type: "success", text: "Platform fee updated." } : { type: "error", text: result.error },
    );
    if (!result.success || !feesUnsaved) return;
    setSaved({ property: parsed.propertyListingFee, other: parsed.coworkingPgStorageListingFee });
    await withApple(() => updateApplePricesAction());
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, background: "var(--surface)" }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{labels.property}</div>
        <p style={{ fontSize: 12, color: "var(--muted)", margin: "0 0 12px" }}>
          Mandatory at publish checkout when greater than {currency}0. Set to {currency}0 to hide the fee for this tier.
        </p>
        <div style={{ display: "flex", gap: 12 }}>
          <Field label={`Platform fee (${currency})`} value={propertyListingFee} onChange={setPropertyListingFee} />
        </div>
      </div>

      <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, background: "var(--surface)" }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>{labels.middle}</div>
        <div style={{ display: "flex", gap: 12 }}>
          <Field
            label={`Platform fee (${currency})`}
            value={coworkingPgStorageListingFee}
            onChange={setCoworkingPgStorageListingFee}
          />
        </div>
      </div>

      {labels.furniture && (
        <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, background: "var(--surface)" }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>{labels.furniture}</div>
          <div style={{ display: "flex", gap: 12 }}>
            <Field
              label={`Platform fee (${currency})`}
              value={furnitureInteriorsListingFee}
              onChange={setFurnitureInteriorsListingFee}
            />
          </div>
        </div>
      )}

      <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, background: "var(--surface)" }}>
        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={allowLivePublishWithPendingPayment}
            onChange={(e) => setAllowLivePublishWithPendingPayment(e.target.checked)}
            style={{ marginTop: 3 }}
          />
          <span>
            <span style={{ fontWeight: 700, fontSize: 14, display: "block" }}>
              Allow live publish even when payment is pending
            </span>
            <span style={{ fontSize: 12.5, color: "var(--muted)" }}>
              When checked, new ads go live immediately even if a platform fee is set or the
              advertiser selected Boost / Instant Alerts — the checkout gate is skipped. Existing
              unpaid drafts stay in pending checkout (use force-publish per listing, or collect
              payment as usual). Turn off to restore mandatory pay-before-live.
            </span>
          </span>
        </label>
      </div>

      {message && (
        <p style={{ fontSize: 13, color: message.type === "success" ? "var(--green)" : "var(--danger)", margin: 0 }}>
          {message.text}
        </p>
      )}

      <button
        onClick={onSave}
        disabled={saving || pricesBusy || !feeAmountsValid}
        style={{
          background: "var(--green-fill)",
          color: "var(--on-green)",
          border: "none",
          borderRadius: 8,
          padding: 13,
          fontSize: 14,
          fontWeight: 700,
          cursor: "pointer",
          opacity: saving || !feeAmountsValid ? 0.6 : 1,
        }}
      >
        {saving ? "Saving…" : "Save platform fee"}
      </button>

      <ApplePricesPanel
        prices={prices}
        error={priceError}
        busy={pricesBusy}
        unsaved={feesUnsaved}
        currency={currency}
        labels={labels}
        onCheck={() =>
          withApple(() =>
            checkApplePricesAction({ property: parsed.propertyListingFee, other: parsed.coworkingPgStorageListingFee }),
          )
        }
        checkDisabled={saving || !feeAmountsValid}
        onUpdate={(productId) => withApple(() => updateApplePricesAction(productId))}
      />
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div style={{ flex: 1 }}>
      <label style={{ display: "block", fontSize: 11.5, color: "var(--muted)", marginBottom: 6, fontWeight: 700 }}>
        {label}
      </label>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ""))}
        style={{
          width: "100%",
          border: "1px solid var(--border)",
          borderRadius: 9,
          padding: "10px 12px",
          fontSize: 14,
          outline: "none",
          background: "var(--surface)",
          color: "var(--text)",
        }}
      />
    </div>
  );
}
