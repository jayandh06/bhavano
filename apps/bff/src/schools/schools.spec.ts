import {
  applySchoolLookup,
  schoolNameIssue,
  withoutSchoolAnswers,
} from '@bhavano/types/assignedSchools';
import { MARKETS } from '@bhavano/types/market';
import { loadUsSchools } from '../../prisma/loadUsSchools';
import { MARKET } from '../market/market-config';
import { SchoolsService } from './schools.service';
import { type DirectorySchool, NYC_CENSUS_DISTRICT_ID, readableSchoolName, schoolLevels, toSchoolRow } from './school-data';

const school = (over: Partial<DirectorySchool> = {}): DirectorySchool => ({
  ncessch: '480894000001',
  leaid: '4808940',
  lea_name: 'AUSTIN ISD',
  school_name: 'ALLISON EL',
  fips: 48,
  school_status: 1,
  school_level: 1,
  lowest_grade_offered: -1,
  highest_grade_offered: 5,
  ...over,
});

describe('readable school names', () => {
  it.each([
    ['ALLISON EL', 'Allison Elementary'],
    ['ANDERSON H S', 'Anderson High School'],
    ['MAGNOLIA J H', 'Magnolia Junior High'],
    ['SPRING HILL INT', 'Spring Hill Intermediate'],
    ['PINE TREE PRI', 'Pine Tree Primary'],
    ['EL CAMPO H S', 'El Campo High School'],
    ['ROBBIN E L WASHINGTON INTERNATIONAL EL', 'Robbin E L Washington International Elementary'],
    ['DR T C MCCORMICK JR MIDDLE', 'Dr T C McCormick Jr Middle'],
    ["JACOB'S WELL EL", "Jacob's Well Elementary"],
    ["O'HENRY MIDDLE", "O'Henry Middle"],
    ['DE LA PAZ MIDDLE', 'De La Paz Middle'],
    ['SCHOOL OF THE ARTS', 'School of the Arts'],
    ['RICHARDS SCH FOR YOUNG WOMEN LEADERS', 'Richards School for Young Women Leaders'],
    ['PS 20 PORT RICHMOND', 'PS 20 Port Richmond'],
    ['LEXINGTON ACADEMY (THE)', 'Lexington Academy'],
    ['AUSTWELL-TIVOLI EL', 'Austwell-Tivoli Elementary'],
    ['JUVENILE DETENT CTR', 'Juvenile Detent Center'],
    ['FAMILY LIFE ACADEMY CHARTER SCHOOL III', 'Family Life Academy Charter School III'],
    ['A+ ACADEMY EL', 'A Plus Academy Elementary'],
    ['Insight @ San Diego', 'Insight at San Diego'],
    ['Legacy Traditional School ? Gilbert', 'Legacy Traditional School - Gilbert'],
    ['Caliber: ChangeMakers Academy', 'Caliber - ChangeMakers Academy'],
    ['Impact | Black River Elementary', 'Impact - Black River Elementary'],
    ['Spark! Discovery Preschool', 'Spark Discovery Preschool'],
    ['Smith Elem', 'Smith Elementary'],
    ['Davis HS', 'Davis High School'],
  ])('writes %s as %s, which the form accepts', (official, shown) => {
    expect(readableSchoolName(official)).toBe(shown);
    expect(schoolNameIssue('School', shown)).toBeNull();
  });
});

describe('which list a school is in', () => {
  const levels = (level: number, low: number | null, high: number | null) =>
    schoolLevels({ school_level: level, lowest_grade_offered: low, highest_grade_offered: high });

  it('puts a K-8 school in the elementary and middle lists, and K-12 in all three', () => {
    expect(levels(1, 0, 8)).toEqual({ elementary: true, middle: true, high: false });
    expect(levels(4, 0, 12)).toEqual({ elementary: true, middle: true, high: true });
  });

  it('counts a ninth-grade campus as a high school', () => {
    expect(levels(7, 9, 9)).toEqual({ elementary: false, middle: false, high: true });
  });

  it('does not call a K-6 school a middle school', () => {
    expect(levels(1, -1, 6)).toEqual({ elementary: true, middle: false, high: false });
  });

  it('goes by the stated level where grades are missing', () => {
    expect(levels(2, null, null)).toEqual({ elementary: false, middle: true, high: false });
    expect(levels(3, -1, -1)).toEqual({ elementary: false, middle: false, high: true });
  });
});

