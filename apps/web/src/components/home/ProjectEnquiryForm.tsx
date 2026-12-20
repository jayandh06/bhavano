"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { isValidNationalPhone } from "@bhavano/types/market";
import { submitProjectEnquiryAction } from "@/app/actions/projects";
import { fieldClass, labelClass, primaryButtonClass } from "@/lib/formStyles";
import { pushDataLayerEvent } from "@/lib/gtm";

export function ProjectEnquiryForm({ slug, builder, consentText }: { slug: string; builder: string; consentText: string }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) return setError("Enter your name.");
    if (!isValidNationalPhone("in", phone)) return setError("Enter a 10-digit Indian mobile number.");
    if (!consent) return setError("Tick the box so the builder may contact you.");
    setError(null);
    setPending(true);
    const result = await submitProjectEnquiryAction(slug, { name: name.trim(), phone, consent, website });
    setPending(false);
    if (!result.success) return setError(result.error);
    setSent(true);
    pushDataLayerEvent("project_enquiry", { project: slug });
  }

  if (sent) {
    return (
      <p role="status" className="m-0 text-sm text-text">
        Thank you. We will pass your name and number to {builder}.
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <div>
        <label className={labelClass} htmlFor="enquiry-name">
          Your name
        </label>
        <input id="enquiry-name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="enquiry-phone">
          Mobile number
        </label>
        <input
          id="enquiry-phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={10}
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
          className={fieldClass}
        />
      </div>
      {/* Honeypot: off screen for people, filled by form bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px]" />
      <label className="flex items-start gap-2 text-[13px] text-text-soft">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
        <span>
          {consentText}{" "}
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
        {pending ? "Sending…" : "Enquire"}
      </button>
    </form>
  );
}
