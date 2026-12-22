import { describe, expect, it } from "vitest";
import { MARKETS } from "@bhavano/types/market";
import { DEFAULT_PLATFORM_FEE_SETTINGS, postingFeeLabel, postingFeeRange } from "@bhavano/types/platformFeePricing";

const label = (fees: Partial<typeof DEFAULT_PLATFORM_FEE_SETTINGS>, categories = MARKETS.us.categories) =>
  postingFeeLabel(postingFeeRange(categories, { ...DEFAULT_PLATFORM_FEE_SETTINGS, ...fees }), "$");

describe("the price said before posting", () => {
  it("is free only while every category on offer is", () => {
    expect(label({})).toBe("Free to post");
    expect(label({ propertyListingFee: 5 })).toBe("Free or up to $5 to post, depending on the category");
  });

  it("names one price when all US categories share it, whatever the furniture fee, which the US does not offer", () => {
    expect(label({ propertyListingFee: 5, coworkingPgStorageListingFee: 5 })).toBe("$5 to post");
  });

  it("gives the range when prices differ", () => {
    expect(label({ propertyListingFee: 5, coworkingPgStorageListingFee: 3 })).toBe("$3 to $5 to post, depending on the category");
  });

  it("says nothing when fees are set but not collected, or nothing is on offer", () => {
    expect(label({ propertyListingFee: 5, allowLivePublishWithPendingPayment: true })).toBeNull();
    expect(label({}, [])).toBeNull();
  });

  it("leaves Featured to the US seller and keeps it pre-selected in India", () => {
    expect(MARKETS.us.preselectFeatured).toBe(false);
    expect(MARKETS.in.preselectFeatured).toBe(true);
  });
});
