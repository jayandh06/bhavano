import { describe, expect, it } from "vitest";
import {
  columnsParamFor,
  createdRangeFor,
  defaultSortFor,
  hrefForTab,
  listingFilterChips,
  listingFiltersFor,
  listingViewKey,
  listingsExportHref,
  parseTab,
  parseUnpaid,
  waitingText,
} from "./listingTabs";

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

  it("names the same list on every page, and another one once a filter or the tab changes", () => {
    const first = listingViewKey({ createdFrom: "", createdTo: "" }, "all");
    const fromPageButton = { createdFrom: "", createdTo: "", search: "", status: "", userId: "", updatedFrom: "", bulkImport: "exclude" };
    expect(listingViewKey({ ...fromPageButton, page: "2", sort: "price_asc", limit: "50" }, "all")).toBe(first);
    expect(listingViewKey({ ...fromPageButton, search: "flat" }, "all")).not.toBe(first);
    expect(listingViewKey(fromPageButton, "flagged")).not.toBe(first);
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

describe("listing filter chips", () => {
  const names = { cities: [{ id: "c1", name: "Pune" }], areas: [{ id: "a1", name: "Baner" }] };
  type Tab = Parameters<typeof listingFilterChips>[1];
  const chips = (sp: Record<string, string>, tab: Tab = "awaitingClaim") => listingFilterChips(sp, tab, names);
  const text = (sp: Record<string, string>, tab?: Tab) => chips(sp, tab).map((c) => `${c.label}: ${c.value}`);

  it("shows nothing for a tab's own defaults", () => {
    expect(text({ tab: "all", sort: "price_asc", limit: "50", cols: "title", bulkImport: "exclude", search: "", unpaid: "preview" })).toEqual([]);
    expect(text(createdRangeFor({}, "needsReview") as Record<string, string>, "needsReview")).toEqual([]);
    expect(text({}, "needsReview")).toEqual([]);
  });

  it("names what is on, in words", () => {
    expect(
      text({
        userId: "u1", userLabel: "Asha", search: "flat", status: "sold", category: "pg", transactionType: "rent", cityId: "c1",
        areaId: "a1", boosted: "now", bulkImport: "only",
      }),
    ).toEqual([
      "User: Asha", "Bulk imports: only", "Title: flat", "Listing status: Sold", "Category: PG / Hostel", "Transaction: Rent",
      "City: Pune", "Area: Baner", "Featured: Featured now",
    ]);
  });

  it("shows a date range, also one carried to a tab that has none of its own", () => {
    expect(text({ createdFrom: "2026-12-01", createdTo: "2026-12-01" }, "awaitingPayment")).toEqual(["Created: 2026-12-01"]);
    expect(text({ createdFrom: "2026-12-01", createdTo: "" }, "needsReview")).toEqual(["Created: from 2026-12-01"]);
    expect(text({ updatedFrom: "2026-12-01", updatedTo: "2026-12-03" })).toEqual(["Modified: 2026-12-01 to 2026-12-03"]);
  });

  it("removes one filter, keeping the rest and dropping the page; a city takes its area along", () => {
    const [city, area] = chips({ tab: "awaitingClaim", cityId: "c1", areaId: "a1", sort: "price_asc", page: "3" });
    expect(city.removeHref).toBe("/?tab=awaitingClaim&sort=price_asc");
    expect(area.removeHref).toBe("/?tab=awaitingClaim&cityId=c1&sort=price_asc");
    expect(chips({ search: "x" })[0].removeHref).toBe("/?__clearFilters=1");
  });

  it("exports the whole list: its tab, filters, order and emptied dates, not its page or columns", () => {
    const sp = {
      search: "flat", sort: "price_asc", page: "2", limit: "50", cols: "title", createdFrom: "", userLabel: "Asha", __skipRemember: "1",
    };
    expect(listingsExportHref(sp, "needsReview")).toBe("/listings/export?search=flat&sort=price_asc&createdFrom=&tab=needsReview");
  });
});
