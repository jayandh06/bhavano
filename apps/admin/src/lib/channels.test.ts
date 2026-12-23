import { describe, expect, it } from "vitest";
import { CHANNELS, type ChannelRow } from "@bhavano/types/channels";
import { CHANNEL_GROUPS, shareLabel, shares, unpaid } from "./channels";

const row = (channel: ChannelRow["channel"], n: number, visits: number | null = n): ChannelRow => ({ channel, visits, signups: n, listings: n, payments: n, sales: n * 10, compared: null });
const rows = [row("google_ads", 90), row("search", 9), row("direct", 1)];
const totals = { visits: 100, signups: 100, listings: 100, payments: 100, sales: 1000 };

describe("channels", () => {
  it("gives every channel its own colour", () => {
    expect(new Set(CHANNELS.map((c) => CHANNEL_GROUPS[c].color)).size).toBe(CHANNELS.length);
  });
  it("shares out a measure, and says nothing when there is nothing to share", () => {
    expect(shares({ rows, totals }, "sales")?.map((s) => s.percent)).toEqual([90, 9, 1]);
    expect(shares({ rows, totals: { ...totals, visits: null } }, "visits")).toBeNull();
    expect(shares({ rows, totals: { ...totals, sales: 0 } }, "sales")).toBeNull();
  });
  it("never calls something that happened 0%", () => {
    expect([shareLabel(0.2), shareLabel(93.6), shareLabel(0)]).toEqual(["under 1%", "94%", "0%"]);
  });
  it("adds up the channels that are not ads", () => {
    expect(unpaid(rows)).toEqual({ visits: 10, signups: 10, listings: 10, payments: 10, sales: 100 });
    expect(unpaid([row("search", 1, null)]).visits).toBeNull();
  });
});
