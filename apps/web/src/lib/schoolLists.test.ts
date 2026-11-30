import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/home/StaticPageLayout", () => ({
  StaticPageLayout: ({ title, children }: { title: string; children: unknown }) => [title, children],
  PageSection: ({ heading, children }: { heading: string; children: unknown }) => [heading, children],
}));
import { applyPinLookup, filterSchools, schoolPointKey } from "@bhavano/types/assignedSchools";
import { MARKETS } from "@bhavano/types/market";
import { UsPrivacy } from "@/components/legal/UsPrivacy";

const NAMES = ["Anderson High School", "Austin High School", "O Henry Middle", "Peña Elementary", "St. Mary's Elementary"];

describe("narrowing a school list", () => {
  it("offers everything before anything is typed, and again when the box holds a listed name", () => {
    expect(filterSchools(NAMES, "")).toEqual(NAMES);
    expect(filterSchools(NAMES, "Austin High School")).toEqual(NAMES);
  });

  it("matches the starts of words in any order", () => {
    expect(filterSchools(NAMES, "high aus")).toEqual(["Austin High School"]);
    expect(filterSchools(NAMES, "an")).toEqual(["Anderson High School"]);
  });

  it.each([
    ["pena", "Peña Elementary"],
    ["st marys", "St. Mary's Elementary"],
    ["ohenry", "O Henry Middle"],
    ["o'henry", "O Henry Middle"],
  ])("ignores accents and punctuation: %s", (typed, name) => {
    expect(filterSchools(NAMES, typed)).toEqual([name]);
  });

  it("keeps the list's order, putting no school forward", () => {
    expect(filterSchools(NAMES, "high")).toEqual(["Anderson High School", "Austin High School"]);
  });

  it("offers nothing for a school that is not listed", () => {
    expect(filterSchools(NAMES, "Montessori of the Hills")).toEqual([]);
  });
});

describe("a map point", () => {
  it("is the same within about a metre and absent without a pin", () => {
    expect(schoolPointKey({ lat: 30.267201, lng: -97.743102 })).toBe(schoolPointKey({ lat: 30.267204, lng: -97.743104 }));
    expect(schoolPointKey(null)).toBeNull();
  });
});

describe("looking up a saved listing's pin", () => {
  const austin = { id: "4808940", name: "Austin ISD" };

  it("writes nothing over answers saved without a district", () => {
    const attributes = { highSchool: "Austin High" };
    expect(applyPinLookup(attributes, austin, true).attributes).toBe(attributes);
    expect(applyPinLookup(attributes, austin, false).attributes.schoolDistrictId).toBe("4808940");
  });

  it("still corrects a remembered district", () => {
    const moved = applyPinLookup({ schoolDistrictId: "4823640", highSchool: "A" }, austin, true);
    expect(moved).toEqual({ attributes: { schoolDistrictId: "4808940", schoolDistrict: "Austin ISD" }, cleared: true });
  });
});

describe("the US privacy policy", () => {
  const render = (asked: boolean) => {
    const was = MARKETS.us.assignedSchools;
    MARKETS.us.assignedSchools = asked;
    try {
      return renderToStaticMarkup(createElement(UsPrivacy));
    } finally {
      MARKETS.us.assignedSchools = was;
    }
  };

  it("mentions the Census lookup only while the school questions are asked", () => {
    expect(render(false)).not.toContain("Census");
    expect(render(true)).toContain("U.S. Census Bureau");
  });
});
