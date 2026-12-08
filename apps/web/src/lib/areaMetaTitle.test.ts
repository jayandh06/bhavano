import { describe, expect, it } from "vitest";
import type { ListingSitemapEntry } from "@bhavano/types";
import { areaMetaTitle } from "./areaMetaTitle";

describe("locality page title", () => {
  const entry = (category: ListingSitemapEntry["category"], transactionType: ListingSitemapEntry["transactionType"], area = "Ghatlodiya") =>
    ({ id: "1", slug: "s", category, transactionType, cityName: "Ahmedabad", area, updatedAt: "" }) as ListingSitemapEntry;

  it("names the types in the locality, commonest first, and rent or sale", () => {
    const entries = [entry("plot", "sell"), entry("pg", "rent"), entry("apartment", "rent"), entry("apartment", "sell")];
    expect(areaMetaTitle(entries, "Ghatlodiya", "Ahmedabad")).toBe("Flats, PG & Plots for Rent and Sale in Ghatlodiya, Ahmedabad");
  });

  it("says only what is there, ignoring other localities", () => {
    expect(areaMetaTitle([entry("pg", "rent"), entry("villa", "sell", "Bodakdev")], "Ghatlodiya", "Ahmedabad")).toBe(
      "PG for Rent in Ghatlodiya, Ahmedabad",
    );
  });

  it("falls back when the inventory cannot be read", () => {
    expect(areaMetaTitle([], "Ghatlodiya", "Ahmedabad")).toBe("Property for Rent and Sale in Ghatlodiya, Ahmedabad");
  });
});
