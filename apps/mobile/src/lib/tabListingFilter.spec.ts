import { homeTabs } from "../components/home/categories";
import { tabListingFilter } from "./tabListingFilter";

describe("the US Commercial tab", () => {
  it("is offered in the US alone, with lease before sale", () => {
    const tab = homeTabs("us").find((t) => t.value === "commercial")!;
    expect(tab.label).toBe("Commercial");
    expect(tab.subFilter.options.map((o) => o.label)).toEqual(["For lease", "For sale"]);
    expect(homeTabs("in").some((t) => t.value === "commercial")).toBe(false);
  });

  it("asks for all commercial space, or the lease or sale half of it", () => {
    expect(tabListingFilter("commercial", {})).toEqual({ category: "commercial" });
    expect(tabListingFilter("commercial", { deal: "rentLease" })).toEqual({ homeCategory: "rentLease", propertyType: "commercial" });
    expect(tabListingFilter("commercial", { deal: "buy" })).toEqual({ homeCategory: "buy", propertyType: "commercial" });
  });

  it("leaves the other tabs asking as before", () => {
    expect(tabListingFilter("all", { propertyType: "house" })).toEqual({ homeCategory: undefined, propertyType: undefined });
    expect(tabListingFilter("buy", { propertyType: "house" })).toEqual({ homeCategory: "buy", propertyType: "house" });
    expect(tabListingFilter("pg", { propertyType: "house" })).toEqual({ homeCategory: "pg", propertyType: undefined });
  });
});
