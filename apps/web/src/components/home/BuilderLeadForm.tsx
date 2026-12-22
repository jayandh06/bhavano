"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { BUILDER_CONSENT_TEXT, BUILDER_SELLS, BUILDER_SELLS_LABELS, type BuilderSells } from "@bhavano/types/builderLead";
import { isValidNationalPhone } from "@bhavano/types/market";
import { submitBuilderLeadAction } from "@/app/actions/builderLeads";
import { fieldClass, labelClass, primaryButtonClass } from "@/lib/formStyles";
import { pushDataLayerEvent } from "@/lib/gtm";

const EMPTY = { contactName: "", company: "", city: "", email: "", phone: "", projectName: "", companyWebsite: "", message: "", fax: "" };

type Key = keyof typeof EMPTY;

const FIELDS: { key: Key; label: string; type?: string; autoComplete?: string; maxLength: number }[] = [
  { key: "contactName", label: "Your name", autoComplete: "name", maxLength: 80 },
  { key: "company", label: "Company or layout name", autoComplete: "organization", maxLength: 120 },
  { key: "city", label: "City", autoComplete: "address-level2", maxLength: 60 },
  { key: "email", label: "Work email", type: "email", autoComplete: "email", maxLength: 120 },
  { key: "phone", label: "Mobile number", type: "tel", autoComplete: "tel-national", maxLength: 10 },
  { key: "projectName", label: "Project or layout to promote (optional)", maxLength: 120 },
  { key: "companyWebsite", label: "Website (optional)", autoComplete: "url", maxLength: 200 },
];

export function BuilderLeadForm() {
  const [values, setValues] = useState(EMPTY);
  const [sells, setSells] = useState<BuilderSells>("homes");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const set = (key: Key, value: string) => setValues((v) => ({ ...v, [key]: key === "phone" ? value.replace(/\D/g, "") : value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (values.contactName.trim().length < 2) return setError("Enter your name.");
    if (values.company.trim().length < 2) return setError("Enter your company or layout name.");
    if (values.city.trim().length < 2) return setError("Enter your city.");
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) return setError("Enter a valid email address.");
    if (!isValidNationalPhone("in", values.phone)) return setError("Enter a 10-digit Indian mobile number.");
    if (!consent) return setError("Tick the box so we may contact you.");
    setError(null);
    setPending(true);
    const result = await submitBuilderLeadAction({ ...values, sells, consent });
    setPending(false);
    if (!result.success) return setError(result.error);
    setSent(true);
    pushDataLayerEvent("builder_lead", { city: values.city.trim(), sells });
  }

  if (sent) {
    return (
      <p role="status" className="m-0 text-sm text-text">
        Thank you. We have your details and will write to you.
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <fieldset className="m-0 border-0 p-0">
        <legend className={labelClass}>What are you selling?</legend>
        <div className="flex flex-wrap gap-4 text-sm text-text">
          {BUILDER_SELLS.map((value) => (
            <label key={value} className="flex items-center gap-2">
              <input type="radio" name="sells" value={value} checked={sells === value} onChange={() => setSells(value)} />
              {BUILDER_SELLS_LABELS[value]}
            </label>
          ))}
        </div>
      </fieldset>
      {FIELDS.map((field) => (
        <div key={field.key}>
          <label className={labelClass} htmlFor={`builder-${field.key}`}>
            {field.label}
          </label>
          <input
            id={`builder-${field.key}`}
            type={field.type ?? "text"}
            autoComplete={field.autoComplete}
            maxLength={field.maxLength}
            value={values[field.key]}
            onChange={(e) => set(field.key, e.target.value)}
            className={fieldClass}
          />
        </div>
      ))}
      <div>
        <label className={labelClass} htmlFor="builder-message">
          Anything else (optional)
        </label>
        <textarea id="builder-message" rows={4} maxLength={1000} value={values.message} onChange={(e) => set("message", e.target.value)} className={fieldClass} />
      </div>
      {/* Honeypot: off screen for people, filled by form bots. */}
      <input type="text" name="fax" tabIndex={-1} autoComplete="off" aria-hidden="true" value={values.fax} onChange={(e) => set("fax", e.target.value)} className="absolute -left-[9999px]" />
      <label className="flex items-start gap-2 text-[13px] text-text-soft">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
        <span>
          {BUILDER_CONSENT_TEXT}{" "}
          <Link href="/privacy" className="text-green font-bold">
            Privacy Policy
          </Link>
        </span>
      </label>
      {error && (
        <p role="alert" className="m-0 text-[13px] font-bold text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
