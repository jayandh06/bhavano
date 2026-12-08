import { describe, expect, it } from "vitest";
import { robotsSitemaps, siteRobots } from "./marketRobots";

describe("siteRobots", () => {
  it("keeps India indexable, as the layout always had it", () => {
    expect(siteRobots("in")).toEqual({ index: true, follow: true });
  });

  it("treats an unset or unknown market as India, so a missing variable can never noindex bhavano.com", () => {
    expect(siteRobots(undefined)).toEqual({ index: true, follow: true });
    expect(siteRobots("")).toEqual({ index: true, follow: true });
    expect(siteRobots("zz")).toEqual({ index: true, follow: true });
  });

  it("lets search engines index the US", () => {
    expect(siteRobots("us")).toEqual({ index: true, follow: true });
  });
});

describe("robotsSitemaps", () => {
  it("lists the US sitemap too in India's robots.txt, the only one crawlers read for /us", () => {
    expect(robotsSitemaps("https://www.bhavano.com", "in")).toEqual(["https://www.bhavano.com/sitemap.xml", "https://www.bhavano.com/us/sitemap.xml"]);
  });

  it("lists only its own sitemap on the US build", () => {
    expect(robotsSitemaps("https://www.bhavano.com/us", "us")).toEqual(["https://www.bhavano.com/us/sitemap.xml"]);
  });
});
