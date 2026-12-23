"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  BUY_TIMELINES,
  BUY_TIMELINE_LABELS,
  CALLBACK_NAME_MAX,
  CALLBACK_SHARING_LABELS,
  CALLBACK_SHARING_TYPES,
  VISIT_MAX_DAYS,
  VISIT_SLOTS,
  VISIT_SLOT_LABELS,
  callbackDetailsProblem,
  type BuyTimeline,
  type CallbackKind,
  type CallbackSharingType,
  type VisitSlot,
} from "@bhavano/types/callbackRequest";
import { confirmCallbackRequestAction, createCallbackRequestAction } from "@/app/actions/callbackRequests";
import { reportCallback } from "@/lib/callbackTrail";
import { pushDataLayerEvent } from "@/lib/gtm";
import { Icon } from "./Icon";

const inputClass = "w-full bg-surface border border-border rounded-lg px-3 py-2 text-base sm:text-sm text-text placeholder:text-muted";
const labelClass = "block text-[13px] font-bold text-text mb-1.5";
const primaryClass = "bg-green text-on-green border-0 rounded-lg px-5 py-2.5 text-sm font-bold cursor-pointer disabled:opacity-60";
const linkClass = "bg-transparent border-0 p-0 text-[13px] font-bold text-green cursor-pointer";
const optional = <span className="font-medium text-muted">(optional)</span>;

