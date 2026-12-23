"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ENQUIRY_MESSAGE_MAX, ENQUIRY_NAME_MAX, moveInDateProblem } from "@bhavano/types/guestEnquiry";
import { confirmGuestEnquiryAction, createGuestEnquiryAction } from "@/app/actions/guestEnquiries";
import { pushDataLayerEvent } from "@/lib/gtm";
import { Icon } from "./Icon";

const inputClass = "w-full bg-surface border border-border rounded-lg px-3 py-2 text-base sm:text-sm text-text placeholder:text-muted";
const labelClass = "block text-[13px] font-bold text-text mb-1.5";
const primaryClass = "bg-green text-on-green border-0 rounded-lg px-5 py-2.5 text-sm font-bold cursor-pointer disabled:opacity-60";
const linkClass = "bg-transparent border-0 p-0 text-[13px] font-bold text-green cursor-pointer";

/** The visitor's own date, not UTC: in the evening in the US, UTC is already tomorrow. */
const today = () => new Date().toLocaleDateString("en-CA");

/** Write to an owner with a name and an email, no account: the form, then the code sent to that email, then done. Nothing reaches the
 * owner before the code is right. Drawn on <body>, since a listing card clips and moves what is inside it. docs/plans/us-fix-first.md */
export function GuestEnquiryDialog({
  listingId,
  listingTitle,
  askMoveIn,
  onClose,
  onSignIn,
}: {
  listingId: string;
  listingTitle: string;
  askMoveIn: boolean;
  onClose: () => void;
  onSignIn: () => void;
}) {
  const [step, setStep] = useState<"form" | "code" | "done">("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [moveInDate, setMoveInDate] = useState("");
  const [message, setMessage] = useState("");
  const [fax, setFax] = useState("");
  const [enquiryId, setEnquiryId] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function problem(): string | null {
    if (name.trim().length < 2) return "Enter your name.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return "Enter a valid email address.";
    return askMoveIn ? moveInDateProblem(moveInDate, today()) : null;
  }

  async function onSend(event: React.FormEvent) {
    event.preventDefault();
    const invalid = problem();
    setError(invalid);
    if (invalid) return;
    setPending(true);
    try {
      const result = await createGuestEnquiryAction({
        listingId,
        name: name.trim(),
        email: email.trim(),
        ...(askMoveIn ? { moveInDate } : {}),
        ...(message.trim() ? { message: message.trim() } : {}),
        ...(fax ? { fax } : {}),
      });
      if (!result.success) return setError(result.error);
      setEnquiryId(result.id);
      setCode("");
      setStep("code");
    } catch {
      setError("Couldn't send. Check your internet connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function onConfirm(event: React.FormEvent) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code.");
    setError(null);
    setPending(true);
    try {
      const result = await confirmGuestEnquiryAction(enquiryId, code);
      if (!result.success) return setError(result.error);
      pushDataLayerEvent("guest_enquiry_sent", { listingId });
      setStep("done");
    } catch {
      setError("Couldn't send. Check your internet connection and try again.");
    } finally {
      setPending(false);
    }
  }

  const heading = step === "form" ? "Send an inquiry" : step === "code" ? "Confirm your email" : "Inquiry sent";

  return createPortal(
    // React passes clicks up to the card that opened this, so they stop here.
    <div
      onClick={(e) => {
        e.stopPropagation();
        // A tap outside a half-filled form should not lose it.
        if (step === "done" || !(name || email || message)) onClose();
      }}
      className="fixed inset-0 bg-[var(--modal-scrim)] z-[110] overflow-y-auto p-5 flex"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onClick={(e) => e.stopPropagation()}
        className="m-auto bg-surface rounded-2xl w-[440px] max-w-full p-6"
      >
        <div className="flex justify-between items-start">
          <h2 className="m-0 font-lora font-bold text-[18px] text-text">{heading}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="bg-transparent border-0 text-xl cursor-pointer text-muted">
            <Icon name="close" />
          </button>
        </div>
        <p className="m-0 mt-1 text-[13px] text-muted truncate" title={listingTitle}>
          {listingTitle}
        </p>

        {step === "form" && (
          <form onSubmit={onSend} noValidate className="mt-4 flex flex-col gap-4">
            <div>
              <label htmlFor="enquiry-name" className={labelClass}>Your name</label>
              <input id="enquiry-name" autoFocus autoComplete="name" maxLength={ENQUIRY_NAME_MAX} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="enquiry-email" className={labelClass}>Your email</label>
              <input id="enquiry-email" type="email" autoComplete="email" maxLength={200} className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {askMoveIn && (
              <div>
                <label htmlFor="enquiry-move-in" className={labelClass}>Move-in date</label>
                <input id="enquiry-move-in" type="date" min={today()} className={inputClass} value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} />
              </div>
            )}
            <div>
              <label htmlFor="enquiry-message" className={labelClass}>
                Message <span className="font-medium text-muted">(optional)</span>
              </label>
              <textarea id="enquiry-message" maxLength={ENQUIRY_MESSAGE_MAX} className={`${inputClass} min-h-[80px] resize-y`} value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>
            <input type="text" name="fax" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={fax} onChange={(e) => setFax(e.target.value)} />
            {error && <p role="alert" className="m-0 text-danger text-[13px] font-bold">{error}</p>}
            <button type="submit" disabled={pending} className={primaryClass}>
              {pending ? "Sending…" : "Continue"}
            </button>
            <p className="m-0 text-[12px] text-muted">
              No account needed. We email you a code, then send the owner your name, email and what you wrote here. See our{" "}
              <Link href="/privacy" target="_blank" className="text-green font-bold">Privacy Policy</Link>.
            </p>
            <button type="button" onClick={onSignIn} className={`${linkClass} self-start`}>
              Have an account? Sign in to message
            </button>
          </form>
        )}

        {step === "code" && (
          <form onSubmit={onConfirm} noValidate className="mt-4 flex flex-col gap-4">
            <p className="m-0 text-sm text-text">
              We sent a 6-digit code to <strong>{email.trim()}</strong>. Your inquiry goes to the owner once you enter it.
            </p>
            <div>
              <label htmlFor="enquiry-code" className={labelClass}>Code</label>
              <input
                id="enquiry-code"
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                className={`${inputClass} tracking-[0.3em]`}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
            </div>
            {error && <p role="alert" className="m-0 text-danger text-[13px] font-bold">{error}</p>}
            <button type="submit" disabled={pending} className={primaryClass}>
              {pending ? "Sending…" : "Send inquiry"}
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep("form");
              }}
              className={`${linkClass} self-start`}
            >
              Change my email or get a new code
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="mt-4 flex flex-col gap-4">
            <p className="m-0 text-sm text-text">
              The owner has your inquiry. Their reply will come to <strong>{email.trim()}</strong>.
            </p>
            <p className="m-0 text-[13px] text-text-soft">Do not send a deposit or any payment before you have seen the place.</p>
            <button type="button" onClick={onClose} className={primaryClass}>Done</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
