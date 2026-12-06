"use client";

import { useState } from "react";
import {
  loginSettingsProblem,
  type EmailLoginMode,
  type LoginMethodSwitches,
  type LoginSettingsDto,
  type OtpChannel,
  type PhoneRequirementMode,
} from "@bhavano/types/loginSettings";
import { updateLoginSettingsAction } from "@/app/actions/admin";

const OPTIONS: { value: EmailLoginMode; title: string; body: string }[] = [
  {
    value: "all",
    title: "Allowed for everyone",
    body: "Google and Apple sign-in work as they always have. Anyone can create an account with a new email address.",
  },
  {
    value: "existing_only",
    title: "Existing accounts only",
    body:
      "People who already have a Bhavano account can still sign in with Google or Apple, but a new account can only be created with a mobile number (OTP). " +
      "This stops throwaway email accounts without locking out genuine returning users.",
  },
  {
    value: "existing_no_phone",
    title: "Move existing accounts to mobile",
    body:
      "Only an existing account that has no mobile number can use Google or Apple, and it must verify a mobile number straight away (it cannot skip, and contact details stay locked until it does). " +
      "Once it has a number, Google and Apple stop working for that account and it signs in with the mobile OTP. New accounts can only use a mobile number.",
  },
];

/** The switches, in the order the login screens show them. `channel` marks the two that send a code. */
const METHODS: { key: keyof LoginMethodSwitches; title: string; body: string; channel?: OtpChannel }[] = [
  { key: "whatsappCode", channel: "whatsapp", title: "Mobile number: code on WhatsApp", body: "Website and apps." },
  { key: "smsCode", channel: "sms", title: "Mobile number: code by SMS", body: "Website and apps. In India it is also the backup when WhatsApp does not deliver." },
  { key: "google", title: "Google", body: "Website and apps. Staff can always use it to sign in here." },
  {
    key: "apple",
    title: "Apple",
    body: "iPhone app only. Apple's App Store rules expect Sign in with Apple wherever the iPhone app offers Google, so keep this on while Google is on.",
  },
];

const PHONE_OPTIONS: { value: PhoneRequirementMode; title: string; body: string }[] = [
  { value: "off", title: "Don't ask", body: "Accounts that signed up with Google or Apple and have no mobile number are left alone." },
  {
    value: "ask",
    title: "Ask them to add a mobile number",
    body: "A skippable \"Add your mobile number\" prompt on the website and app, once a day, for any account without one.",
  },
  {
    value: "required",
    title: "Require a mobile number",
    body:
      "The prompt cannot be skipped (they can only verify a number or log out), and viewing owners' contact details is locked until they do. " +
      "Use this after a couple of weeks of asking; accounts that never add a number stay locked out of contact details.",
  },
];

const cardStyle = { border: "1px solid var(--border)", borderRadius: 10, padding: 16, background: "var(--surface)" } as const;

/** The older "off" mode meant no Google and no Apple: shown here as those two switches off. */
function asSwitches(s: LoginSettingsDto): { switches: LoginMethodSwitches; mode: EmailLoginMode } {
  const closed = s.emailLogin === "off";
  return {
    switches: { google: !closed && s.google, apple: !closed && s.apple, whatsappCode: s.whatsappCode, smsCode: s.smsCode },
    mode: closed ? "all" : s.emailLogin,
  };
}

