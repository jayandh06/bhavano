import type { FieldDef } from "./categoryFields";

/**
 * The schools the poster of a US home says it is assigned to (docs/plans/us-assigned-schools.md, phase 1). A school's name is a
 * fact; comment about schools can steer families toward or away from areas (Fair Housing). So these are names only, always
 * optional, shown as the poster's own statement, never searched on, and never given to the AI description writer.
 *
 * Whether the questions are asked at all is the market's `assignedSchools` switch. Only types are imported from categoryFields,
 * which imports the US field list that uses this file.
 */

export const SCHOOL_NAME_MAX_LENGTH = 80;

export const SCHOOL_FIELD_KEYS = ["schoolDistrict", "elementarySchool", "middleSchool", "highSchool"] as const;

/** Kept beside the names, so the pick lists can be shown again: the national id of the district found from the map location, or two
 * of them separated by a comma where elementary and secondary districts differ. Not a question, and never shown. */
export const SCHOOL_DISTRICT_ID_KEY = "schoolDistrictId";
export const SCHOOL_DISTRICT_ID_PATTERN = /^\d{7}(,\d{7}){0,2}$/;

/** What the server answers for a map location: the district there and its public schools, each list alphabetical. A school in a
 * list is only one of the district's schools, not necessarily the one that serves the address. */
export interface SchoolListsDto {
  district: { id: string; name: string } | null;
  elementary: string[];
  middle: string[];
  high: string[];
}

/** Shown in a form when a new location cleared the school answers. */
export const SCHOOL_DISTRICT_CHANGED_NOTE = "This location is in a different school district, so the school answers were cleared.";

/** Shown when the pin's district could not be looked up and some school answers are already filled in. */
export const SCHOOL_LOOKUP_FAILED_NOTE = "The school district couldn't be looked up for this location. Check these answers.";

/** The credit the lists' licence (ODC-By) asks for. */
export const SCHOOL_LIST_CREDIT = "School lists: U.S. Department of Education data via the Urban Institute's Education Data Portal (ODC-By).";
export const SCHOOL_LIST_CREDIT_URL = "https://educationdata.urban.org/documentation/";

/** Beside the boxes in a posting or edit form. */
export const SCHOOL_FORM_NOTE = "Enter only the schools this address is assigned to. Check with the district if unsure.";

/** Under the names on a listing page. */
export const SCHOOL_VIEW_NOTE = "Stated by the person who posted this ad. School boundaries change. Confirm with the school district.";

const school = (key: (typeof SCHOOL_FIELD_KEYS)[number], label: string, placeholder: string): FieldDef => ({
  key,
  label,
  type: "text",
  section: "schools",
  format: "schoolName",
  maxLength: SCHOOL_NAME_MAX_LENGTH,
  compact: true,
  placeholder,
});

export const SCHOOL_FIELDS: FieldDef[] = [
  school("schoolDistrict", "School district", "e.g. Austin ISD"),
  school("elementarySchool", "Elementary school", "School name only"),
  school("middleSchool", "Middle school", "School name only"),
  school("highSchool", "High school", "School name only"),
];

/** Letters in any language, digits, spaces and the punctuation school names use. No line breaks, "@" or ":". */
const NAME_CHARACTERS = /^[\p{L}\p{M}\p{N} .'’\-&,()/#]+$/u;
const WEB_ADDRESS = /www\.|\b[\p{L}\p{N}-]+\.(com|org|net|edu|gov|us|io|co)\b/iu;

/** Why a typed school name is refused, or null. Blank is fine: the questions are optional. */
export function schoolNameIssue(label: string, value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return `${label} must be a school name`;
  const name = value.trim();
  if (name.length > SCHOOL_NAME_MAX_LENGTH) return `${label} must be ${SCHOOL_NAME_MAX_LENGTH} characters or fewer`;
  if (name && (!NAME_CHARACTERS.test(name) || WEB_ADDRESS.test(name))) {
    return `${label}: enter the school's name only, without web addresses or symbols`;
  }
  return null;
}

/** A rating or praise typed where a name belongs. Real names can contain these words, so such an entry is shown to an admin
 * rather than refused. */
const PRAISE = /\d+\s*\/\s*10\b|\b(top[- ]?rated|rated|rating|best|great|excellent|amazing|award[- ]winning|safe|famil(y|ies))\b/i;

/** The school answers an admin should look at, as typed. */
export function schoolNamesToReview(attributes: Record<string, unknown> | null | undefined): string[] {
  return SCHOOL_FIELD_KEYS.map((key) => attributes?.[key]).filter((value): value is string => typeof value === "string" && PRAISE.test(value));
}

/**
 * The form's answers after looking up a location. The first lookup fills an empty district box and keeps anything typed. A location
 * in a different district than the one remembered replaces the district and clears the three schools (`cleared`, so the poster can
 * be told).
 */
export function applySchoolLookup(
  attributes: Record<string, string | string[]>,
  district: SchoolListsDto["district"],
): { attributes: Record<string, string | string[]>; cleared: boolean } {
  const before = attributes[SCHOOL_DISTRICT_ID_KEY];
  if (district ? before === district.id : !before) return { attributes, cleared: false };
  const next = { ...attributes };
  let cleared = false;
  if (before) {
    cleared = SCHOOL_FIELD_KEYS.some((key) => key !== "schoolDistrict" && Boolean(next[key]));
    for (const key of SCHOOL_FIELD_KEYS) delete next[key];
    delete next[SCHOOL_DISTRICT_ID_KEY];
  }
  if (district) {
    next[SCHOOL_DISTRICT_ID_KEY] = district.id;
    if (!next.schoolDistrict && district.name) next.schoolDistrict = district.name;
  }
  return { attributes: next, cleared };
}

/** `applySchoolLookup` for a form's pin. At the pin already saved on a listing being edited, answers saved without a district are
 * left alone, so opening the form writes nothing. */
export function applyPinLookup(
  attributes: Record<string, string | string[]>,
  district: SchoolListsDto["district"],
  atSavedPin: boolean,
): { attributes: Record<string, string | string[]>; cleared: boolean } {
  if (atSavedPin && !attributes[SCHOOL_DISTRICT_ID_KEY]) return { attributes, cleared: false };
  return applySchoolLookup(attributes, district);
}

/** The pick list each school question draws from. The district has none: it is filled from the map and can be retyped. */
export const SCHOOL_LIST_OF: Record<string, "elementary" | "middle" | "high"> = {
  elementarySchool: "elementary",
  middleSchool: "middle",
  highSchool: "high",
};

const searchWords = (text: string) =>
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
  const query = searchWords(typed);
  if (query.length === 0 || names.includes(typed)) return names;
  return names.filter((name) => {
    const parts = searchWords(name);
    const joined = parts.join("");
    return query.every((word) => parts.some((part) => part.startsWith(word)) || joined.startsWith(word));
  });
}

/** One key per map point (about a metre), to tell whether an answer is still about the pin on screen. */
export function schoolPointKey(point: { lat: number; lng: number } | null | undefined): string | null {
  return point ? `${point.lat.toFixed(5)},${point.lng.toFixed(5)}` : null;
}

/** The answers without the school ones, for anything that must not see them. */
export function withoutSchoolAnswers<T extends Record<string, unknown>>(attributes: T): T {
  const rest: Record<string, unknown> = { ...attributes };
  for (const key of [...SCHOOL_FIELD_KEYS, SCHOOL_DISTRICT_ID_KEY]) delete rest[key];
  return rest as T;
}
