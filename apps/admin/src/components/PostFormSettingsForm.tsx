"use client";

import { useState } from "react";
import type { PostFormSettings } from "@/lib/bff";
import { updatePostFormSettingsAction } from "@/app/actions/admin";

/** Mirrors UpdatePostFormSettingsDto's bounds, so an out-of-range value is caught here rather than as a 400 from the BFF. */
const MIN = 0;
const MAX = 100;
const PRESETS = [0, 10, 25, 50, 100];

function parsePercent(value: string): number | null {
  const n = Number(value);
  return value !== "" && Number.isInteger(n) && n >= MIN && n <= MAX ? n : null;
}

/** What visitors actually get. The guided share is taken from the opposite end of the 0-99 range, so it eats into the original
 * form first and the redesigned one last (see resolvePostFormVariant in apps/web/src/lib/postFormVariant.ts). */
function split({ v2Percent, guidedPercent }: Pick<PostFormSettings, "v2Percent" | "guidedPercent">) {
  const v2 = Math.min(v2Percent, 100 - guidedPercent);
  return { guided: guidedPercent, v2, v1: 100 - guidedPercent - v2 };
}

export function PostFormSettingsForm({ initial }: { initial: PostFormSettings }) {
  const [v2, setV2] = useState(String(initial.v2Percent));
  const [guided, setGuided] = useState(String(initial.guidedPercent));
  const [appGuided, setAppGuided] = useState(String(initial.appGuidedPercent));
  const [mapMove, setMapMove] = useState(String(initial.mapMovePercent ?? 0));
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const v2Percent = parsePercent(v2);
  const guidedPercent = parsePercent(guided);
  const appGuidedPercent = parsePercent(appGuided);
  const mapMovePercent = parsePercent(mapMove);
  const next =
    v2Percent === null || guidedPercent === null || appGuidedPercent === null || mapMovePercent === null
      ? null
      : { v2Percent, guidedPercent, appGuidedPercent, mapMovePercent };
  const changed =
    next !== null &&
    (next.v2Percent !== saved.v2Percent ||
      next.guidedPercent !== saved.guidedPercent ||
      next.appGuidedPercent !== saved.appGuidedPercent ||
      next.mapMovePercent !== (saved.mapMovePercent ?? 0));
  const shares = next && split(next);

  async function onSave() {
    if (!next) return;
    setSaving(true);
    setMessage(null);
    const result = await updatePostFormSettingsAction(next);
    setSaving(false);
    if (result.success) {
      setSaved(next);
      setMessage({ type: "success", text: "Saved. The website picks the change up within about 30 seconds, the apps the next time Post ad is opened." });
    } else {
      setMessage({ type: "error", text: result.error });
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 760 }}>
      <PercentCard
        title="Share of visitors who get the guided questions"
        value={guided}
        onChange={setGuided}
        live={saved.guidedPercent}
        note="One question at a time, with the ad filling in beside it (a tap away on phones). 0 switches it off for everyone, with no deploy."
      />
      <PercentCard
        title="Share of visitors who get the redesigned form"
        value={v2}
        onChange={setV2}
        live={saved.v2Percent}
        note="The long form with the location search and photos near the top. Everyone left over gets the original form."
      />

      {shares && (
        <p style={{ fontSize: 13, color: "var(--text)", margin: 0 }}>
          Website visitors will get: <strong>guided {shares.guided}%</strong>, <strong>redesigned {shares.v2}%</strong>,{" "}
          <strong>original {shares.v1}%</strong>.
        </p>
      )}
      <p style={{ fontSize: 12.5, color: "var(--muted)", margin: 0 }}>
        Each visitor has a fixed place in the 0&ndash;99 range, so changing a share moves only the visitors it has to. To compare versions, open
        the{" "}
        <a href="/post-funnel?country=india" style={{ color: "var(--green)", fontWeight: 700 }}>
          Post-ad funnel
        </a>{" "}
        with Country set to India and use <em>Form version</em>.
      </p>

      <PercentCard
        title="Location step: share of visitors who move the map, not the pin"
        value={mapMove}
        onChange={setMapMove}
        live={saved.mapMovePercent ?? 0}
        note="Website, guided questions and redesigned form. Everyone else taps or drags a pin. Compare them with Location step in the Post-ad funnel."
      />

      <PercentCard
        title="Apps: share of installs that get the guided questions"
        value={appGuided}
        onChange={setAppGuided}
        live={saved.appGuidedPercent}
        note="Android and iPhone, version 1.7.0 and later. Everyone else keeps the app's own form. 0 switches it off with no store release."
      />

      {message && (
        <p style={{ fontSize: 13, color: message.type === "success" ? "var(--green)" : "var(--danger)", margin: 0 }}>{message.text}</p>
      )}

      <button
        onClick={onSave}
        disabled={saving || !changed}
        style={{
          background: "var(--green-fill)",
          color: "var(--on-green)",
          border: "none",
          borderRadius: 8,
          padding: 13,
          fontSize: 14,
          fontWeight: 700,
          cursor: saving || !changed ? "default" : "pointer",
          opacity: saving || !changed ? 0.6 : 1,
        }}
      >
        {saving ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
}

function PercentCard({
  title,
  value,
  onChange,
  live,
  note,
}: {
  title: string;
  value: string;
  onChange: (value: string) => void;
  live: number;
  note: string;
}) {
  const parsed = Number(value);
  return (
    <div
      style={{
        border: "1px solid var(--border)",
        borderRadius: 10,
        padding: 16,
        background: "var(--surface)",
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
        <label style={{ minWidth: 180, fontSize: 11.5, color: "var(--muted)", fontWeight: 700 }}>
          Percent of visitors (0 to 100)
          <input
            type="number"
            min={MIN}
            max={MAX}
            value={value}
            aria-label={title}
            onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ""))}
            style={{
              display: "block",
              marginTop: 6,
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
        </label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange(String(p))}
              style={{
                border: "1px solid var(--border)",
                borderRadius: 8,
                padding: "9px 12px",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                background: value !== "" && parsed === p ? "var(--green-fill)" : "var(--surface)",
                color: value !== "" && parsed === p ? "var(--on-green)" : "var(--text)",
              }}
            >
              {p}%
            </button>
          ))}
        </div>
      </div>
      <p style={{ fontSize: 12.5, color: "var(--muted)", margin: 0 }}>
        Now live: <strong style={{ color: "var(--text)" }}>{live}%</strong>. {note}
      </p>
    </div>
  );
}
