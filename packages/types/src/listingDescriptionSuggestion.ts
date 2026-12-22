import type { ListingCategory, TransactionType } from "./index";
import { formatArea, type AreaUnit } from "./areaUnit";
import { categoryFieldsFor, formatFieldValue } from "./categoryFields";
import { suggestListingTitle } from "./listingTitleSuggestion";
import type { MarketId } from "./market";

/** Shortest "what would a visitor love" answer worth building a description around. */
export const DESCRIPTION_NOTE_MIN_LENGTH = 10;

/**
 * A description written from the seller's own words plus the facts they already gave, for the guided posting flow
 * (docs/plans/post-ad-guided-conversation.md, decision 3). It needs no sign-in, unlike the AI writer.
 *
 * Their words always lead, and without them there is nothing to show (null): text made only from a template would read the
 * same on every ad, and these descriptions are on indexed listing pages.
 */
export function suggestListingDescription(input: {
  note: string;
  category: ListingCategory | null;
  transactionType: TransactionType | null;
  attributes: Record<string, unknown>;
  area: string;
  city: string;
  marketId: MarketId;
}): string | null {
  const note = input.note.trim();
  const { category, transactionType, attributes, marketId } = input;
  if (!category || !transactionType || note.length < DESCRIPTION_NOTE_MIN_LENGTH) return null;

  const fields = categoryFieldsFor(category, marketId);
  const text = (key: string): string => {
    const field = fields.find((f) => f.key === key);
    const value = attributes[key];
    if (!field || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) return "";
    return formatFieldValue(field, value, marketId);
  };
  const area = (key: string): string => {
    const n = Number(attributes[key]);
    if (!text(key) || !(n > 0)) return "";
    return formatArea(n, (attributes[`${key}Unit`] as AreaUnit | undefined) ?? "sqft", marketId);
  };

  const facts: string[] = [];
  const size = area("carpetAreaSqft") || area("sqft") || area("plotAreaSqft") || area("sizeSqft");
  if (size) facts.push(size);
  const baths = Number(text("bathrooms"));
  if (baths > 0) facts.push(`${baths} ${baths === 1 ? "bathroom" : "bathrooms"}`);
  const floor = text("floor");
  if (floor) {
    const total = Number(text("totalFloors"));
    facts.push(`${/floor$/i.test(floor) ? floor : `${floor} floor`}${total > 0 ? ` of ${total}` : ""}`);
  }
  if (text("entranceFacing")) facts.push(`${text("entranceFacing")} facing`);
  if (text("unitCount")) facts.push(`${text("unitCount")} units`);
  for (const key of ["purpose", "sharingType", "seatType", "roomType", "bathroom", "condition", "serviceType"]) {
    if (text(key)) facts.push(text(key));
  }

  const headline = suggestListingTitle({ category, transactionType, attributes, area: input.area, city: input.city, marketId });
  const sentence = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);
  const opening = sentence(note.charAt(0).toUpperCase() + note.slice(1));
  const closing = [headline ? sentence(headline) : "", facts.length > 0 ? sentence(facts.join(", ")) : ""].filter(Boolean).join(" ");
  return closing ? `${opening}\n\n${closing}` : opening;
}
