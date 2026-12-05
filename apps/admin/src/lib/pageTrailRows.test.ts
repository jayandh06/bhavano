import { describe, expect, it } from "vitest";
import { formatTimeOnPage, trailRows } from "./pageTrail";

const t = (min: number, sec = 0) => new Date(Date.UTC(2026, 11, 5, 10, min, sec)).toISOString();

describe("trailRows", () => {
  it("gives each page the time until the next page, and marks entry and exit", () => {
    const rows = trailRows([
      { path: "/", query: null, createdAt: t(0) },
      { path: "/bengaluru/buy", query: null, createdAt: t(0, 40) },
      { path: "/listings/abc", query: null, createdAt: t(2, 50) },
    ]);
    expect(rows.map((r) => [r.pv.path, r.timeOnPageMs, r.isEntry, r.isExit])).toEqual([
      ["/", 40_000, true, false],
      ["/bengaluru/buy", 130_000, false, false],
      ["/listings/abc", null, false, true],
    ]);
  });

  it("folds consecutive filter changes on one page into a row showing the filters they ended on", () => {
    const rows = trailRows([
      { path: "/bengaluru/buy", query: null, createdAt: t(0) },
      { path: "/bengaluru/buy", query: "bedrooms=2", createdAt: t(0, 20) },
      { path: "/bengaluru/buy", query: "bedrooms=3", createdAt: t(0, 30) },
      { path: "/listings/abc", query: null, createdAt: t(1) },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ index: 1, folded: 2, foldedFilterChanges: true, timeOnPageMs: 60_000 });
    expect(rows[0].pv.query).toBe("bedrooms=3");
    expect(rows[1].index).toBe(4);
  });

  it("does not fold across an event marker, and events get no time on page", () => {
    const rows = trailRows([
      { path: "/listings/abc", query: null, createdAt: t(0) },
      { path: "/login-nudge?event=shown&surface=card", query: null, createdAt: t(0, 5) },
      { path: "/listings/abc", query: null, createdAt: t(0, 30) },
    ]);
    expect(rows).toHaveLength(3);
    expect(rows[1]).toMatchObject({ isEvent: true, timeOnPageMs: null, isEntry: false, isExit: false });
    // Time on page skips the event: from the first view to the next page.
    expect(rows[0].timeOnPageMs).toBe(30_000);
  });

  it("treats a gap over 30 minutes as leaving and coming back", () => {
    const rows = trailRows([
      { path: "/", query: null, createdAt: t(0) },
      { path: "/premium", query: null, createdAt: t(45) },
    ]);
    expect(rows.map((r) => [r.timeOnPageMs, r.isEntry, r.isExit])).toEqual([
      [null, true, true],
      [null, true, true],
    ]);
  });

  it("leaves the last page unmarked when the trail was cut short", () => {
    const rows = trailRows([{ path: "/", query: null, createdAt: t(0) }], { complete: false });
    expect(rows[0]).toMatchObject({ isEntry: true, isExit: false });
  });
});

describe("formatTimeOnPage", () => {
  it("reads naturally", () => {
    expect(formatTimeOnPage(8_000)).toBe("8s");
    expect(formatTimeOnPage(130_000)).toBe("2m 10s");
    expect(formatTimeOnPage(120_000)).toBe("2m");
    expect(formatTimeOnPage(65 * 60_000)).toBe("1h 5m");
  });
});
