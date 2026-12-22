import Link from "next/link";

/**
 * What the seller pays on Preview, what happens after, and why it is safe to pay, all next to the Pay button
 * (docs/plans/post-preview-confirmation-ux-plan.md, section 3, items 2 to 4). The button already names the total; this
 * shows what it is made of, so "₹449" is not a surprise in the payment sheet.
 */
export function PreviewPayBox({
  currencySymbol,
  marketId,
  feeRupees,
  featuredRupees,
  featuredDays,
  totalRupees,
}: {
  currencySymbol: string;
  marketId: string;
  feeRupees: number;
  featuredRupees: number;
  featuredDays: number | null;
  totalRupees: number;
}) {
  const money = (n: number) => `${currencySymbol}${n.toLocaleString(marketId === "us" ? "en-US" : "en-IN")}`;
  const lines: { label: string; amount: number }[] = [];
  if (feeRupees > 0) lines.push({ label: "Platform fee", amount: feeRupees });
  if (featuredRupees > 0) lines.push({ label: featuredDays ? `Featured, ${featuredDays} days` : "Featured", amount: featuredRupees });

  return (
    <div data-preview-pay-box className="rounded-xl border border-border bg-surface-alt px-4 py-3 text-[13px] text-text">
      {lines.length > 1 &&
        lines.map((line) => (
          <div key={line.label} className="flex justify-between gap-3 text-muted">
            <span>{line.label}</span>
            <span className="tabular-nums">{money(line.amount)}</span>
          </div>
        ))}
      <div className={`flex justify-between gap-3 font-bold ${lines.length > 1 ? "mt-1 pt-1 border-t border-border" : ""}`}>
        <span>{lines.length === 1 ? `${lines[0].label}, to pay now` : "Total to pay now"}</span>
        <span data-preview-pay-total className="tabular-nums">
          {money(totalRupees)}
        </span>
      </div>
      <p className="m-0 mt-2 text-[12px] text-muted">
        Your ad goes live as soon as the payment goes through. You can edit it, or mark it rented or sold, any time from My
        listings.
      </p>
    </div>
  );
}

/**
 * The second way to post from Preview: the platform fee alone, without the pre-selected Featured. On phones it is a full-width
 * row under Back and Pay; from `sm` up it sits between them.
 * docs/plans/fee-and-featured-payment-dropoff-2026-12.md, "Post for the fee only, on Preview".
 */
export function PreviewFeeOnlyButton({
  currencySymbol,
  marketId,
  feeRupees,
  disabled,
  onClick,
}: {
  currencySymbol: string;
  marketId: string;
  feeRupees: number;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-preview-fee-only-button
      onClick={onClick}
      disabled={disabled}
      className="order-last w-full sm:order-none sm:w-auto sm:ml-auto bg-surface text-green border-[1.5px] border-green rounded-lg px-4 py-2.5 text-sm font-bold cursor-pointer disabled:opacity-60"
    >
      {`Post for ${currencySymbol}${feeRupees.toLocaleString(marketId === "us" ? "en-US" : "en-IN")} only`}
    </button>
  );
}

/** Under the Pay button: how payment works, the refund policy and where to ask. Opens in a new tab, so Preview stays. */
export function PreviewPayTrust({ marketId }: { marketId: string }) {
  return (
    <p data-preview-pay-trust className="m-0 text-[12px] text-muted text-center sm:text-right">
      <span aria-hidden="true">&#128274; </span>
      {marketId === "in" ? "Secure payment by UPI, card or netbanking" : "Secure card payment"}
      {" · "}
      <Link href="/refund-policy" target="_blank" className="underline text-muted">
        Refund policy
      </Link>
      {" · "}
      <Link href="/contact" target="_blank" className="underline text-muted">
        Questions? Contact us
      </Link>
    </p>
  );
}

/** Parts of the ad a seller may want to change from Preview, each the id suffix of its block on Details. */
export const PREVIEW_EDIT_TARGETS = [
  { target: "photos", label: "Photos" },
  { target: "location", label: "Location" },
  { target: "price", label: "Price" },
  { target: "details", label: "Details" },
  { target: "title", label: "Title" },
  { target: "description", label: "Description" },
] as const;