/** Day `n` from today in India, YYYY-MM-DD: the server checks dates against the same calendar. */
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** One choice out of a few; tapping the chosen one again clears it. */
function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: readonly { value: T; label: string }[]; value: T | ""; onChange: (value: T | "") => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(value === o.value ? "" : o.value)}
          className={`rounded-lg border px-3 py-1.5 text-[13px] font-bold cursor-pointer ${
            value === o.value ? "border-green bg-green/10 text-green" : "border-border bg-surface text-text-soft"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Ask an owner to call, with a name and a mobile number and no account: the form, the code sent to that number, done. A visit day and one question about the
 * need are optional. Nothing reaches the owner before the code is right. See docs/plans/callback-requests.md */
export function CallbackRequestDialog({
  listingId,
  listingTitle,
  kind,
  onClose,
  onSent,
}: {
  listingId: string;
  listingTitle: string;
  kind: CallbackKind;
  onClose: () => void;
  onSent: () => void;
}) {
  const [step, setStep] = useState<"form" | "code" | "done">("form");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [visitDate, setVisitDate] = useState("");
  const [visitSlot, setVisitSlot] = useState<VisitSlot | "">("");
  const [moveInDate, setMoveInDate] = useState("");
  const [sharingType, setSharingType] = useState<CallbackSharingType | "">("");
  const [buyTimeline, setBuyTimeline] = useState<BuyTimeline | "">("");
  const [fax, setFax] = useState("");
  const [requestId, setRequestId] = useState("");
  const [channel, setChannel] = useState<"whatsapp" | "sms" | undefined>();
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const today = day(0);
  const quickDays = [
    { value: today, label: "Today" },
    { value: day(1), label: "Tomorrow" },
  ];
  const details = {
    ...(visitDate ? { visitDate } : {}),
    ...(visitDate && visitSlot ? { visitSlot } : {}),
    ...(moveInDate ? { moveInDate } : {}),
    ...(sharingType ? { sharingType } : {}),
    ...(buyTimeline ? { buyTimeline } : {}),
  };

  function finish() {
    pushDataLayerEvent("callback_request_sent", { listingId, kind });
    reportCallback("sent", kind);
    setStep("done");
    onSent();
  }

  async function onSend(event: React.FormEvent) {
    event.preventDefault();
    const invalid =
      name.trim().length < 2
        ? "Enter your name."
        : !/^[6-9]\d{9}$/.test(phone)
          ? "Enter a valid 10-digit mobile number."
          : callbackDetailsProblem(details, today);
    setError(invalid);
    if (invalid) return;
    setPending(true);
    try {
      const result = await createCallbackRequestAction({ listingId, name: name.trim(), phone, ...details, ...(fax ? { fax } : {}) });
      if (!result.success) return setError(result.error);
      if (result.confirmed) return finish();
      reportCallback("code_sent", kind);
      setRequestId(result.id);
      setChannel(result.channel);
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
      const result = await confirmCallbackRequestAction(requestId, code);
      if (!result.success) return setError(result.error);
      finish();
    } catch {
      setError("Couldn't send. Check your internet connection and try again.");
    } finally {
      setPending(false);
    }
  }

  const heading = step === "form" ? "Request a callback" : step === "code" ? "Confirm your number" : "Request sent";

  return createPortal(
    <div
      onClick={() => {
        // A tap outside a half-filled form should not lose it.
        if (step === "done" || !(name || phone)) onClose();
      }}
      className="fixed inset-0 bg-[var(--modal-scrim)] z-[110] overflow-y-auto p-5 flex"
    >
      <div role="dialog" aria-modal="true" aria-label={heading} onClick={(e) => e.stopPropagation()} className="m-auto bg-surface rounded-2xl w-[440px] max-w-full p-6">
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
              <label htmlFor="callback-name" className={labelClass}>Your name</label>
              <input id="callback-name" autoFocus autoComplete="name" maxLength={CALLBACK_NAME_MAX} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="callback-phone" className={labelClass}>Mobile number</label>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-text-soft">+91</span>
                <input
                  id="callback-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  className={inputClass}
                  value={phone}
                  // Autofill and paste often bring the country code or a leading 0.
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10})/, "").slice(0, 10))}
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span className={`${labelClass} mb-0`}>When would you like to visit? {optional}</span>
              <div className="flex flex-wrap items-center gap-2">
                <Chips label="Visit day" options={quickDays} value={visitDate} onChange={setVisitDate} />
                <input
                  type="date"
                  aria-label="Another visit day"
                  min={today}
                  max={day(VISIT_MAX_DAYS)}
                  className="bg-surface border border-border rounded-lg px-2.5 py-1 text-base sm:text-[13px] text-text"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                />
              </div>
              {visitDate && (
                <Chips label="Time of day" options={VISIT_SLOTS.map((s) => ({ value: s, label: VISIT_SLOT_LABELS[s] }))} value={visitSlot} onChange={setVisitSlot} />
              )}
            </div>
            {kind === "pg" && (
              <div>
                <span className={labelClass}>Sharing {optional}</span>
                <Chips label="Sharing" options={CALLBACK_SHARING_TYPES.map((s) => ({ value: s, label: CALLBACK_SHARING_LABELS[s] }))} value={sharingType} onChange={setSharingType} />
              </div>
            )}
            {kind !== "sell" && (
              <div>
                <label htmlFor="callback-move-in" className={labelClass}>Move-in date {optional}</label>
                <input id="callback-move-in" type="date" min={today} className={inputClass} value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} />
              </div>
            )}
            {kind === "sell" && (
              <div>
                <span className={labelClass}>When do you plan to buy? {optional}</span>
                <Chips label="When do you plan to buy" options={BUY_TIMELINES.map((t) => ({ value: t, label: BUY_TIMELINE_LABELS[t] }))} value={buyTimeline} onChange={setBuyTimeline} />
              </div>
            )}
            <input type="text" name="fax" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={fax} onChange={(e) => setFax(e.target.value)} />
            {error && <p role="alert" className="m-0 text-danger text-[13px] font-bold">{error}</p>}
            <button type="submit" disabled={pending} className={primaryClass}>
              {pending ? "Sending…" : "Request a callback"}
            </button>
            <p className="m-0 text-[12px] text-muted">
              Free, no account needed. We share your name, number and these answers with the owner of this ad so they can call you. See our{" "}
              <Link href="/privacy" target="_blank" className="text-green font-bold">Privacy Policy</Link>.
            </p>
          </form>
        )}

        {step === "code" && (
          <form onSubmit={onConfirm} noValidate className="mt-4 flex flex-col gap-4">
            <p className="m-0 text-sm text-text">
              We sent a 6-digit code {channel === "whatsapp" ? "on WhatsApp" : channel === "sms" ? "by SMS" : ""} to <strong>+91 {phone}</strong>. The owner gets your request once you enter it.
            </p>
            <div>
              <label htmlFor="callback-code" className={labelClass}>Code</label>
              <input
                id="callback-code"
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
              {pending ? "Sending…" : "Send request"}
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep("form");
              }}
              className={`${linkClass} self-start`}
            >
              Change my number or get a new code
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="mt-4 flex flex-col gap-4">
            <p className="m-0 text-sm text-text">
              The owner has your request and can call you on <strong>+91 {phone}</strong>.
              {visitDate && " Agree the visit time with them on the call: it is not booked yet."}
            </p>
            <p className="m-0 text-[13px] text-text-soft">Do not pay a deposit or an advance before you have seen the place.</p>
            <button type="button" onClick={onClose} className={primaryClass}>Done</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