describe('a directory entry', () => {
  it('becomes a row with the official name kept beside the readable one', () => {
    expect(toSchoolRow(school(), 2024)).toMatchObject({
      id: '480894000001',
      districtId: '4808940',
      name: 'Allison Elementary',
      officialName: 'ALLISON EL',
      elementary: true,
      middle: false,
      dataYear: 2024,
    });
  });

  it.each([
    ['closed', { school_status: 2 }],
    ['inactive', { school_status: 6 }],
    ['not open yet', { school_status: 7 }],
    ['without a district', { leaid: null }],
    ['with no list to be in', { school_level: 6, lowest_grade_offered: 14, highest_grade_offered: 14 }],
  ])('is left out when %s', (_, over) => {
    expect(toSchoolRow(school(over), 2024)).toBeNull();
  });

  it("files New York City's numbered districts under the one the Census map has", () => {
    const row = toSchoolRow(school({ leaid: '3600077', lea_name: 'NEW YORK CITY GEOGRAPHIC DISTRICT # 2', fips: 36 }), 2024);
    expect(row?.districtId).toBe(NYC_CENSUS_DISTRICT_ID);
    const charter = toSchoolRow(school({ leaid: '3600142', lea_name: 'NYC AUTISM CHARTER SCHOOL EAST HARLEM', fips: 36 }), 2024);
    expect(charter?.districtId).toBe('3600142');
  });
});

