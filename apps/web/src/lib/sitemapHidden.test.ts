import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ListingSitemapEntry } from "@bhavano/types";

const entries = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("@/lib/bff", () => ({ fetchListingsSitemap: async () => entries.list, fetchCities: async () => [] }));
vi.mock("@/lib/marketRobots", () => ({ buildMarket: () => ({ id: "us", indexable: true }) }));

import sitemap from "@/app/sitemap";

const entry = (slug: string, extra: Partial<ListingSitemapEntry> = {}) =>
  ({ id: `id-${slug}`, slug, category: "apartment", transactionType: "rent", area: "Loop", cityName: "Chicago", updatedAt: "2026-12-10T00:00:00.000Z", ...extra }) as ListingSitemapEntry;

describe("the sitemap and listings nobody can contact", () => {
  beforeEach(() => {
    entries.list = [];
  });

  it("leaves them out and keeps the rest", async () => {
    entries.list = [entry("shown"), entry("hidden", { hiddenFromBrowse: true })];
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls.some((u) => u.includes("shown-id-shown"))).toBe(true);
    expect(urls.some((u) => u.includes("id-hidden"))).toBe(false);
  });

  it("does not list a browse page that only they would fill", async () => {
    entries.list = [entry("shown"), entry("hidden", { cityName: "Boston", hiddenFromBrowse: true })];
    const urls = (await sitemap()).map((e) => e.url.toLowerCase());
    expect(urls.some((u) => u.includes("chicago"))).toBe(true);
    expect(urls.some((u) => u.includes("boston"))).toBe(false);
  });
});
