import type { ListingCategory, TransactionType } from "@bhavano/types";

/** The words admin Listings uses, shared by the table (client) and the filter chips (server). */
export const CATEGORY_LABELS: Record<ListingCategory, string> = {
  house: "House",
  apartment: "Apartment",
  villa: "Villa",
  condo: "Condo / Co-op",
  townhouse: "Townhouse",
  multifamily: "Multi-family",
  manufactured: "Manufactured home",
  room: "Room for rent",
  plot: "Plot",
  pg: "PG / Hostel",
  storage: "Storage",
  coworking: "Coworking",
  commercial: "Commercial",
  furniture: "Furniture",
  interiors: "Interiors",
};

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  buy: "Buy",
  sell: "Sell",
  rent: "Rent",
  lease: "Lease",
};

export const STATUS_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Any status" },
  { value: "active", label: "Active" },
  { value: "sold", label: "Sold" },
  { value: "rented", label: "Rented" },
  { value: "deactivated", label: "Deactivated" },
];

export const FEATURED_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Any" },
  { value: "now", label: "Featured now" },
  { value: "ended", label: "Was featured (ended)" },
  { value: "ever", label: "Ever featured" },
  { value: "never", label: "Never featured" },
];
