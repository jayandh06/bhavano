/** `<title>` wording for plain locality pages (`/{city}/{area}`), naming what the locality has. India only for now.
 * See docs/plans/organic-traffic-plan-2026-12.md. */
import type { ListingCategory, ListingSitemapEntry } from "@bhavano/types";

const AREA_TYPE_LABELS: Partial<Record<ListingCategory, string>> = {
  apartment: "Flats",
  house: "Houses",
  villa: "Villas",
  plot: "Plots",
  commercial: "Commercial Space",
  pg: "PG",
  coworking: "Coworking",
  storage: "Storage",
  furniture: "Furniture",
};

function joinNames(names: string[]): string {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

/** "Flats, PG & Plots for Rent and Sale in Ghatlodiya, Ahmedabad", naming only what the locality has, the commonest first.
 * With no inventory to read, it falls back to "Property for Rent and Sale in …". */
export function areaMetaTitle(entries: ListingSitemapEntry[], areaName: string, cityName: string): string {
  const here = entries.filter(
    (e) => e.cityName === cityName && e.area === areaName && AREA_TYPE_LABELS[e.category] !== undefined,
  );
  const counts = new Map<ListingCategory, number>();
  for (const e of here) counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
  const types = [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([category]) => AREA_TYPE_LABELS[category]!);
  const rent = here.some((e) => e.transactionType === "rent" || e.transactionType === "lease");
  const sale = here.some((e) => e.transactionType === "sell" || e.transactionType === "buy");
  const intent = rent === sale ? "for Rent and Sale" : rent ? "for Rent" : "for Sale";
  const place = areaName.toLowerCase() === cityName.toLowerCase() ? cityName : `${areaName}, ${cityName}`;
  return `${joinNames(types) || "Property"} ${intent} in ${place}`;
}
