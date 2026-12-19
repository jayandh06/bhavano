import { describe, expect, it } from "vitest";
import type { AdminListingRowDto } from "@bhavano/types";
import { adsFor, type ListingBulkAction } from "./listingBulkActions";

const ACTIONS: ListingBulkAction[] = ["review", "publish", "remind", "posted", "promo", "deactivate"];

function offered(over: Partial<AdminListingRowDto>): ListingBulkAction[] {
  const ad = {
    id: "a", publishState: "live", status: "active", moderationState: "approved", adminReviewed: true, isBoosted: false,
    postedNotificationSent: true, ...over,
  } as AdminListingRowDto;
  return ACTIONS.filter((action) => adsFor(action, [ad]).length > 0);
}
const waiting = (remindersSent: number) =>
  ({ publishState: "pending_checkout", postedNotificationSent: false, awaitingPayment: { remindersSent } }) as Partial<AdminListingRowDto>;

describe("adsFor", () => {
  it("offers only what fits the ad", () => {
    expect(offered({})).toEqual(["promo", "deactivate"]);
    expect(offered({ adminReviewed: false, postedNotificationSent: false })).toEqual(["review", "posted", "promo", "deactivate"]);
    expect(offered({ isBoosted: true })).toEqual(["deactivate"]);
    expect(offered({ status: "sold" })).toEqual([]);
    expect(offered({ moderationState: "flagged" })).toEqual(["deactivate"]);
    expect(offered({ publishState: "awaiting_claim", postedNotificationSent: false })).toEqual(["deactivate"]);
  });

  it("stops offering a payment reminder after the third", () => {
    expect(offered(waiting(2))).toEqual(["publish", "remind", "deactivate"]);
    expect(offered(waiting(3))).toEqual(["publish", "deactivate"]);
  });

  it("keeps only the ads that fit out of a mixed selection", () => {
    const ads = [{ id: "a", adminReviewed: false }, { id: "b", adminReviewed: true }] as AdminListingRowDto[];
    expect(adsFor("review", ads).map((ad) => ad.id)).toEqual(["a"]);
  });
});