export type PreviewEditTarget = (typeof PREVIEW_EDIT_TARGETS)[number]["target"];

/** One row of links above the ad on Preview. Each goes back to that part of Details; the Preview button there returns. */
export function PreviewEditLinks({ onEdit }: { onEdit: (target: PreviewEditTarget) => void }) {
  return (
    <p data-preview-edit-links className="m-0 mb-4 text-center text-[13px] text-muted">
      Change:{" "}
      {PREVIEW_EDIT_TARGETS.map(({ target, label }, i) => (
        <span key={target}>
          {i > 0 && <span aria-hidden="true"> · </span>}
          <button
            type="button"
            onClick={() => onEdit(target)}
            className="bg-transparent border-0 p-0 text-green font-bold underline underline-offset-2 cursor-pointer text-[13px]"
          >
            {label}
          </button>
        </span>
      ))}
    </p>
  );
}

/**
 * Shown once per post attempt when a seller with Featured selected starts to leave without paying (Back, the phone's
 * Back, the mouse heading for the tab bar, or coming back to the tab after switching away). Featured has already been taken
 * off by the time this shows, so the Pay button now asks for the platform fee only (or nothing). The message says so: many
 * leavers had seen ₹449 or more and did not know Featured was optional.
 * docs/plans/fee-and-featured-payment-dropoff-2026-12.md, "Fee-only message on leaving Preview".
 */
export function PreviewFeeOnlyDialog({
  currencySymbol,
  marketId,
  feeRupees,
  featuredRupees,
  onPay,
  onKeepFeatured,
  onClose,
  onBackToEdit,
}: {
  currencySymbol: string;
  marketId: string;
  feeRupees: number;
  featuredRupees: number;
  onPay: () => void;
  onKeepFeatured: () => void;
  onClose: () => void;
  /** Only when the seller pressed Back: lets them carry on to the form. */
  onBackToEdit?: () => void;
}) {
  const money = (n: number) => `${currencySymbol}${n.toLocaleString(marketId === "us" ? "en-US" : "en-IN")}`;
  return (
    <div
      data-preview-fee-only-dialog
      onClick={onClose}
      className="fixed inset-0 bg-[var(--modal-scrim)] z-[110] flex items-center justify-center p-5"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-fee-only-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-surface rounded-2xl w-[420px] max-w-full p-6 animate-[modalIn_0.2s_ease_both]"
      >
        <div className="flex justify-between items-start gap-3">
          <div id="preview-fee-only-title" className="font-lora font-bold text-[18px] text-text">
            {feeRupees > 0 ? `Post for just ${money(feeRupees)}` : "Post your ad free"}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="bg-transparent border-0 text-xl cursor-pointer text-muted">
            &times;
          </button>
        </div>
        <p className="text-[14px] text-text leading-[1.5] mt-3 mb-0">
          Featured is optional. We have taken it off, so{" "}
          {feeRupees > 0 ? (
            <>
              you only pay the <strong>{money(feeRupees)} platform fee</strong> and your ad goes live straight away.
            </>
          ) : (
            <>your ad goes live free, straight away.</>
          )}
        </p>
        <p className="text-[12px] text-muted leading-[1.5] mt-2 mb-0">
          You can make it Featured later from My listings.
        </p>
        <div className="flex flex-col gap-2.5 mt-4">
          <button
            type="button"
            onClick={onPay}
            className="border-0 rounded-lg px-4 py-3 text-sm font-bold cursor-pointer bg-green text-on-green"
          >
            {feeRupees > 0 ? `Pay ${money(feeRupees)} and publish` : "Post ad"}
          </button>
          <button
            type="button"
            onClick={onKeepFeatured}
            className="bg-transparent border-0 p-0 text-[12.5px] font-bold text-muted underline cursor-pointer"
          >
            Keep Featured ({money(featuredRupees)} more)
          </button>
          {onBackToEdit && (
            <button
              type="button"
              onClick={onBackToEdit}
              className="bg-transparent border-0 p-0 text-[12.5px] font-bold text-muted underline cursor-pointer"
            >
              Go back and edit my ad
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
