import { describe, expect, it } from "vitest";
import { columnsParamFor, defaultSortFor, hrefForTab, listingFiltersFor, parseTab, parseUnpaid, waitingText } from "./listingTabs";

describe("listing tabs", () => {
  it("falls back to Needs review, and ignores an unknown split", () => {
    expect(parseTab({ tab: "nope" })).toBe("needsReview");
    expect(parseUnpaid({ unpaid: "nope" })).toBeUndefined();
  });

  it("applies the split only on Awaiting payment", () => {
    expect(listingFiltersFor({ unpaid: "preview" }, "awaitingPayment")).toMatchObject({ publishState: "pending_checkout", unpaid: "preview" });
    expect(listingFiltersFor({ unpaid: "preview" }, "flagged").unpaid).toBeUndefined();
  });

  it("limits Needs review to recent ads, and never Awaiting payment", () => {
    expect(listingFiltersFor({}, "needsReview").createdFrom).toBeTruthy();
    expect(listingFiltersFor({}, "awaitingPayment").createdFrom).toBeUndefined();
  });

  it("carries filters to another tab, but not the page or the split", () => {
    const href = hrefForTab({ tab: "awaitingPayment", unpaid: "preview", page: "3", search: "flat", createdFrom: "" }, "flagged");
    expect(Object.fromEntries(new URL(href, "http://x").searchParams)).toEqual({ tab: "flagged", search: "flat", createdFrom: "" });
    expect(hrefForTab({}, "awaitingPayment", "payment")).toBe("/?tab=awaitingPayment&unpaid=payment");
  });

  it("starts Awaiting payment with the oldest ad and its own columns", () => {
    expect(defaultSortFor("awaitingPayment")).toBe("createdAt_asc");
    expect(defaultSortFor("needsReview")).toBe("createdAt_desc");
    expect(columnsParamFor("awaitingPayment")).toBe("payCols");
    expect(columnsParamFor("all")).toBe("cols");
  });

  it("writes waiting time in the largest useful units", () => {
    expect([0, 59, 60, 1439, 1440, 3060].map(waitingText)).toEqual(["0 min", "59 min", "1 h", "23 h", "1 d", "2 d 3 h"]);
  });
});
