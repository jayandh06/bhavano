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

/** The answers without the school ones, for anything that must not see them. */
export function withoutSchoolAnswers<T extends Record<string, unknown>>(attributes: T): T {
  const rest: Record<string, unknown> = { ...attributes };
  for (const key of SCHOOL_FIELD_KEYS) delete rest[key];
  return rest as T;
}
