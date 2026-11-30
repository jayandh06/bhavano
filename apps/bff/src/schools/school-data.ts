import { SCHOOL_NAME_MAX_LENGTH, schoolNameIssue } from '@bhavano/types/assignedSchools';

/**
 * Turning the public school directory (the U.S. Department of Education's Common Core of Data, read through the Urban Institute's
 * Education Data Portal) into rows of our `School` table. See docs/plans/us-assigned-schools.md.
 */

/** One school as the Education Data Portal returns it (`/api/v1/schools/ccd/directory/{year}/`). */
export type DirectorySchool = {
  ncessch: string | null;
  leaid: string | null;
  lea_name: string | null;
  school_name: string | null;
  fips: number;
  school_status: number | null;
  school_level: number | null;
  lowest_grade_offered: number | null;
  highest_grade_offered: number | null;
};

export type SchoolRow = {
  id: string;
  districtId: string;
  districtName: string;
  stateFips: number;
  name: string;
  officialName: string;
  lowGrade: number | null;
  highGrade: number | null;
  elementary: boolean;
  middle: boolean;
  high: boolean;
  dataYear: number;
};

/** Closed, inactive, and not yet open. */
const NOT_OPERATING = new Set([2, 6, 7]);

/** The Census map has New York City as one district; the school directory splits it into numbered ones. */
export const NYC_CENSUS_DISTRICT_ID = '3620580';
const NYC_CENSUS_DISTRICT_NAME = 'New York City Department Of Education';
const NYC_GEOGRAPHIC_DISTRICT = /^NEW YORK CITY GEOGRAPHIC DISTRICT/i;

/** Kept in capitals when the rest of a name is rewritten from capitals. */
const ACRONYMS = new Set(
  'PS IS MS JHS HS KIPP IDEA YES STEM STEAM DAEP JJAEP BOCES ISD USD NYC DC II III IV VI VII VIII ROTC CTE AIM ALC'.split(' '),
);
/** Short words without vowels that are not acronyms. */
const ABBREVIATED_WORDS = new Set('ST MT DR JR SR FT MC PT CTR SCH HTS BLVD PKWY'.split(' '));
const SMALL_WORDS = new Set(['of', 'and', 'the', 'for', 'at', 'in', 'on']);

const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

function titlePart(part: string): string {
  const upper = part.toUpperCase();
  if (ACRONYMS.has(upper)) return upper;
  if (/^[B-DF-HJ-NP-TV-XZ]{2,4}$/.test(upper) && !ABBREVIATED_WORDS.has(upper)) return upper;
  const lower = part.toLowerCase();
  if (/^\d/.test(lower)) return lower;
  if (/^mc\p{L}{2,}/u.test(lower)) return `Mc${capitalise(lower.slice(2))}`;
  // O'Henry and D'Iberville, but Children's.
  return capitalise(lower).replace(/^(\p{L}['’])(\p{L})(?=\p{L})/u, (_, start: string, next: string) => start + next.toUpperCase());
}

function titleCase(name: string): string {
  return name
    .split(' ')
    .map((word, index) => {
      if (index > 0 && SMALL_WORDS.has(word.toLowerCase())) return word.toLowerCase();
      return word
        .split(/([-/.&(#])/)
        .map((part) => (part ? titlePart(part) : part))
        .join('');
    })
    .join(' ');
}

/** Abbreviations of the kind of school, expanded only where they end a name: "El Campo" and the initials "E L" stay. */
const ENDINGS: [RegExp, string][] = [
  [/ (el|elem|elementary el)$/i, ' Elementary'],
  [/ es$/i, ' Elementary School'],
  [/ (h s|hs)$/i, ' High School'],
  [/ (j h s|jhs)$/i, ' Junior High School'],
  [/ (j h|jh)$/i, ' Junior High'],
  [/ m s$/i, ' Middle School'],
  [/ int$/i, ' Intermediate'],
  [/ pri$/i, ' Primary'],
  [/ sch$/i, ' School'],
];

/** Characters the form refuses in a name, written the way the name is read. */
function allowedCharacters(name: string): string {
  return name
    .replace(/\s*\|\s*|\s+\?\s+/g, ' - ')
    .replace(/\s*@\s*/g, ' at ')
    .replace(/\+/g, ' Plus ')
    .replace(/:\s+/g, ' - ')
    .replace(/[:!?"*]/g, '');
}

/** The name to show: ordinary capitals, the school's kind spelt out, and only characters a posting form accepts. */
export function readableSchoolName(official: string): string {
  let name = official.replace(/\s*\(THE\)/i, '').replace(/\s+/g, ' ').trim();
  const allCapitals = name === name.toUpperCase();
  name = allowedCharacters(name).replace(/\s+/g, ' ').trim();
  if (allCapitals) name = titleCase(name);
  for (const [ending, full] of ENDINGS) {
    if (ending.test(name)) {
      name = name.replace(ending, full);
      break;
    }
  }
  return name.replace(/\bCtr\b/g, 'Center').replace(/\bAcad\b/g, 'Academy').replace(/\bSch\b/g, 'School');
}

/** Which of the three pick lists a school belongs in: by its stated level, and by the grades it teaches (a K-8 school is in both
 * the elementary and middle lists). */
export function schoolLevels(school: Pick<DirectorySchool, 'school_level' | 'lowest_grade_offered' | 'highest_grade_offered'>) {
  const { school_level: level, lowest_grade_offered: low, highest_grade_offered: high } = school;
  // -1 is pre-kindergarten, 0 kindergarten, 1-13 grades; other negatives and 14-15 say nothing about grades.
  const known = (grade: number | null): grade is number => grade !== null && grade >= -1 && grade <= 13;
  const teaches = (from: number, to: number) => known(low) && known(high) && low <= to && high >= from;
  return {
    elementary: level === 1 || teaches(1, 4),
    middle: level === 2 || teaches(7, 8),
    // Ninth-grade campuses are part of high school.
    high: level === 3 || teaches(9, 12),
  };
}

/** The row to store, or null for a school no list would show: not operating, without a district, or without a usable name. */
export function toSchoolRow(school: DirectorySchool, dataYear: number): SchoolRow | null {
  const { ncessch, leaid, lea_name: leaName, school_name: officialName } = school;
  if (!ncessch || !leaid || !officialName || NOT_OPERATING.has(school.school_status ?? 0)) return null;
  const levels = schoolLevels(school);
  if (!levels.elementary && !levels.middle && !levels.high) return null;
  const name = readableSchoolName(officialName);
  if (!name || name.length > SCHOOL_NAME_MAX_LENGTH || schoolNameIssue('School', name)) return null;
  const inNewYorkCity = NYC_GEOGRAPHIC_DISTRICT.test(leaName ?? '');
  return {
    id: ncessch,
    districtId: inNewYorkCity ? NYC_CENSUS_DISTRICT_ID : leaid,
    districtName: inNewYorkCity ? NYC_CENSUS_DISTRICT_NAME : readableSchoolName(leaName ?? ''),
    stateFips: school.fips,
    name,
    officialName,
    lowGrade: school.lowest_grade_offered,
    highGrade: school.highest_grade_offered,
    ...levels,
    dataYear,
  };
}
