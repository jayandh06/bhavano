/** `<title>` and meta description wording for ad pages and plain locality pages, so they name what people search for: the type of
 * place and where it is. India only for now. See docs/plans/organic-traffic-plan-2026-12.md. */
import type { ListingCategory, ListingSitemapEntry, TransactionType } from "@bhavano/types";

/** Search engines truncate a meta description around 160 characters, and a description can now be 4000. Cuts at a word boundary
 * rather than mid-word; a string already inside the limit is returned untouched. */
export function truncateForMeta(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** What one ad is called, and what a title that already says so looks like. */
const AD_TYPES: Partial<Record<ListingCategory, { label: string; said: RegExp }>> = {
  house: { label: "House", said: /\bhouse\b/i },
  apartment: { label: "Flat", said: /\b(flat|apartment)\b/i },
  villa: { label: "Villa", said: /\bvilla\b/i },
  plot: { label: "Plot", said: /\b(plot|land|site)\b/i },
  commercial: { label: "Commercial Space", said: /\b(commercial|shop|office|showroom|warehouse|godown)\b/i },
  pg: { label: "PG", said: /\bpg\b/i },
  coworking: { label: "Coworking Space", said: /\bco-?working\b/i },
  storage: { label: "Storage Space", said: /\bstorage\b/i },
  furniture: { label: "Furniture", said: /\bfurniture\b/i },
  interiors: { label: "Interior Services", said: /\binteriors?\b/i },
};

/** PG, coworking and interiors need no "for Rent": the name already says what is on offer. */
const NO_INTENT = new Set<ListingCategory>(["pg", "coworking", "interiors"]);

function intentOf(category: ListingCategory, transactionType: TransactionType): string {
  if (NO_INTENT.has(category)) return "";
  if (transactionType === "rent") return "for Rent";
  if (transactionType === "lease") return "for Lease";
  return "for Sale";
}

interface AdPlace {
  title: string;
  category: ListingCategory;
  transactionType: TransactionType;
  area: string;
  cityName: string;
}

function mentions(text: string, name: string): boolean {
  const plain = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
  return plain(text).includes(plain(name));
}

function typePhrase({ category, transactionType }: AdPlace): string {
  const label = AD_TYPES[category]?.label ?? "Property";
  return [label, intentOf(category, transactionType)].filter(Boolean).join(" ");
}

function fullPlace({ area, cityName }: AdPlace): string {
  return area.toLowerCase() === cityName.toLowerCase() ? cityName : `${area}, ${cityName}`;
}

/** "Mithra mens hostel – PG in Sri, Chennai". The seller's words lead; only what they leave unsaid is added. */
export function listingMetaTitle(input: AdPlace): string {
  // Sellers' stray spaces and line breaks do not belong in a <title>.
  const ad = { ...input, title: input.title.replace(/\s+/g, " ").trim() };
  // What is certain to survive the shortening below.
  const kept = truncateForMeta(ad.title, 40);
  const hasArea = mentions(kept, ad.area);
  const hasCity = mentions(kept, ad.cityName);
  if (hasArea && hasCity) return truncateForMeta(ad.title, 60);

  const sameName = ad.area.toLowerCase() === ad.cityName.toLowerCase();
  const place = [hasArea || sameName ? null : ad.area, hasCity ? null : ad.cityName].filter(Boolean).join(", ");
  const type = AD_TYPES[ad.category];
  const saysType = !!type?.said.test(kept) && (NO_INTENT.has(ad.category) || /\b(rent|sale|sell|lease)\b/i.test(kept));
  const suffix = saysType ? place : [typePhrase(ad), place && `in ${place}`].filter(Boolean).join(" ");
  if (!suffix) return truncateForMeta(ad.title, 60);
  return `${truncateForMeta(ad.title, Math.max(40, 67 - suffix.length))} – ${suffix}`;
}

/** Leads with the type and the place. A price on request is left out rather than opening the snippet with "Contact for price". */
export function listingMetaDescription(
  ad: AdPlace & { price: string; priceQualifier: string; priceOnRequest: boolean; ownDescription: string; specs: string[] },
): string {
  const price = ad.priceOnRequest ? "" : [ad.price, ad.priceQualifier].filter(Boolean).join(" ");
  const lead = `${typePhrase(ad)} in ${fullPlace(ad)}${price ? `, ${price}` : ""}.`;
  if (ad.ownDescription) return truncateForMeta(`${lead} ${ad.ownDescription}`);
  // With no seller-written description every similar ad in an area would read the same, so its own title leads
  // (flagged as duplicates by a site audit, 2026-10-20).
  const specs = ad.specs.length ? ` ${ad.specs.join(", ")}.` : "";
  return truncateForMeta(`${ad.title}: ${lead}${specs}`);
}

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
