"use client";

import { useState } from "react";
import {
  AUTO_RELEASE_MAX_HOURS,
  AUTO_RELEASE_MIN_HOURS,
  NUDGE_MAX_HOURS,
  NUDGE_MIN_GAP_HOURS,
  unpaidAdReleaseProblem,
  type UnpaidAdReleaseInput,
  type UnpaidAdReleaseSettings,
} from "@bhavano/types/unpaidAdRelease";
import { updateUnpaidAdReleaseAction } from "@/app/actions/admin";

const card = { border: "1px solid var(--border)", borderRadius: 10, padding: 16, background: "var(--surface)" } as const;
const hint = { fontSize: 12, color: "var(--muted)", margin: "0 0 12px" } as const;

export function UnpaidAdReleaseSettingsForm({ initial }: { initial: UnpaidAdReleaseSettings }) {
  const [nudgesEnabled, setNudgesEnabled] = useState(initial.nudgesEnabled);
  const [nudge1, setNudge1] = useState(String(initial.nudge1AfterHours));
  const [nudge2, setNudge2] = useState(String(initial.nudge2AfterHours));
  const [nudge3, setNudge3] = useState(String(initial.nudge3AfterHours));
  const [autoReleaseEnabled, setAutoReleaseEnabled] = useState(initial.autoReleaseEnabled);
  const [releaseAfter, setReleaseAfter] = useState(String(initial.autoReleaseAfterHours));
  const [includePreviewOnly, setIncludePreviewOnly] = useState(initial.autoReleaseIncludePreviewOnly);
  const [releaseFrom, setReleaseFrom] = useState(initial.autoReleaseFrom);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const input: UnpaidAdReleaseInput = {
    nudgesEnabled,
    nudge1AfterHours: Number(nudge1 || "0"),
    nudge2AfterHours: Number(nudge2 || "0"),
    nudge3AfterHours: Number(nudge3 || "0"),
    autoReleaseEnabled,
    autoReleaseAfterHours: Number(releaseAfter || "0"),
    autoReleaseIncludePreviewOnly: includePreviewOnly,
  };
  const problem = unpaidAdReleaseProblem(input);

  async function onSave() {
    setSaving(true);
    setMessage(null);
    const result = await updateUnpaidAdReleaseAction(input);
    setSaving(false);
    if (result.success) {
      setReleaseFrom(result.settings.autoReleaseFrom);
      setMessage({ type: "success", text: "Unpaid ad settings updated." });
    } else {
      setMessage({ type: "error", text: result.error });
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={card}>
        <Toggle label="Send payment nudges" checked={nudgesEnabled} onChange={setNudgesEnabled} />
        <p style={{ ...hint, marginTop: 8 }}>
          Hours after the ad is saved. Sent between 9 am and 9 pm, at least {NUDGE_MIN_GAP_HOURS} hours apart, the last within{" "}
          {NUDGE_MAX_HOURS} hours. A nudge only follows one that reached the seller.
        </p>
        <div style={{ display: "flex", gap: 12 }}>
          <Hours label="First nudge" value={nudge1} onChange={setNudge1} disabled={!nudgesEnabled} />
          <Hours label="Second nudge" value={nudge2} onChange={setNudge2} disabled={!nudgesEnabled} />
          <Hours label="Third nudge" value={nudge3} onChange={setNudge3} disabled={!nudgesEnabled} />
        </div>
      </div>

      <div style={card}>
        <Toggle label="Put unpaid ads live automatically" checked={autoReleaseEnabled} onChange={setAutoReleaseEnabled} />
        <p style={{ ...hint, marginTop: 8 }}>
          An ad still waiting for payment goes live without it after this long ({AUTO_RELEASE_MIN_HOURS} to{" "}
          {AUTO_RELEASE_MAX_HOURS} hours), and the nudges tell the seller the day. Only ads saved after you switch this on are
          released; publish older ones from Listings.
          {autoReleaseEnabled && releaseFrom ? ` On for ads saved since ${new Date(releaseFrom).toLocaleString("en-IN")}.` : ""}
        </p>
        <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
          <Hours label="Goes live after" value={releaseAfter} onChange={setReleaseAfter} disabled={!autoReleaseEnabled} />
        </div>
        <Toggle
          label="Also release ads saved at Preview that the seller never posted"
          checked={includePreviewOnly}
          onChange={setIncludePreviewOnly}
          disabled={!autoReleaseEnabled}
        />
      </div>

      {(problem || message) && (
        <p style={{ fontSize: 13, color: !problem && message?.type === "success" ? "var(--green)" : "var(--danger)", margin: 0 }}>
          {problem ?? message?.text}
        </p>
      )}

      <button
        onClick={onSave}
        disabled={saving || problem !== null}
        style={{
          background: "var(--green-fill)",
          color: "var(--on-green)",
          border: "none",
          borderRadius: 8,
          padding: 13,
          fontSize: 14,
          fontWeight: 700,
          cursor: "pointer",
          opacity: saving || problem !== null ? 0.6 : 1,
        }}
      >
        {saving ? "Saving…" : "Save unpaid ad settings"}
      </button>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", opacity: disabled ? 0.6 : 1 }}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span style={{ fontWeight: 700, fontSize: 14 }}>{label}</span>
    </label>
  );
}

function Hours({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <label style={{ flex: 1, fontSize: 11.5, color: "var(--muted)", fontWeight: 700 }}>
      {label} (hours)
      <input
        type="number"
        min={1}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ""))}
        style={{
          display: "block",
          marginTop: 6,
          width: "100%",
          border: "1px solid var(--border)",
          borderRadius: 9,
          padding: "10px 12px",
          fontSize: 14,
          background: "var(--surface)",
          color: "var(--text)",
          opacity: disabled ? 0.6 : 1,
        }}
      />
    </label>
  );
}
