import { describe, expect, it } from "vitest";
import { getMarket } from "@bhavano/types/market";
import type { AdsAndSalesCampaignRow } from "@bhavano/types/adsAndSales";
import { adsAndSalesQuery, axisTicks, change, deviceName, finePercent, hourLabel, money, netSales, percent, periodDays, periodsFor, pointLabel, sortCampaigns } from "./adsAndSales";

const IN = getMarket("in");
const US = getMarket("us");

describe("periodDays", () => {
  it("covers months that differ in length and the turn of the year", () => {
    expect(periodDays("last_month", "2027-01-15", {})).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(periodDays("last_month", "2027-03-31", {})).toEqual({ from: "2027-02-01", to: "2027-02-28" });
    expect(periodDays("30d", "2026-12-22", {})).toEqual({ from: "2026-11-23", to: "2026-12-22" });
  });

  it("starts the financial year in April", () => {
    expect(periodDays("fytd", "2027-02-01", {}).from).toBe("2026-04-01");
    expect(periodDays("fytd", "2027-04-01", {}).from).toBe("2027-04-01");
    expect(periodsFor(US).some((p) => p.value === "fytd")).toBe(false);
  });

  it("ignores custom dates that are not dates", () => {
    expect(periodDays("custom", "2026-12-22", { from: "2026-02-30", to: "2026-13-01" })).toEqual({ from: "2026-11-23", to: "2026-12-22" });
  });
});

describe("wording", () => {
  it("names hours and devices", () => {
    expect([0, 9, 12, 23].map(hourLabel)).toEqual(["12 am", "9 am", "12 pm", "11 pm"]);
    expect([deviceName("MOBILE"), deviceName("SOMETHING_NEW")]).toEqual(["Phone", "Other"]);
    expect([finePercent(1, 30), finePercent(1, 0)]).toEqual(["3.3%", "–"]);
  });

  it("keeps small amounts readable and rounds the rest", () => {
    expect(money(IN, 12.345)).toBe("₹12.35");
    expect(money(US, 0.4)).toBe("$0.40");
    expect(money(IN, 123456.7)).toBe("₹1,23,457");
    expect(money(IN, -250.4)).toBe("-₹250");
  });

  it("gives no percentage where there is nothing to divide by", () => {
    expect(change(10, 0)).toBeNull();
    expect(change(null, 10)).toBeNull();
    expect(change(150, 100)).toBe("+50%");
    expect(change(-50, -100)).toBe("+50%");
    expect(percent(10, null)).toBe("–");
  });

  it("says when a day or week is still running", () => {
    expect(pointLabel(IN, "day", { start: "2026-12-22", end: "2026-12-22", partial: true })).toContain("(so far)");
    expect(pointLabel(IN, "week", { start: "2026-12-14", end: "2026-12-20", partial: false })).toMatch(/14 Dec to 20 Dec 2026/);
  });
});

describe("axisTicks", () => {
  it("uses round steps and always reaches the largest value", () => {
    expect(axisTicks(9200)).toEqual([0, 2500, 5000, 7500, 10000]);
    expect(axisTicks(1.4)).toEqual([0, 0.5, 1, 1.5]);
    expect(axisTicks(0)).toEqual([0, 1]);
    for (const max of [0.003, 7, 99, 100, 95040, 1234567]) expect(axisTicks(max).at(-1)).toBeGreaterThanOrEqual(max);
  });
});

describe("adsAndSalesQuery", () => {
  it("reads the URL once for the page and the download, dropping what is not valid", () => {
    const { period, campaigns, query } = adsAndSalesQuery(US, { period: "fytd", campaigns: "12,x,34", bucket: "year", compare: "off" }, "2026-12-22");
    expect([period, campaigns]).toEqual(["this_month", ["12", "34"]]);
    expect(query).toEqual({ from: "2026-12-01", to: "2026-12-22", bucket: undefined, compare: "off", campaigns: "12,34", yearStartMonth: "1" });
  });
});

describe("sortCampaigns", () => {
  const row = (name: string, spend: number | null, sales: number): AdsAndSalesCampaignRow => ({ id: name, name, spend, clicks: 1, sales, payments: 1, refunds: 0, signups: 0, adsPosted: 0 });
  const rows = [row("a", 10, 1), row("none", null, 9), row("b", 20, 5)];

  it("puts rows without spend last in both directions", () => {
    expect(sortCampaigns(rows, "spend_desc").map((r) => r.name)).toEqual(["b", "a", "none"]);
    expect(sortCampaigns(rows, "spend_asc").map((r) => r.name)).toEqual(["a", "b", "none"]);
    expect(sortCampaigns(rows, "sales_desc")[0].name).toBe("none");
  });

  it("sets sales after refunds against spend", () => {
    expect(netSales({ sales: 10, refunds: 4 })).toBe(6);
    expect(sortCampaigns([row("a", 10, 9), { ...row("b", 10, 20), refunds: 15 }], "ratio_desc")[0].name).toBe("a");
  });

  it("falls back to spend for anything else in the URL", () => {
    expect(sortCampaigns(rows, "constructor_asc").at(-1)?.name).toBe("none");
  });
});
