import type { AdminListingRowDto } from "@bhavano/types";
import { PAYMENT_REMINDER_COUNT } from "@bhavano/types/bulkPublish";

export type ListingBulkAction = "review" | "publish" | "remind" | "posted" | "promo" | "deactivate";

const buyersCanSee = (ad: AdminListingRowDto) =>
  ad.publishState === "live" && ad.status === "active" && ad.moderationState === "approved";

const FITS: Record<ListingBulkAction, (ad: AdminListingRowDto) => boolean> = {
  review: (ad) => !ad.adminReviewed,
  publish: (ad) => ad.publishState !== "live" && ad.publishState !== "awaiting_claim" && ad.moderationState !== "flagged",
  remind: (ad) =>
    ad.publishState === "pending_checkout" &&
    ad.status === "active" &&
    ad.moderationState === "approved" &&
    (ad.awaitingPayment?.remindersSent ?? 0) < PAYMENT_REMINDER_COUNT,
  // "Your ad is live" is only true of an ad buyers can see.
  posted: (ad) => buyersCanSee(ad) && ad.postedNotificationSent === false,
  promo: (ad) => buyersCanSee(ad) && !ad.isBoosted,
  deactivate: (ad) => ad.status === "active",
};

/** The selected ads an action makes sense for. The bar offers an action only when there are some, and sends only those. The server
 * still has the last word on each ad (a promo cooldown, a payment made a minute ago). */
export function adsFor(action: ListingBulkAction, selected: AdminListingRowDto[]): AdminListingRowDto[] {
  return selected.filter(FITS[action]);
}
