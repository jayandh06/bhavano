import { describe, expect, it } from "vitest";
import type { BulkAd } from "./listingBulkActions";
import { readSelection, toBulkAd, toggledSelection, withSelected } from "./listingSelection";

const ad = (id: string) => ({ id, title: `Ad ${id}` }) as BulkAd;
const page = ["a", "b", "c", "d"].map(ad);
const ids = (ads: BulkAd[]) => ads.map((a) => a.id).sort().join("");

describe("listing selection", () => {
  it("ticks and unticks one ad, leaving ads from other pages alone", () => {
    expect(ids(toggledSelection([ad("z")], page, "b", null))).toBe("bz");
    expect(ids(toggledSelection([ad("z"), ad("b")], page, "b", null))).toBe("z");
  });

  it("gives the whole Shift range the clicked ad's new state, in either direction", () => {
    expect(ids(toggledSelection([ad("a")], page, "c", "a"))).toBe("abc");
    expect(ids(toggledSelection([ad("d")], page, "b", "d"))).toBe("bcd");
    expect(ids(toggledSelection(page, page, "c", "b"))).toBe("ad");
  });

  it("treats Shift as a plain click when the last ad clicked is not on this page", () => {
    expect(ids(toggledSelection([], page, "c", "z"))).toBe("c");
  });

  it("selects or clears a page without touching the others", () => {
    expect(ids(withSelected([ad("z"), ad("a")], page, true))).toBe("abcdz");
    expect(ids(withSelected([ad("z"), ad("a")], page, false))).toBe("z");
  });

  it("drops a selection made with other filters, and anything unreadable", () => {
    const raw = JSON.stringify({ view: "one", ads: [ad("a")] });
    expect(ids(readSelection(raw, "one"))).toBe("a");
    expect(readSelection(raw, "two")).toEqual([]);
    expect(readSelection("{nope", "one")).toEqual([]);
    expect(readSelection(null, "one")).toEqual([]);
  });

  it("stores nothing about the owner", () => {
    const row = { ...ad("a"), owner: { name: "Asha", phone: "+919800000000" }, awaitingPayment: { remindersSent: 1, fee: 50 } };
    expect(JSON.stringify(toBulkAd(row as unknown as BulkAd))).not.toMatch(/Asha|9800000000|fee/);
  });
});