export function LoginSettingsForm({ initial, marketChannels }: { initial: LoginSettingsDto; marketChannels: OtpChannel[] }) {
  const [switches, setSwitches] = useState<LoginMethodSwitches>(() => asSwitches(initial).switches);
  const [savedSwitches, setSavedSwitches] = useState<LoginMethodSwitches>(() => asSwitches(initial).switches);
  const [mode, setMode] = useState<EmailLoginMode>(() => asSwitches(initial).mode);
  const [saved, setSaved] = useState<EmailLoginMode>(() => asSwitches(initial).mode);
  const [phoneMode, setPhoneMode] = useState<PhoneRequirementMode>(initial.phoneRequirement);
  const [savedPhoneMode, setSavedPhoneMode] = useState<PhoneRequirementMode>(initial.phoneRequirement);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const settings: LoginSettingsDto = { ...switches, emailLogin: mode, phoneRequirement: phoneMode };
  const problem = loginSettingsProblem(settings, marketChannels);
  const unchanged = mode === saved && phoneMode === savedPhoneMode && METHODS.every((m) => switches[m.key] === savedSwitches[m.key]);
  const blocked = saving || unchanged || !!problem;

  async function onSave() {
    setSaving(true);
    setMessage(null);
    const result = await updateLoginSettingsAction(settings);
    setSaving(false);
    if (result.success) {
      setSavedSwitches(switches);
      setSaved(mode);
      setSavedPhoneMode(phoneMode);
      setMessage({ type: "success", text: "Saved. The website and app pick this up within a minute; the sign-in checks apply straight away." });
    } else {
      setMessage({ type: "error", text: result.error });
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={cardStyle}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Ways to sign in</div>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 14px", maxWidth: 680 }}>
          Switched-off ways are hidden and refused. With both code switches off, nobody can sign in by mobile number or add one to their account. Apps installed before
          this setting may still show a button, and are refused when they use it.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {METHODS.map((m) => {
            const missing = !!m.channel && !marketChannels.includes(m.channel);
            return (
              <label key={m.key} style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: missing ? "default" : "pointer", opacity: missing ? 0.55 : 1 }}>
                <input
                  type="checkbox"
                  checked={!missing && switches[m.key]}
                  disabled={missing}
                  onChange={(e) => setSwitches((s) => ({ ...s, [m.key]: e.target.checked }))}
                  style={{ marginTop: 3 }}
                />
                <span>
                  <span style={{ display: "block", fontSize: 13.5, fontWeight: 700 }}>{m.title}</span>
                  <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2, maxWidth: 640 }}>
                    {missing ? "Not available in this country yet." : m.body}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div style={cardStyle}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Who can use Google or Apple</div>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 14px" }}>Applies to whichever of the two is switched on above.</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }} role="radiogroup">
          {OPTIONS.map((o) => (
            <label
              key={o.value}
              style={{
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
                cursor: "pointer",
                border: `1.5px solid ${mode === o.value ? "var(--green)" : "var(--border)"}`,
                borderRadius: 9,
                padding: "10px 12px",
              }}
            >
              <input type="radio" name="email-login" checked={mode === o.value} onChange={() => setMode(o.value)} style={{ marginTop: 3 }} />
              <span>
                <span style={{ display: "block", fontSize: 13.5, fontWeight: 700 }}>{o.title}</span>
                <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2, maxWidth: 640 }}>{o.body}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div style={cardStyle}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Accounts with no mobile number</div>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 14px" }}>
          For moving people who signed up with Google or Apple to mobile sign-in before you close email sign-in.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }} role="radiogroup">
          {PHONE_OPTIONS.map((o) => (
            <label
              key={o.value}
              style={{
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
                cursor: "pointer",
                border: `1.5px solid ${phoneMode === o.value ? "var(--green)" : "var(--border)"}`,
                borderRadius: 9,
                padding: "10px 12px",
              }}
            >
              <input type="radio" name="phone-requirement" checked={phoneMode === o.value} onChange={() => setPhoneMode(o.value)} style={{ marginTop: 3 }} />
              <span>
                <span style={{ display: "block", fontSize: 13.5, fontWeight: 700 }}>{o.title}</span>
                <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)", marginTop: 2, maxWidth: 640 }}>{o.body}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button
          onClick={onSave}
          disabled={blocked}
          style={{
            background: "var(--green-fill)",
            color: "var(--on-green)",
            border: "none",
            borderRadius: 8,
            padding: "10px 16px",
            fontSize: 13.5,
            fontWeight: 700,
            cursor: blocked ? "default" : "pointer",
            opacity: blocked ? 0.6 : 1,
          }}
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {problem && <span style={{ fontSize: 13, color: "var(--danger)" }}>{problem}</span>}
        {message && !problem && (
          <span style={{ fontSize: 13, color: message.type === "success" ? "var(--green)" : "var(--danger)" }}>{message.text}</span>
        )}
      </div>
    </div>
  );
}
