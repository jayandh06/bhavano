import type { FieldDef } from "./categoryFields";
/**
 * The schools the poster of a US home says it is assigned to (docs/plans/us-assigned-schools.md, phase 1). A school's name is a
 * fact; comment about schools can steer families toward or away from areas (Fair Housing). So these are names only, always
 * optional, shown as the poster's own statement, never searched on, and never given to the AI description writer.
 *
 * Whether the questions are asked at all is the market's `assignedSchools` switch. Only types are imported from categoryFields,
 * which imports the US field list that uses this file.
 */
export declare const SCHOOL_NAME_MAX_LENGTH = 80;
export declare const SCHOOL_FIELD_KEYS: readonly ["schoolDistrict", "elementarySchool", "middleSchool", "highSchool"];
/** Beside the boxes in a posting or edit form. */
export declare const SCHOOL_FORM_NOTE = "Enter only the schools this address is assigned to. Check with the district if unsure.";
/** Under the names on a listing page. */
export declare const SCHOOL_VIEW_NOTE = "Stated by the person who posted this ad. School boundaries change. Confirm with the school district.";
export declare const SCHOOL_FIELDS: FieldDef[];
/** Why a typed school name is refused, or null. Blank is fine: the questions are optional. */
export declare function schoolNameIssue(label: string, value: unknown): string | null;
/** The school answers an admin should look at, as typed. */
export declare function schoolNamesToReview(attributes: Record<string, unknown> | null | undefined): string[];
/** The answers without the school ones, for anything that must not see them. */
export declare function withoutSchoolAnswers<T extends Record<string, unknown>>(attributes: T): T;
