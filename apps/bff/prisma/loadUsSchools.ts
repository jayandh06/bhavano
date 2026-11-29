// Fills the US `School` table with public schools by district, for the posting form's pick lists (docs/plans/us-assigned-schools.md).
// Run once a year. Each state is replaced in one transaction, and kept as it was if the download looks wrong. It refuses to run
// unless MARKET=us, so it cannot add US schools to India's database.
//
//   npx tsx prisma/loadUsSchools.ts                      every state, newest year tested
//   npx tsx prisma/loadUsSchools.ts --states 48,36       only these state (FIPS) numbers
//   npx tsx prisma/loadUsSchools.ts --year 2025
//   npx tsx prisma/loadUsSchools.ts --dry-run            download and count, write nothing
//
// Source: U.S. Department of Education, Common Core of Data, via the Education Data Portal (Urban Institute), ODC-By licence.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { type DirectorySchool, type SchoolRow, toSchoolRow } from '../src/schools/school-data';

const API = 'https://educationdata.urban.org/api/v1/schools/ccd/directory';
export const DEFAULT_DATA_YEAR = 2024;
/** The 50 states and the District of Columbia. */
export const STATE_FIPS = [
  1, 2, 4, 5, 6, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37,
  38, 39, 40, 41, 42, 44, 45, 46, 47, 48, 49, 50, 51, 53, 54, 55, 56,
];
const CHUNK = 2000;
/** The directory's front end refuses a request that does not name its client. */
const HEADERS = { 'User-Agent': 'school-directory-loader/1.0', Accept: 'application/json' };

type Page = { results: DirectorySchool[]; next: string | null };

export async function fetchStateSchools(fips: number, year: number, get: typeof fetch = fetch): Promise<DirectorySchool[]> {
  const schools: DirectorySchool[] = [];
  let url: string | null = `${API}/${year}/?fips=${fips}`;
  while (url) {
    const response = await get(url, { headers: HEADERS, signal: AbortSignal.timeout(180_000) });
    if (!response.ok) throw new Error(`The school directory answered ${response.status} for state ${fips}`);
    const page = (await response.json()) as Page;
    schools.push(...page.results);
    url = page.next;
  }
  return schools;
}

export async function loadUsSchools(
  prisma: PrismaClient,
  {
    market = process.env.MARKET,
    year = DEFAULT_DATA_YEAR,
    states = STATE_FIPS,
    dryRun = false,
    get = fetch,
    log = console.log,
  }: { market?: string; year?: number; states?: number[]; dryRun?: boolean; get?: typeof fetch; log?: (line: string) => void } = {},
): Promise<{ loaded: number; skippedStates: number[] }> {
  if (market !== 'us') {
    throw new Error(`loadUsSchools refuses to run with MARKET=${market ?? '(unset)'}: these schools belong only in the US database.`);
  }
  let loaded = 0;
  const skippedStates: number[] = [];
  for (const fips of states) {
    const rows = (await fetchStateSchools(fips, year, get))
      .map((school) => toSchoolRow(school, year))
      .filter((row): row is SchoolRow => row !== null);
    const existing = await prisma.school.count({ where: { stateFips: fips } });
    // An empty or much smaller answer means the source is incomplete: keep what is there.
    if (rows.length === 0 || rows.length < existing / 2) {
      skippedStates.push(fips);
      log(`state ${fips}: skipped (${rows.length} schools downloaded, ${existing} stored)`);
      continue;
    }
    if (!dryRun) {
      const chunks = Array.from({ length: Math.ceil(rows.length / CHUNK) }, (_, i) => rows.slice(i * CHUNK, (i + 1) * CHUNK));
      await prisma.$transaction([
        // By id too: a school that moved here from another state's rows would otherwise clash.
        prisma.school.deleteMany({ where: { OR: [{ stateFips: fips }, { id: { in: rows.map((row) => row.id) } }] } }),
        ...chunks.map((data) => prisma.school.createMany({ data, skipDuplicates: true })),
      ]);
    }
    loaded += rows.length;
    log(`state ${fips}: ${rows.length} schools${dryRun ? ' (not written)' : ''}`);
  }
  return { loaded, skippedStates };
}

async function main() {
  const args = process.argv.slice(2);
  const value = (flag: string) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  const states = value('--states')?.split(',').map(Number);
  if (states?.some((fips) => !STATE_FIPS.includes(fips))) throw new Error('--states takes state FIPS numbers, for example 48,36');
  const year = value('--year') === undefined ? undefined : Number(value('--year'));
  if (year !== undefined && !Number.isInteger(year)) throw new Error('--year takes a year, for example 2024');

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const result = await loadUsSchools(prisma, { states, year, dryRun: args.includes('--dry-run') });
    console.log(`Done: ${result.loaded} schools. States skipped: ${result.skippedStates.join(', ') || 'none'}.`);
    if (result.skippedStates.length > 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
