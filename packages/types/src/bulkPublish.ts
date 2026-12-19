/** Bulk actions on admin Listings (docs/plans/admin-listings-bulk-publish.md). Shared so the confirmation the admin reads and
 * what the server then does follow the same rules. */

/** Most ads one bulk request may act on. */
export const MAX_BULK_ADS = 50;

/** An unpaid ad gets at most this many payment reminders, whether the hourly job or staff send them. */
export const PAYMENT_REMINDER_COUNT = 3;

/** Staff cannot send a payment reminder this soon after the last one. */
export const PAYMENT_REMINDER_GAP_HOURS = 12;

/** A batch that puts more than this many ads live skips the Facebook Page post for all of them, so the Page does not get a
 * burst of posts. */
export const BULK_PUBLISH_FACEBOOK_LIMIT = 5;

/** A payment window opened this recently may still be paid, so the confirmation warns about it. */
export const RECENT_CHECKOUT_MINUTES = 30;

/** `preview`: saved at the Preview step, never posted by the seller. */
export type BulkPublishKind = "payment" | "preview" | "scheduled";

export interface BulkPublishCheckItemDto {
  listingId: string;
  title: string;
  /** Null when the ad cannot be published from here; `skipReason` then says why. */
  kind: BulkPublishKind | null;
  skipReason: string | null;
  /** The platform fee the ad owes now, in whole rupees or dollars. 0 when it owes none. */
  fee: number;
  /** The seller opened a payment window in the last RECENT_CHECKOUT_MINUTES and has not paid. */
  checkoutOpenedRecently: boolean;
}

export interface BulkPublishCheckDto {
  items: BulkPublishCheckItemDto[];
}

export interface BulkPublishInput {
  listingIds: string[];
  /** Also publish ads only saved at Preview, which the seller never posted. */
  includePreviewOnly: boolean;
}

export interface BulkPublishSummary {
  /** Ads that will go live. */
  publishing: BulkPublishCheckItemDto[];
  payment: number;
  preview: number;
  scheduled: number;
  /** Ads saved at Preview among those selected, whether or not they are included. */
  previewSelected: number;
  feeWaived: number;
  skipped: BulkPublishCheckItemDto[];
  checkoutOpenedRecently: BulkPublishCheckItemDto[];
  skipsFacebook: boolean;
}

export function summarizeBulkPublish(items: BulkPublishCheckItemDto[], includePreviewOnly: boolean): BulkPublishSummary {
  const publishing = items.filter((i) => i.kind !== null && (i.kind !== "preview" || includePreviewOnly));
  const count = (kind: BulkPublishKind) => publishing.filter((i) => i.kind === kind).length;
  return {
    publishing,
    payment: count("payment"),
    preview: count("preview"),
    scheduled: count("scheduled"),
    previewSelected: items.filter((i) => i.kind === "preview").length,
    feeWaived: publishing.reduce((sum, i) => sum + i.fee, 0),
    skipped: items.filter((i) => i.kind === null),
    checkoutOpenedRecently: publishing.filter((i) => i.checkoutOpenedRecently),
    skipsFacebook: publishing.length > BULK_PUBLISH_FACEBOOK_LIMIT,
  };
}
