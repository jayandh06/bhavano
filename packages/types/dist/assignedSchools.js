"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SCHOOL_LIST_OF = exports.SCHOOL_FIELDS = exports.SCHOOL_VIEW_NOTE = exports.SCHOOL_FORM_NOTE = exports.SCHOOL_LIST_CREDIT_URL = exports.SCHOOL_LIST_CREDIT = exports.SCHOOL_LOOKUP_FAILED_NOTE = exports.SCHOOL_DISTRICT_CHANGED_NOTE = exports.SCHOOL_DISTRICT_ID_PATTERN = exports.SCHOOL_DISTRICT_ID_KEY = exports.SCHOOL_FIELD_KEYS = exports.SCHOOL_NAME_MAX_LENGTH = void 0;
exports.schoolNameIssue = schoolNameIssue;
exports.schoolNamesToReview = schoolNamesToReview;
exports.applySchoolLookup = applySchoolLookup;
exports.applyPinLookup = applyPinLookup;
exports.filterSchools = filterSchools;
exports.schoolPointKey = schoolPointKey;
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
/** Kept beside the names, so the pick lists can be shown again: the national id of the district found from the map location, or two
 * of them separated by a comma where elementary and secondary districts differ. Not a question, and never shown. */
exports.SCHOOL_DISTRICT_ID_KEY = "schoolDistrictId";
exports.SCHOOL_DISTRICT_ID_PATTERN = /^\d{7}(,\d{7}){0,2}$/;
/** Shown in a form when a new location cleared the school answers. */
exports.SCHOOL_DISTRICT_CHANGED_NOTE = "This location is in a different school district, so the school answers were cleared.";
/** Shown when the pin's district could not be looked up and some school answers are already filled in. */
exports.SCHOOL_LOOKUP_FAILED_NOTE = "The school district couldn't be looked up for this location. Check these answers.";
/** The credit the lists' licence (ODC-By) asks for. */
exports.SCHOOL_LIST_CREDIT = "School lists: U.S. Department of Education data via the Urban Institute's Education Data Portal (ODC-By).";
exports.SCHOOL_LIST_CREDIT_URL = "https://educationdata.urban.org/documentation/";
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
/**
 * The form's answers after looking up a location. The first lookup fills an empty district box and keeps anything typed. A location
 * in a different district than the one remembered replaces the district and clears the three schools (`cleared`, so the poster can
 * be told).
 */
function applySchoolLookup(attributes, district) {
    const before = attributes[exports.SCHOOL_DISTRICT_ID_KEY];
    if (district ? before === district.id : !before)
        return { attributes, cleared: false };
    const next = { ...attributes };
    let cleared = false;
    if (before) {
        cleared = exports.SCHOOL_FIELD_KEYS.some((key) => key !== "schoolDistrict" && Boolean(next[key]));
        for (const key of exports.SCHOOL_FIELD_KEYS)
            delete next[key];
        delete next[exports.SCHOOL_DISTRICT_ID_KEY];
    }
    if (district) {
        next[exports.SCHOOL_DISTRICT_ID_KEY] = district.id;
        if (!next.schoolDistrict && district.name)
            next.schoolDistrict = district.name;
    }
    return { attributes: next, cleared };
}
/** `applySchoolLookup` for a form's pin. At the pin already saved on a listing being edited, answers saved without a district are
 * left alone, so opening the form writes nothing. */
function applyPinLookup(attributes, district, atSavedPin) {
    if (atSavedPin && !attributes[exports.SCHOOL_DISTRICT_ID_KEY])
        return { attributes, cleared: false };
    return applySchoolLookup(attributes, district);
}
/** The pick list each school question draws from. The district has none: it is filled from the map and can be retyped. */
exports.SCHOOL_LIST_OF = {
    elementarySchool: "elementary",
    middleSchool: "middle",
    highSchool: "high",
};
const searchWords = (text) => text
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
function filterSchools(names, typed) {
    const query = searchWords(typed);
    if (query.length === 0 || names.includes(typed))
        return names;
    return names.filter((name) => {
        const parts = searchWords(name);
        const joined = parts.join("");
        return query.every((word) => parts.some((part) => part.startsWith(word)) || joined.startsWith(word));
    });
}
/** One key per map point (about a metre), to tell whether an answer is still about the pin on screen. */
function schoolPointKey(point) {
    return point ? `${point.lat.toFixed(5)},${point.lng.toFixed(5)}` : null;
}
/** The answers without the school ones, for anything that must not see them. */
function withoutSchoolAnswers(attributes) {
    const rest = { ...attributes };
    for (const key of [...exports.SCHOOL_FIELD_KEYS, exports.SCHOOL_DISTRICT_ID_KEY])
        delete rest[key];
    return rest;
}
