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
