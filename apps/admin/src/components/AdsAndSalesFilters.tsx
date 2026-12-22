"use client";

import { useState } from "react";
import { MultiPick } from "./MultiPick";
import { SelectField } from "./SelectField";

const labelStyle: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 700, color: "var(--muted)" };
const inputStyle: React.CSSProperties = { padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13 };

/** The two filters that need the browser: dates that appear for "Custom dates", and a pick of campaigns sent as one parameter. The rest
 * of the form, and the page, stay on the server. */
export function PeriodField({ options, value, from, to }: { options: { value: string; label: string }[]; value: string; from: string; to: string }) {
  const [period, setPeriod] = useState(value);
  return (
    <>
      <label style={labelStyle}>
        Period
        <SelectField name="period" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ ...inputStyle, width: 230 }}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectField>
      </label>
      {period === "custom" && (
        <>
          <label style={labelStyle}>
            From
            <input type="date" name="from" defaultValue={from} style={inputStyle} />
          </label>
          <label style={labelStyle}>
            To
            <input type="date" name="to" defaultValue={to} style={inputStyle} />
          </label>
        </>
      )}
    </>
  );
}

export function CampaignsField({ options, value }: { options: { value: string; label: string }[]; value: string[] }) {
  const [selected, setSelected] = useState(value);
  return (
    <details style={{ flexBasis: "100%" }} open={value.length > 0}>
      <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>
        Campaigns: {selected.length === 0 ? "all" : `${selected.length} chosen`}
      </summary>
      <div style={{ marginTop: 8, maxWidth: 460 }}>
        <MultiPick label="Google Ads campaigns" options={options} selected={selected} onChange={setSelected} />
      </div>
      {selected.length > 0 && <input type="hidden" name="campaigns" value={selected.join(",")} />}
    </details>
  );
}
