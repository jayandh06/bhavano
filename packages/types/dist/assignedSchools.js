"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SCHOOL_FIELDS = exports.SCHOOL_VIEW_NOTE = exports.SCHOOL_FORM_NOTE = exports.SCHOOL_FIELD_KEYS = exports.SCHOOL_NAME_MAX_LENGTH = void 0;
exports.schoolNameIssue = schoolNameIssue;
exports.schoolNamesToReview = schoolNamesToReview;
exports.withoutSchoolAnswers = withoutSchoolAnswers;
/**
 * The schools the poster of a US home says it is assigned to (docs/plans/us-assigned-schools.md, phase 1). A school's name is a
 * fact; comment about schools can steer families toward or away from areas (Fair Housing). So these are names only, always
 * optional, shown as the poster's own statement, never searched on, and never given to the AI description writer.
 *
 * Whether the questions are asked at all is the market's `assignedSchools` switch. Only types are imported from categoryFields,
 * which imports the US field list that uses this file.
 */
exports.SCHOOL_NAME_MAX_LENGTH = 80;
exports.SCHOOL_FIELD_KEYS = ["schoolDistrict", "elementarySchool", "middleSchool", "highSchool"];
/** Beside the boxes in a posting or edit form. */
exports.SCHOOL_FORM_NOTE = "Enter only the schools this address is assigned to. Check with the district if unsure.";
/** Under the names on a listing page. */
exports.SCHOOL_VIEW_NOTE = "Stated by the person who posted this ad. School boundaries change. Confirm with the school district.";
const school = (key, label, placeholder) => ({
    key,
    label,
    type: "text",
    section: "schools",
    format: "schoolName",
    maxLength: exports.SCHOOL_NAME_MAX_LENGTH,
    compact: true,
    placeholder,
});
exports.SCHOOL_FIELDS = [
    school("schoolDistrict", "School district", "e.g. Austin ISD"),
    school("elementarySchool", "Elementary school", "School name only"),
    school("middleSchool", "Middle school", "School name only"),
    school("highSchool", "High school", "School name only"),
];
/** Letters in any language, digits, spaces and the punctuation school names use. No line breaks, "@" or ":". */
const NAME_CHARACTERS = /^[\p{L}\p{M}\p{N} .'’\-&,()/#]+$/u;
const WEB_ADDRESS = /www\.|\b[\p{L}\p{N}-]+\.(com|org|net|edu|gov|us|io|co)\b/iu;
/** Why a typed school name is refused, or null. Blank is fine: the questions are optional. */
function schoolNameIssue(label, value) {
    if (value === undefined || value === null || value === "")
        return null;
    if (typeof value !== "string")
        return `${label} must be a school name`;
    const name = value.trim();
    if (name.length > exports.SCHOOL_NAME_MAX_LENGTH)
        return `${label} must be ${exports.SCHOOL_NAME_MAX_LENGTH} characters or fewer`;
    if (name && (!NAME_CHARACTERS.test(name) || WEB_ADDRESS.test(name))) {
        return `${label}: enter the school's name only, without web addresses or symbols`;
    }
    return null;
}
/** A rating or praise typed where a name belongs. Real names can contain these words, so such an entry is shown to an admin
 * rather than refused. */
const PRAISE = /\d+\s*\/\s*10\b|\b(top[- ]?rated|rated|rating|best|great|excellent|amazing|award[- ]winning|safe|famil(y|ies))\b/i;
/** The school answers an admin should look at, as typed. */
function schoolNamesToReview(attributes) {
    return exports.SCHOOL_FIELD_KEYS.map((key) => attributes?.[key]).filter((value) => typeof value === "string" && PRAISE.test(value));
}
/** The answers without the school ones, for anything that must not see them. */
function withoutSchoolAnswers(attributes) {
    const rest = { ...attributes };
    for (const key of exports.SCHOOL_FIELD_KEYS)
        delete rest[key];
    return rest;
}
