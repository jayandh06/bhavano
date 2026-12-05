import { describe, expect, it } from "vitest";
import { activeFilterChips, columnResetHref, columnToggleHref, visiblePageVisitColumns } from "./pageVisitColumns";
import { CLEAR_FILTERS_PARAM } from "./rememberedFilters";

const DEFAULTS = ["time", "user", "email", "phone", "pages", "device", "source", "medium", "campaign", "adGroup", "landingPath", "city"];

const labels = {
  identity: { logged_in: "Logged in only" },
  traffic: { any: "Everything", humans: "Humans only" },
  highlight: { ad: "Ad posted (live or pending)" },
  device: { "mobile:ios": "Mobile (iOS)" },
  campaigns: { "111": "Sell Villa" },
  adGroups: { "222": "Ad Group 1.3" },
};

describe("visiblePageVisitColumns", () => {
  it("uses the defaults with no ?cols=", () => {
    expect([...visiblePageVisitColumns(undefined)]).toEqual(DEFAULTS);
  });

  it("keeps known keys, drops unknown ones, and always keeps time", () => {
    expect([...visiblePageVisitColumns("ip,nonsense,email")].sort()).toEqual(["email", "ip", "time"]);
  });

  it("falls back to the defaults when nothing in ?cols= is known", () => {
    expect([...visiblePageVisitColumns("nonsense,")]).toEqual(DEFAULTS);
  });
});

describe("column links", () => {
  it("adds a column in registry order and keeps other params, dropping page", () => {
    const visible = visiblePageVisitColumns(undefined);
    const href = columnToggleHref({ source: "google", page: "3" }, visible, "ip");
    const params = new URL(href, "http://x").searchParams;
    expect(params.get("source")).toBe("google");
    expect(params.get("page")).toBeNull();
    expect(params.get("cols")).toBe("time,user,email,phone,pages,device,source,medium,campaign,adGroup,landingPath,ip,city");
  });

  it("writes no ?cols= when the result is the default set", () => {
    const visible = visiblePageVisitColumns("time,user,email,phone,pages,device,source,medium,campaign,adGroup,landingPath,ip,city");
    const href = columnToggleHref({ source: "google" }, visible, "ip");
    expect(new URL(href, "http://x").searchParams.get("cols")).toBeNull();
  });

  it("never produces a bare /page-visits, which would restore remembered filters", () => {
    expect(columnResetHref({ cols: "time,ip" })).toBe(`/page-visits?${CLEAR_FILTERS_PARAM}=1`);
  });
});

describe("activeFilterChips", () => {
  it("lists only filters that are on, with readable values", () => {
    const chips = activeFilterChips(
      { traffic: "any", identity: "logged_in", campaignId: "111,999", deviceType: "mobile:ios", source: "google", from: "2026-12-01" },
      { defaultTraffic: "humans", labels },
    );
    expect(chips.map((c) => [c.label, c.value])).toEqual([
      ["Identity", "Logged in only"],
      ["Traffic", "Everything"],
      ["Device", "Mobile (iOS)"],
      ["Campaign", "Sell Villa, 999"],
      ["Source", "google"],
    ]);
  });

  it("skips defaults: traffic equal to the default, identity any, highlight all", () => {
    const chips = activeFilterChips({ traffic: "humans", identity: "any", highlight: "all" }, { defaultTraffic: "humans", labels });
    expect(chips).toEqual([]);
  });

  it("removing a chip drops that filter (and its dependants) but keeps the rest", () => {
    const [campaign] = activeFilterChips(
      { campaignId: "111", adGroupId: "222", city: "Pune", page: "2" },
      { defaultTraffic: "humans", labels },
    );
    const params = new URL(campaign.removeHref, "http://x").searchParams;
    expect(params.get("campaignId")).toBeNull();
    expect(params.get("adGroupId")).toBeNull();
    expect(params.get("city")).toBe("Pune");
    expect(params.get("page")).toBeNull();
  });

  it("removing the last filter links to an explicit clear, not a bare path", () => {
    const [chip] = activeFilterChips({ source: "google" }, { defaultTraffic: "humans", labels });
    expect(chip.removeHref).toBe(`/page-visits?${CLEAR_FILTERS_PARAM}=1`);
  });

  it("shows the user's label rather than their id", () => {
    const [chip] = activeFilterChips({ userId: "cuid123", userLabel: "Asha (98xxx)" }, { defaultTraffic: "humans", labels });
    expect(chip.value).toBe("Asha (98xxx)");
  });
});
