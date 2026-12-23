"use client";

import { useState } from "react";
import type { CallbackKind, CallbackRequestSettingsDto } from "@bhavano/types/callbackRequest";
import { updateCallbackRequestSettingsAction } from "@/app/actions/admin";

const OPTIONS: { kind: CallbackKind; title: string; body: string }[] = [
  { kind: "pg", title: "PG ads", body: "Also asks for the sharing type and move-in date (optional)." },
  { kind: "rent", title: "Rent and lease ads", body: "Homes, commercial, coworking and storage. Also asks for the move-in date (optional)." },
  { kind: "sell", title: "Sale ads", body: "Also asks when they plan to buy (optional)." },
];

export function CallbackRequestSettingsForm({ initial }: { initial: CallbackRequestSettingsDto }) {
  const [settings, setSettings] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSave() {
    setSaving(true);
    setMessage(null);
    const result = await updateCallbackRequestSettingsAction(settings);
    setSaving(false);
    setMessage(result.success ? { ok: true, text: "Saved. Ad pages change within a minute." } : { ok: false, text: result.error });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, background: "var(--surface)", display: "flex", flexDirection: "column", gap: 14 }}>
        {OPTIONS.map((o) => (
          <label key={o.kind} style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer" }}>
            <input type="checkbox" checked={settings[o.kind]} onChange={(e) => setSettings({ ...settings, [o.kind]: e.target.checked })} style={{ marginTop: 3 }} />
            <span>
              <span style={{ display: "block", fontSize: 13.5, fontWeight: 700 }}>{o.title}</span>
              <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>{o.body}</span>
            </span>
          </label>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button
          onClick={onSave}
          disabled={saving}
          style={{ background: "var(--green-fill)", color: "var(--on-green)", border: "none", borderRadius: 8, padding: "10px 16px", fontSize: 13.5, fontWeight: 700, cursor: saving ? "default" : "pointer", opacity: saving ? 0.6 : 1 }}
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {message && <span style={{ fontSize: 13, color: message.ok ? "var(--green)" : "var(--danger)" }}>{message.text}</span>}
      </div>
    </div>
  );
}
