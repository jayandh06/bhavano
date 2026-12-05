import { describe, expect, it } from "vitest";
import type { ListingSitemapEntry } from "@bhavano/types";
import { areaMetaTitle, listingMetaDescription, listingMetaTitle } from "./seoTitles";

const ad = {
  title: "Mithra mens hostel",
  category: "pg" as const,
  transactionType: "rent" as const,
  area: "Sri",
  cityName: "Chennai",
};

describe("ad page title", () => {
  it("adds the type and the place to a bare name", () => {
    expect(listingMetaTitle(ad)).toBe("Mithra mens hostel – PG in Sri, Chennai");
  });

  it("says sale or rent for homes", () => {
    expect(
      listingMetaTitle({ ...ad, title: "Ruby Royal Towers", category: "apartment", transactionType: "sell", area: "Mannivakkam" }),
    ).toBe("Ruby Royal Towers – Flat for Sale in Mannivakkam, Chennai");
  });

  it("adds only what the seller left unsaid", () => {
    expect(listingMetaTitle({ ...ad, title: "Vega Girls PG", area: "Shaniwar Peth", cityName: "Pune" })).toBe(
      "Vega Girls PG – Shaniwar Peth, Pune",
    );
    expect(listingMetaTitle({ ...ad, title: "Boys PG in Sri, Chennai" })).toBe("Boys PG in Sri, Chennai");
  });

  it("shortens a long title but keeps the place", () => {
    const title = listingMetaTitle({
      ...ad,
      title: "Spacious and well ventilated rooms with food and laundry for working men near the bus stand",
    });
    expect(title).toContain("… – PG in Sri, Chennai");
    expect(title.length).toBeLessThanOrEqual(75);
  });

  it("names a city once when the locality has the same name", () => {
    expect(listingMetaTitle({ ...ad, area: "Chennai" })).toBe("Mithra mens hostel – PG in Chennai");
  });
});

describe("ad page description", () => {
  const base = { ...ad, price: "Contact for price", priceQualifier: "", priceOnRequest: true, ownDescription: "", specs: ["Single"] };

  it("leaves out a price on request", () => {
    expect(listingMetaDescription(base)).toBe("Mithra mens hostel: PG in Sri, Chennai. Single.");
  });

  it("leads with type, place and price before the seller's words", () => {
    expect(
      listingMetaDescription({ ...base, price: "₹6,000", priceQualifier: "per month", priceOnRequest: false, ownDescription: "Food included." }),
    ).toBe("PG in Sri, Chennai, ₹6,000 per month. Food included.");
  });
});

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
