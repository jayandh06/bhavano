import type { SchoolListsDto } from "@bhavano/types/assignedSchools";

/** The pick list each school question draws from. The district has none: it is filled from the map and can be retyped. */
export const SCHOOL_LIST_OF: Record<string, "elementary" | "middle" | "high"> = {
  elementarySchool: "elementary",
  middleSchool: "middle",
  highSchool: "high",
};

export type SchoolLists = Pick<SchoolListsDto, "elementary" | "middle" | "high">;

const words = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}|['’.]/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/**
 * The names to offer for what has been typed, in the list's own (alphabetical) order: every typed word must start some word of the
 * name, ignoring accents, apostrophes and punctuation. A box holding a whole name from the list offers the whole list again, so
 * another can be chosen.
 */
export function filterSchools(names: string[], typed: string): string[] {
  const query = words(typed);
  if (query.length === 0 || names.includes(typed)) return names;
  return names.filter((name) => {
    const parts = words(name);
    const joined = parts.join("");
    return query.every((word) => parts.some((part) => part.startsWith(word)) || joined.startsWith(word));
  });
}

/** One key per map point (about a metre), to tell whether an answer is still about the pin on screen. */
export function pointKey(point: { lat: number; lng: number } | null | undefined): string | null {
  return point ? `${point.lat.toFixed(5)},${point.lng.toFixed(5)}` : null;
}
