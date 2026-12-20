import { describe, expect, it } from "vitest";
import { CITY_SHARE, MAX_SPONSORS_PER_PLACE, PREVIEW_PROJECT, SPONSORED_PROJECTS, indiaDate, isCampaignRunning, pickSponsor, sponsoredProjects, type SponsoredProject, pickPreview } from "@bhavano/types/sponsored";

const now = new Date("2027-01-15T06:00:00Z");

function project(slug: string, campaign: Partial<SponsoredProject["campaign"]> = {}, citySlug = "bengaluru"): SponsoredProject {
  return { ...PREVIEW_PROJECT, slug, citySlug, campaign: { reach: "city", start: "2027-01-01", end: "2027-01-31", ...campaign } };
}

/** Plays the given values in turn. */
const rolls = (...values: number[]) => () => values.shift() ?? 0;

const pick = (projects: SponsoredProject[], citySlug: string | undefined, ...values: number[]) =>
  pickSponsor(projects, { citySlug, now, random: rolls(...values) })?.slug ?? null;

describe("pickSponsor", () => {
  it("shows nothing with no running sponsor", () => {
    expect(pick([], "bengaluru")).toBeNull();
    expect(pick([project("old", { end: "2027-01-14" }), project("later", { start: "2027-01-16" })], "bengaluru")).toBeNull();
  });

  it("keeps a city sponsor to its own city", () => {
    expect(pick([project("a")], "bengaluru", 0.1)).toBe("a");
    expect(pick([project("a")], "chennai", 0.1)).toBeNull();
    expect(pick([project("a")], undefined, 0.1)).toBeNull();
  });

  it("gives each city sponsor an equal slice", () => {
    const all = [project("a"), project("b")];
    expect(pick(all, "bengaluru", 0.49)).toBe("a");
    expect(pick(all, "bengaluru", 0.5)).toBe("b");
  });

  it("splits views between city and Pan India when a city has both", () => {
    const all = [project("city"), project("india", { reach: "india" }, "pune")];
    expect(pick(all, "bengaluru", CITY_SHARE - 0.01, 0)).toBe("city");
    expect(pick(all, "bengaluru", CITY_SHARE, 0)).toBe("india");
    expect(pick(all, "chennai", 0)).toBe("india");
    expect(pick(all, undefined, 0)).toBe("india");
  });

  it("lets an exclusive sponsor take its group's share", () => {
    const all = [project("shared"), project("only", { exclusive: true })];
    expect(pick(all, "bengaluru", 0)).toBe("only");
    expect(pick(all, "bengaluru", 0.99)).toBe("only");
  });

  it("rotates no more than four", () => {
    const all = Array.from({ length: MAX_SPONSORS_PER_PLACE + 2 }, (_, i) => project(`p${i}`));
    expect(pick(all, "bengaluru", 0.999)).toBe(`p${MAX_SPONSORS_PER_PLACE - 1}`);
  });
});

describe("campaign dates", () => {
  it("counts days in India, both ends included", () => {
    expect(indiaDate(new Date("2027-01-31T18:29:00Z"))).toBe("2027-01-31");
    expect(indiaDate(new Date("2027-01-31T18:30:00Z"))).toBe("2027-02-01");
    expect(isCampaignRunning(project("a"), new Date("2026-12-31T18:30:00Z"))).toBe(true);
    expect(isCampaignRunning(project("a"), new Date("2027-01-31T18:30:00Z"))).toBe(false);
  });
});

describe("sponsoredProjects", () => {
  it("never shows the sample in production", () => {
    expect(sponsoredProjects({ SPONSORED_PREVIEW: "1", NODE_ENV: "production" })).toEqual(SPONSORED_PROJECTS);
    expect(sponsoredProjects({ NODE_ENV: "development" })).toEqual(SPONSORED_PROJECTS);
    expect(sponsoredProjects({ SPONSORED_PREVIEW: "1", NODE_ENV: "development" })).toContain(PREVIEW_PROJECT);
  });

  it("has unique slugs and no more than four per place", () => {
    const slugs = SPONSORED_PROJECTS.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});

describe("pickPreview", () => {
  const now = new Date("2026-12-20T06:00:00Z");

  it("shows an admin the sample in its own city only", () => {
    expect(pickPreview([], { citySlug: "bengaluru", now })).toBe(PREVIEW_PROJECT);
    expect(pickPreview([], { citySlug: "chennai", now })).toBeNull();
    expect(pickPreview([], { now })).toBeNull();
  });

  it("puts a sponsor that has not started ahead of the sample, and ignores a finished one", () => {
    const upcoming = { ...PREVIEW_PROJECT, slug: "soon", campaign: { reach: "india" as const, start: "2027-01-01", end: "2027-03-31" } };
    const ended = { ...upcoming, slug: "old", campaign: { reach: "india" as const, start: "2026-01-01", end: "2026-02-01" } };
    expect(pickPreview([ended, upcoming], { now })?.slug).toBe("soon");
    expect(pickPreview([ended], { now })).toBeNull();
  });
});
