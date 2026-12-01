import type { HomeCategoryFilter, ListingCategory, PropertyTypeFilter } from "@bhavano/types";
import type { HomeTabValue } from "../components/home/categories";

/** What a home tab and its own choice ask the server for. */
export function tabListingFilter(
  tab: HomeTabValue,
  chosen: { propertyType?: PropertyTypeFilter; deal?: "rentLease" | "buy" },
): { homeCategory?: HomeCategoryFilter; propertyType?: PropertyTypeFilter; category?: ListingCategory } {
  if (tab === "commercial") {
    // Lease or sale is a tab filtered to one property type; both together is the category itself.
    return chosen.deal ? { homeCategory: chosen.deal, propertyType: "commercial" } : { category: "commercial" };
  }
  return {
    homeCategory: tab === "all" ? undefined : tab,
    propertyType: tab === "buy" || tab === "rentLease" ? chosen.propertyType : undefined,
  };
}
