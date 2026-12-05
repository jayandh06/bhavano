/**
 * The <title> and meta description of a listing page (docs/plans/listing-meta-title-location.md).
 *
 * A seller's title is often only a name ("Croissance Hub"), so a search result said neither what
 * the place was nor where. What the title leaves out is added; what it already says is not repeated.
 */
import type { ListingCategory, ListingMetaDto } from "@bhavano/types";

/** Room for the text before a results page cuts it off. */
const MAX_TITLE = 65;
/** The layout appends " — Bhavano" (10 characters), so a longer title goes out without it. */
const MAX_BRANDED_TITLE = 52;
/** A seller's title is never cut shorter than this to make room for the type and place. */
const MIN_NAME = 25;
const MAX_DESCRIPTION = 160;

const TYPE_NAMES: Record<ListingCategory, string> = {
  house: "House",
  apartment: "Apartment",
  villa: "Villa",
  pg: "PG",
  storage: "Storage",
  coworking: "Coworking",
  furniture: "Furniture",
  interiors: "Interiors",
  plot: "Plot",
  commercial: "Commercial Space",
  condo: "Condo",
  townhouse: "Townhouse",
  multifamily: "Multi-Family Home",
  manufactured: "Manufactured Home",
  room: "Room",
};

/** A seller's own word for a home settles it, whichever of these it was listed under: "flat" on a
 * listing filed as a house must not gain "– House". */
const DWELLING_WORDS = /house|home|bungalow|builder floor|villa|duplex|apartment|\bflat|bhk|studio|penthouse|condo|\brooms?\b/i;

/** Words by which a seller's title has already said what the place is. */
const TYPE_WORDS: Record<ListingCategory, RegExp> = {
  house: DWELLING_WORDS,
  apartment: DWELLING_WORDS,
  villa: DWELLING_WORDS,
  pg: /\bp[\s.]?g\b|paying guest|hostel/i,
  storage: /storage|godown|warehouse|locker/i,
  coworking: /co[\s-]?working/i,
  furniture: /furniture|sofa|\bbed\b|table|chair|wardrobe/i,
  interiors: /interior/i,
  plot: /\bplots?\b|\bland\b|\bsites?\b/i,
  commercial: /commercial|office|\bshop|showroom|warehouse|godown|restaurant/i,
  condo: /condo/i,
  townhouse: /town\s?(house|home)/i,
  multifamily: /multi[\s-]?family|duplex|triplex|fourplex/i,
  manufactured: /manufactured|mobile home/i,
  room: /\broom/i,
};

function typeName(category: ListingCategory, marketId: string): string {
  return category === "plot" && marketId === "us" ? "Land" : TYPE_NAMES[category];
}

/** Cuts at a word boundary, only when there is something to gain. */
export function truncateForMeta(text: string, max = MAX_DESCRIPTION): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function words(text: string): string {
  return ` ${text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()} `;
}

type TitleInput = Pick<ListingMetaDto, "title" | "category" | "area" | "cityName">;

/** What `name` leaves unsaid, as an ending that fits beside `length` characters of it. */
function placeSuffix(listing: TitleInput, name: string, length: number, marketId: string): string {
  const said = words(name);
  const type = TYPE_WORDS[listing.category].test(name) ? "" : typeName(listing.category, marketId);
  const missing = [listing.area, listing.cityName].filter((place) => !said.includes(words(place)));

  // Fullest first; a long seller title gives up the area before the city.
  const suffixes = [missing, missing.slice(-1)].map((places) => {
    const place = places.join(", ");
    if (type) return ` – ${type}${place ? ` in ${place}` : ""}`;
    return place ? ` – ${place}` : "";
  });
  return (
    suffixes.find((s) => length + s.length <= MAX_TITLE) ??
    suffixes.find((s) => MAX_TITLE - s.length >= MIN_NAME) ??
    ""
  );
}

/** A cut that does not leave a joining word or a separator hanging before the ellipsis. */
function cutName(name: string, max: number): string {
  const cut = truncateForMeta(name, max);
  if (cut === name) return name;
  return `${cut.slice(0, -1).replace(/(\s+(in|at|for|near|with|and|of|the)|[\s,|&:;–—-])+$/i, "")}…`;
}

export function listingMetaTitle(listing: TitleInput, marketId: string): { text: string; branded: boolean } {
  const name = listing.title.replace(/\s+/g, " ").trim();
  let shown = name;
  let suffix = placeSuffix(listing, name, name.length, marketId);
  // Cutting a long title can drop the area it mentioned, so what is missing is judged again on what
  // is left. The ending only ever grows, so this settles in a couple of rounds.
  for (let round = 0; round < 3; round++) {
    shown = cutName(name, suffix ? MAX_TITLE - suffix.length : 50);
    // Infinity: the name is being cut anyway, so take the fullest ending that leaves enough of it.
    const next = placeSuffix(listing, shown, Infinity, marketId);
    if (shown === name || next === suffix || next.length < suffix.length) break;
    suffix = next;
  }

  const text = `${shown}${suffix}`;
  return { text, branded: text.length <= MAX_BRANDED_TITLE };
}

/** What and where first, the price only when there is one, then the seller's own words. Without
 * those, the listing's name leads so that similar listings in an area do not read the same. */
export function listingMetaDescription(
  listing: TitleInput & Pick<ListingMetaDto, "price" | "priceQualifier" | "priceOnRequest" | "specs">,
  /** The seller's description as plain text, or "" when they wrote none. */
  ownDescription: string,
  marketId: string,
): string {
  const price = listing.priceOnRequest ? "" : [listing.price, listing.priceQualifier].filter(Boolean).join(" ");
  const lead = `${typeName(listing.category, marketId)} in ${listing.area}, ${listing.cityName}${price ? `, ${price}` : ""}.`;
  const specs = listing.specs.join(", ");
  const rest = ownDescription || `${listing.title}${specs ? `: ${specs}` : ""}.`;
  return truncateForMeta(`${lead} ${rest}`);
}
