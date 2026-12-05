import { describe, expect, it } from "vitest";
import { listingMetaDescription, listingMetaTitle } from "./listingMetaText";

const base = {
  title: "Croissance Hub",
  category: "coworking" as const,
  area: "RBI Layout",
  cityName: "Bengaluru",
  price: "Contact for price",
  priceQualifier: "",
  priceOnRequest: true,
  specs: ["Hot desk"],
};

describe("listingMetaTitle", () => {
  it("adds type, area and city to a bare name", () => {
    expect(listingMetaTitle(base, "in").text).toBe("Croissance Hub – Coworking in RBI Layout, Bengaluru");
  });

  it("does not repeat what the seller already said", () => {
    const title = "2BHK flat in HSR Layout, Bengaluru";
    expect(listingMetaTitle({ ...base, title, category: "apartment", area: "HSR Layout" }, "in")).toEqual({
      text: title,
      branded: true,
    });
  });

  it("adds only the missing city", () => {
    const listing = { ...base, title: "Vega Girls PG Shaniwar Peth", category: "pg" as const, area: "Shaniwar Peth", cityName: "Pune" };
    expect(listingMetaTitle(listing, "in").text).toBe("Vega Girls PG Shaniwar Peth – Pune");
  });

  it("stays within the limit for a long seller title", () => {
    const listing = {
      ...base,
      title: "Fully furnished ready to operate restaurant for lease 900 sq ft with parking",
      category: "commercial" as const,
      area: "Sainik Farm",
      cityName: "Delhi NCR",
    };
    const { text, branded } = listingMetaTitle(listing, "in");
    expect(text.length).toBeLessThanOrEqual(65);
    // No room for the area beside the type without cutting the name to nothing.
    expect(text.endsWith("… – Commercial Space in Delhi NCR")).toBe(true);
    expect(branded).toBe(false);
  });

  it("keeps the area when cutting the title would drop it", () => {
    const title = "Cove Offices | Coworking Space | Private Offices | Bangalore | Whitefield";
    const { text } = listingMetaTitle({ ...base, title, area: "Whitefield" }, "in");
    expect(text.endsWith("… – Whitefield, Bengaluru")).toBe(true);
    expect(text.length).toBeLessThanOrEqual(65);
  });

  it("leaves no joining word before the ellipsis", () => {
    const title = "Sri Sai Viradhya – Premium 3 BHK Apartments in Uppal, Hyderabad";
    const { text } = listingMetaTitle({ ...base, title, category: "apartment", area: "Peerzadiguda", cityName: "Hyderabad" }, "in");
    expect(text).not.toMatch(/ in…/);
    expect(text).toContain("Peerzadiguda");
  });

  it("reads P G as PG", () => {
    const { text } = listingMetaTitle({ ...base, title: "SURYA PALACE P G", category: "pg" }, "in");
    expect(text).toBe("SURYA PALACE P G – RBI Layout, Bengaluru");
  });

  it("calls a plot Land in the US", () => {
    expect(listingMetaTitle({ ...base, title: "Corner lot", category: "plot" }, "us").text).toContain("– Land in");
  });
});

describe("listingMetaDescription", () => {
  it("leaves out a price on request", () => {
    expect(listingMetaDescription(base, "Desks by the day.", "in")).toBe(
      "Coworking in RBI Layout, Bengaluru. Desks by the day.",
    );
  });

  it("gives the price when there is one", () => {
    const priced = { ...base, price: "₹6,000", priceQualifier: "/ month", priceOnRequest: false };
    expect(listingMetaDescription(priced, "", "in")).toBe(
      "Coworking in RBI Layout, Bengaluru, ₹6,000 / month. Croissance Hub: Hot desk.",
    );
  });
});