describe('loading the table', () => {
  const answer = (results: DirectorySchool[]) =>
    jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ results, next: null }) }) as unknown as typeof fetch;
  const database = (stored: number) => ({
    school: { count: jest.fn().mockResolvedValue(stored), deleteMany: jest.fn(), createMany: jest.fn() },
    $transaction: jest.fn(),
  });
  const quiet = () => {};

  it("refuses to run for India's database", async () => {
    const prisma = database(0);
    await expect(loadUsSchools(prisma as never, { market: 'in', get: answer([school()]) })).rejects.toThrow('refuses');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('replaces a state in one transaction', async () => {
    const prisma = database(1);
    const result = await loadUsSchools(prisma as never, { market: 'us', states: [48], get: answer([school()]), log: quiet });
    expect(result).toEqual({ loaded: 1, skippedStates: [] });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.school.createMany.mock.calls[0][0].data).toHaveLength(1);
  });

  it.each([
    ['nothing', [], 0],
    ['less than half of what is stored', [school()], 10],
  ])('keeps a state as it was when the download holds %s', async (_, results, stored) => {
    const prisma = database(stored);
    const result = await loadUsSchools(prisma as never, { market: 'us', states: [48], get: answer(results), log: quiet });
    expect(result.skippedStates).toEqual([48]);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('writes nothing on a dry run', async () => {
    const prisma = database(0);
    await loadUsSchools(prisma as never, { market: 'us', states: [48], dryRun: true, get: answer([school()]), log: quiet });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('looking up a location', () => {
  const rows = [
    { name: 'Zilker Elementary', elementary: true, middle: false, high: false },
    { name: 'Allison Elementary', elementary: true, middle: false, high: false },
    { name: 'Allison Elementary', elementary: true, middle: false, high: false },
    { name: 'Small K-8', elementary: true, middle: true, high: false },
    { name: 'Austin High School', elementary: false, middle: false, high: true },
  ];
  const census = (geographies: Record<string, unknown[]>) =>
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: () => Promise.resolve({ result: { geographies } }) } as Response);
  const service = () => {
    const findMany = jest.fn().mockResolvedValue(rows);
    return { findMany, schools: new SchoolsService({ school: { findMany } } as never) };
  };
  const was = { market: MARKET.assignedSchools, us: MARKETS.us.assignedSchools };
  beforeEach(() => {
    MARKET.assignedSchools = true;
  });
  afterEach(() => {
    MARKET.assignedSchools = was.market;
    MARKETS.us.assignedSchools = was.us;
    jest.restoreAllMocks();
  });

  it('answers the district and its schools, each list alphabetical and without repeats', async () => {
    census({ 'Unified School Districts': [{ GEOID: '4808940', NAME: 'Austin Independent School District' }] });
    await expect(service().schools.byLocation(30.2672, -97.7431)).resolves.toEqual({
      district: { id: '4808940', name: 'Austin Independent School District' },
      elementary: ['Allison Elementary', 'Small K-8', 'Zilker Elementary'],
      middle: ['Small K-8'],
      high: ['Austin High School'],
    });
  });

  it('takes the lists from both districts where elementary and secondary differ', async () => {
    census({
      'Elementary School Districts': [{ GEOID: '0406300', NAME: 'Phoenix Elementary District' }],
      'Secondary School Districts': [{ GEOID: '0406330', NAME: 'Phoenix Union High School District' }],
    });
    const { schools, findMany } = service();
    const result = await schools.byLocation(33.4484, -112.074);
    expect(result.district).toEqual({
      id: '0406300,0406330',
      name: 'Phoenix Elementary District / Phoenix Union High School District',
    });
    expect(findMany.mock.calls[0][0].where).toEqual({ districtId: { in: ['0406300', '0406330'] } });
  });

  it('asks the Census once for the same point', async () => {
    const spy = census({ 'Unified School Districts': [{ GEOID: '4808940', NAME: 'Austin ISD' }] });
    const { schools } = service();
    await schools.byLocation(30.2672, -97.7431);
    await schools.byLocation(30.26721, -97.74311);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('answers no district and empty lists where there is none', async () => {
    census({});
    const { schools, findMany } = service();
    await expect(schools.byLocation(0, 0)).resolves.toEqual({ district: null, elementary: [], middle: [], high: [] });
    expect(findMany).not.toHaveBeenCalled();
  });

  it('says it is unavailable when the Census cannot be reached, and tries again next time', async () => {
    const spy = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('timeout'));
    const { schools } = service();
    await expect(schools.byLocation(30, -97)).rejects.toThrow('not available');
    await expect(schools.byLocation(30, -97)).rejects.toThrow('not available');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('refuses points off the map and district ids of another shape', async () => {
    const { schools } = service();
    await expect(schools.byLocation(NaN, 0)).rejects.toThrow('required');
    await expect(schools.byLocation(91, 0)).rejects.toThrow('required');
    await expect(schools.byDistrict("x' or 1=1")).rejects.toThrow('Unknown');
  });

  it('does not exist while the market does not ask', async () => {
    MARKET.assignedSchools = false;
    const spy = jest.spyOn(global, 'fetch');
    await expect(service().schools.byLocation(30, -97)).rejects.toThrow('Not Found');
    await expect(service().schools.byDistrict('4808940')).rejects.toThrow('Not Found');
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("a form's answers after a lookup", () => {
  const austin = { id: '4808940', name: 'Austin ISD' };

  it('fills an empty district box on the first lookup', () => {
    expect(applySchoolLookup({ bedrooms: '2' }, austin)).toEqual({
      attributes: { bedrooms: '2', schoolDistrict: 'Austin ISD', schoolDistrictId: '4808940' },
      cleared: false,
    });
  });

  it('keeps what was typed on the first lookup', () => {
    expect(applySchoolLookup({ schoolDistrict: 'My ISD', highSchool: 'Austin High' }, austin).attributes).toEqual({
      schoolDistrict: 'My ISD',
      highSchool: 'Austin High',
      schoolDistrictId: '4808940',
    });
  });

  it('changes nothing for the same district, even with the box emptied', () => {
    const attributes = { schoolDistrictId: '4808940' };
    expect(applySchoolLookup(attributes, austin).attributes).toBe(attributes);
  });

  it('clears the schools when the location moves to another district, and says so', () => {
    const before = { bedrooms: '2', schoolDistrict: 'Austin ISD', schoolDistrictId: '4808940', highSchool: 'Austin High' };
    expect(applySchoolLookup(before, { id: '4823640', name: 'Houston ISD' })).toEqual({
      attributes: { bedrooms: '2', schoolDistrict: 'Houston ISD', schoolDistrictId: '4823640' },
      cleared: true,
    });
    expect(applySchoolLookup(before, null)).toEqual({ attributes: { bedrooms: '2' }, cleared: true });
  });

  it('has nothing to say when only the district changed', () => {
    const before = { schoolDistrict: 'Austin ISD', schoolDistrictId: '4808940' };
    expect(applySchoolLookup(before, null).cleared).toBe(false);
  });

  it('keeps the district id from the AI writer with the names', () => {
    expect(withoutSchoolAnswers({ bedrooms: 2, schoolDistrict: 'A', schoolDistrictId: '4808940' })).toEqual({ bedrooms: 2 });
  });
});
