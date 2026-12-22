import { describe, expect, it } from "vitest";
import { rolloutBucket } from "@bhavano/types/loginNudge";
import { normalizeRolloutPercent, parsePostFormVariant, postFormTrackLabel, resolvePostFormVariant } from "./postFormVariant";

describe("normalizeRolloutPercent", () => {
  it("keeps whole numbers from 0 to 100", () => {
    for (const n of [0, 1, 25, 50, 100]) expect(normalizeRolloutPercent(n)).toBe(n);
  });

  it("caps and floors out-of-range numbers", () => {
    expect(normalizeRolloutPercent(250)).toBe(100);
    expect(normalizeRolloutPercent(-5)).toBe(0);
  });

  it("treats anything that is not a whole number as nobody, so a bad value cannot switch the new form on for everyone", () => {
    for (const bad of [undefined, null, "", "50", NaN, 12.5, Infinity, {}, [50]]) expect(normalizeRolloutPercent(bad)).toBe(0);
  });
});

describe("parsePostFormVariant", () => {
  it("accepts only v1, v2 and guided; the removed v3 is ignored", () => {
    expect(parsePostFormVariant("v1")).toBe("v1");
    expect(parsePostFormVariant("v2")).toBe("v2");
    expect(parsePostFormVariant("guided")).toBe("guided");
    for (const bad of [undefined, null, "", "V2", "v3", "v4", "new", ["v2"], 2]) expect(parsePostFormVariant(bad)).toBeNull();
  });
});

describe("resolvePostFormVariant", () => {
  it("gives an admin the newest form, v2, by default, whatever the percentage", () => {
    expect(resolvePostFormVariant({ isAdmin: true, override: null, percent: 0, viewerKey: "x" })).toBe("v2");
    expect(resolvePostFormVariant({ isAdmin: true, override: null, percent: 100, viewerKey: "" })).toBe("v2");
    expect(resolvePostFormVariant({ isAdmin: true, override: null, percent: 50, viewerKey: "visitor-1" })).toBe("v2");
  });

  it("lets an admin choose any version, so they can look at the others", () => {
    for (const version of ["v1", "v2"] as const) {
      expect(resolvePostFormVariant({ isAdmin: true, override: version, percent: 0, viewerKey: "x" })).toBe(version);
      expect(resolvePostFormVariant({ isAdmin: true, override: version, percent: 100, viewerKey: "" })).toBe(version);
    }
  });

  it("lets an explicit override win over the rollout for everyone else", () => {
    expect(resolvePostFormVariant({ override: "v2", percent: 0, viewerKey: "x" })).toBe("v2");
    expect(resolvePostFormVariant({ override: "v1", percent: 100, viewerKey: "x" })).toBe("v1");
  });

  it("shows v1 to everyone at 0% and v2 to everyone at 100%", () => {
    expect(resolvePostFormVariant({ override: null, percent: 0, viewerKey: "abc" })).toBe("v1");
    expect(resolvePostFormVariant({ override: null, percent: 100, viewerKey: "abc" })).toBe("v2");
    expect(resolvePostFormVariant({ override: null, percent: 100, viewerKey: "" })).toBe("v2");
  });

  it("keeps a visitor in the same group every time, decided by their bucket", () => {
    const key = "visitor-42";
    const bucket = rolloutBucket(key);
    expect(resolvePostFormVariant({ override: null, percent: bucket, viewerKey: key })).toBe("v1");
    expect(resolvePostFormVariant({ override: null, percent: bucket + 1, viewerKey: key })).toBe("v2");
    const again = resolvePostFormVariant({ override: null, percent: 30, viewerKey: key });
    expect(resolvePostFormVariant({ override: null, percent: 30, viewerKey: key })).toBe(again);
  });

  it("gives a visitor with no viewer key the known form below 100%", () => {
    expect(resolvePostFormVariant({ override: null, percent: 50, viewerKey: "" })).toBe("v1");
  });

  it("splits a population roughly in proportion to the percentage", () => {
    let v2 = 0;
    for (let i = 0; i < 2000; i++) {
      if (resolvePostFormVariant({ override: null, percent: 50, viewerKey: `visitor-${i}-${i * 7919}` }) === "v2") v2++;
    }
    expect(v2).toBeGreaterThan(800);
    expect(v2).toBeLessThan(1200);
  });
});

describe("resolvePostFormVariant with the guided questions", () => {
  const resolve = (viewerKey: string, percent: number, guidedPercent: number) =>
    resolvePostFormVariant({ override: null, percent, guidedPercent, viewerKey });
  const visitors = Array.from({ length: 2000 }, (_, i) => `visitor-${i}-${i * 7919}`);

  it("changes nothing at 0%, and is everyone at 100%", () => {
    for (const key of visitors.slice(0, 200)) expect(resolve(key, 50, 0)).toBe(resolvePostFormVariant({ override: null, percent: 50, viewerKey: key }));
    expect(resolve("", 50, 100)).toBe("guided");
    expect(resolve("abc", 100, 100)).toBe("guided");
  });

  it("takes its share from the original form first, leaving v2 visitors where they are", () => {
    for (const key of visitors) if (resolve(key, 50, 0) === "v2") expect(resolve(key, 50, 50)).toBe("v2");
    expect(visitors.filter((key) => resolve(key, 50, 50) === "v1")).toHaveLength(0);
    const guided = visitors.filter((key) => resolve(key, 50, 10) === "guided").length;
    expect(guided).toBeGreaterThan(130);
    expect(guided).toBeLessThan(270);
  });

  it("wins where it overlaps v2, so a v2 share of 100 can still be tested against", () => {
    const seen = new Set(visitors.map((key) => resolve(key, 100, 50)));
    expect(seen).toEqual(new Set(["guided", "v2"]));
  });

  it("is not forced on admins or on visitors with no viewer key", () => {
    expect(resolvePostFormVariant({ isAdmin: true, override: null, percent: 0, guidedPercent: 100, viewerKey: "" })).toBe("v2");
    expect(resolve("", 0, 50)).toBe("v1");
  });
});

describe("postFormTrackLabel", () => {
  it("labels admin sessions `admin` so they never count towards the v1 / v2 comparison", () => {
    expect(postFormTrackLabel("v2", true)).toBe("admin");
    expect(postFormTrackLabel("v2", false)).toBe("v2");
    expect(postFormTrackLabel("v1", false)).toBe("v1");
  });
});
