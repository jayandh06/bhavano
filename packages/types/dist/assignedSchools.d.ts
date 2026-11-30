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
/** Kept beside the names, so the pick lists can be shown again: the national id of the district found from the map location, or two
 * of them separated by a comma where elementary and secondary districts differ. Not a question, and never shown. */
export declare const SCHOOL_DISTRICT_ID_KEY = "schoolDistrictId";
export declare const SCHOOL_DISTRICT_ID_PATTERN: RegExp;
/** What the server answers for a map location: the district there and its public schools, each list alphabetical. A school in a
 * list is only one of the district's schools, not necessarily the one that serves the address. */
export interface SchoolListsDto {
    district: {
        id: string;
        name: string;
    } | null;
    elementary: string[];
    middle: string[];
    high: string[];
}
/** Shown in a form when a new location cleared the school answers. */
export declare const SCHOOL_DISTRICT_CHANGED_NOTE = "This location is in a different school district, so the school answers were cleared.";
/** Shown when the pin's district could not be looked up and some school answers are already filled in. */
export declare const SCHOOL_LOOKUP_FAILED_NOTE = "The school district couldn't be looked up for this location. Check these answers.";
/** The credit the lists' licence (ODC-By) asks for. */
export declare const SCHOOL_LIST_CREDIT = "School lists: U.S. Department of Education data via the Urban Institute's Education Data Portal (ODC-By).";
export declare const SCHOOL_LIST_CREDIT_URL = "https://educationdata.urban.org/documentation/";
/** Beside the boxes in a posting or edit form. */
export declare const SCHOOL_FORM_NOTE = "Enter only the schools this address is assigned to. Check with the district if unsure.";
/** Under the names on a listing page. */
export declare const SCHOOL_VIEW_NOTE = "Stated by the person who posted this ad. School boundaries change. Confirm with the school district.";
export declare const SCHOOL_FIELDS: FieldDef[];
/** Why a typed school name is refused, or null. Blank is fine: the questions are optional. */
export declare function schoolNameIssue(label: string, value: unknown): string | null;
/** The school answers an admin should look at, as typed. */
export declare function schoolNamesToReview(attributes: Record<string, unknown> | null | undefined): string[];
/**
 * The form's answers after looking up a location. The first lookup fills an empty district box and keeps anything typed. A location
 * in a different district than the one remembered replaces the district and clears the three schools (`cleared`, so the poster can
 * be told).
 */
export declare function applySchoolLookup(attributes: Record<string, string | string[]>, district: SchoolListsDto["district"]): {
    attributes: Record<string, string | string[]>;
    cleared: boolean;
};
/** The answers without the school ones, for anything that must not see them. */
export declare function withoutSchoolAnswers<T extends Record<string, unknown>>(attributes: T): T;
