import { afterEach, describe, expect, it, vi } from "vitest";
import { marketDaysAgo, marketDayEnd, marketDayStart, marketToday } from "./dateRangeDefaults";

const originalMarket = process.env.MARKET;
afterEach(() => {
  vi.useRealTimers();
  if (originalMarket === undefined) delete process.env.MARKET;
  else process.env.MARKET = originalMarket;
});

describe("marketDayStart / marketDayEnd (India)", () => {
  it("widens a bare date to the IST day's first/last instant", () => {
    delete process.env.MARKET;
    expect(marketDayStart("2026-03-15")).toBe("2026-03-15T00:00:00.000+05:30");
    expect(marketDayEnd("2026-03-15")).toBe("2026-03-15T23:59:59.999+05:30");
  });

  it("passes through undefined unchanged", () => {
    expect(marketDayStart(undefined)).toBeUndefined();
    expect(marketDayEnd(undefined)).toBeUndefined();
  });
});

describe("marketDayStart / marketDayEnd (US)", () => {
  it("uses Eastern time, EST in winter and EDT in summer", () => {
    process.env.MARKET = "us";
    expect(marketDayStart("2026-12-06")).toBe("2026-12-06T00:00:00.000-05:00");
    expect(marketDayEnd("2026-12-06")).toBe("2026-12-06T23:59:59.999-05:00");
    expect(marketDayStart("2026-07-04")).toBe("2026-07-04T00:00:00.000-04:00");
  });

  it("gets the offset right on the days the clocks change", () => {
    process.env.MARKET = "us";
    expect(marketDayStart("2026-03-08")).toBe("2026-03-08T00:00:00.000-05:00");
    expect(marketDayEnd("2026-03-08")).toBe("2026-03-08T23:59:59.999-04:00");
    expect(marketDayStart("2026-11-01")).toBe("2026-11-01T00:00:00.000-04:00");
    expect(marketDayEnd("2026-11-01")).toBe("2026-11-01T23:59:59.999-05:00");
  });
});

describe("marketToday / marketDaysAgo", () => {
  it("marketDaysAgo(1) is today itself — a 1-day window", () => {
    expect(marketDaysAgo(1)).toBe(marketToday());
  });

  it("computes a fixed instant's IST calendar day correctly across the UTC offset boundary", () => {
    delete process.env.MARKET;
    // 2026-03-15T20:00:00Z is 2026-03-16T01:30 IST (+05:30) — a date that would read as the
    // *previous* day if this math were done in UTC instead of IST.
    vi.setSystemTime(new Date("2026-03-15T20:00:00.000Z"));
    expect(marketToday()).toBe("2026-03-16");
  });

  it("marketDaysAgo(7) is 6 calendar days before today, IST", () => {
    delete process.env.MARKET;
    vi.setSystemTime(new Date("2026-03-16T10:00:00.000Z")); // 2026-03-16T15:30 IST
    expect(marketToday()).toBe("2026-03-16");
    expect(marketDaysAgo(7)).toBe("2026-03-10");
  });

  it("uses the Eastern day for the US: late evening there is already tomorrow in UTC", () => {
    process.env.MARKET = "us";
    vi.setSystemTime(new Date("2026-12-07T03:00:00.000Z")); // 2026-12-06 22:00 EST
    expect(marketToday()).toBe("2026-12-06");
    expect(marketDaysAgo(7)).toBe("2026-11-30");
  });
});
