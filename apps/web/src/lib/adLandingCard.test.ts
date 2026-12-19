import { describe, expect, it } from "vitest";
import { adLandingCopy, adLandingPostHref, resolveAdLandingIntent } from "./adLandingCard";

describe("ad landing card by market", () => {
  it("reads each market's own ad group ids", () => {
    const sell = { gclid: "x", adgroupid: "202706173117" };
    expect(resolveAdLandingIntent(sell, "us")).toEqual({ intent: "sell_property", preview: false });
    expect(resolveAdLandingIntent(sell, "in")).toEqual({ intent: "generic", preview: false });
    expect(resolveAdLandingIntent({ gclid: "x", adgroupid: "202706172717" }, "us")?.intent).toBe("rent_home");
  });

  it("gives the Tier 3A ad groups the same cards as the groups they were copied from", () => {
    const card = (adgroupid: string) => resolveAdLandingIntent({ gclid: "x", adgroupid }, "in")?.intent;
    expect(card("202849940773")).toBe("rent_home");
    expect(card("211402804748")).toBe("rent_pg");
    expect(card("206554643681")).toBe("rent_commercial");
    expect(card("206554643721")).toBe("sell_property");
  });

  it("shows nothing without an ad click", () => {
    expect(resolveAdLandingIntent({}, "us")).toBeNull();
  });

  it("never uses India's wording in the US", () => {
    for (const intent of ["generic", "sell_property", "rent_home", "rent_pg"] as const) {
      expect(adLandingCopy(intent, "us").headline).not.toMatch(/brokerage|flat|PG/);
    }
  });

  it("hands the landing city on to the post form", () => {
    expect(adLandingPostHref("rent_home", "austin-tx")).toBe("/post?from=ad_landing_card&city=austin-tx");
    expect(adLandingPostHref("rent_home")).toBe("/post?from=ad_landing_card");
  });
});
