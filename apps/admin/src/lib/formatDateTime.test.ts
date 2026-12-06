import { afterEach, describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatShortDate } from "./formatDateTime";

const originalMarket = process.env.MARKET;
afterEach(() => {
  if (originalMarket === undefined) delete process.env.MARKET;
  else process.env.MARKET = originalMarket;
});

describe("formatDateTime", () => {
  it("renders India in IST, as before", () => {
    delete process.env.MARKET;
    expect(formatDateTime("2026-09-02T12:06:00Z")).toBe("2 Sept 2026, 5:36 pm IST");
    expect(formatDate("2026-09-02T20:00:00Z")).toBe("3 Sept 2026");
  });

  it("renders the US in Eastern time, EDT or EST by the timestamp's own date", () => {
    process.env.MARKET = "us";
    expect(formatDateTime("2026-09-02T12:06:00Z")).toBe("Sep 2, 2026, 8:06 AM EDT");
    expect(formatDateTime("2026-12-06T17:30:00Z")).toBe("Dec 6, 2026, 12:30 PM EST");
    // 03:00 UTC on the 3rd is still the evening of the 2nd in New York.
    expect(formatDate("2026-09-03T03:00:00Z")).toBe("Sep 2, 2026");
    expect(formatShortDate("2026-09-03T03:00:00Z")).toBe("Sep 2, 2026");
  });
});
