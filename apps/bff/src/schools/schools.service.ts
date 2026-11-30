import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { SCHOOL_DISTRICT_ID_PATTERN, schoolNameIssue, type SchoolListsDto } from '@bhavano/types/assignedSchools';
import { MARKET } from '../market/market-config';
import { PrismaService } from '../prisma/prisma.service';

const CENSUS_URL = 'https://geocoding.geo.census.gov/geocoder/geographies/coordinates';
const LAYERS = ['Unified School Districts', 'Elementary School Districts', 'Secondary School Districts'] as const;
/** Posting never waits for the lookup, but a form should not keep asking for long either. */
const TIMEOUT_MS = 8000;
const CACHE_LIMIT = 2000;

type CensusDistrict = { GEOID?: string; NAME?: string };
type District = SchoolListsDto['district'];

/** The school district at a map point and that district's public schools, for the poster's pick lists
 * (docs/plans/us-assigned-schools.md). Nothing here says which school serves an address. */
@Injectable()
export class SchoolsService {
  private readonly logger = new Logger(SchoolsService.name);
  /** District by point (about 10 m), so a form reopened on the same pin does not ask the Census again. */
  private readonly districts = new Map<string, District>();

  constructor(private readonly prisma: PrismaService) {}

  async byLocation(lat: number, lng: number): Promise<SchoolListsDto> {
    this.assertAsked();
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new BadRequestException('lat and lng query params are required');
    }
    const district = await this.districtAt(lat, lng);
    return { district, ...(await this.lists(district?.id)) };
  }

  /** The lists of a district already known, for example to check a listing's answers against them. */
  async byDistrict(id: string): Promise<Omit<SchoolListsDto, 'district'>> {
    this.assertAsked();
    if (!SCHOOL_DISTRICT_ID_PATTERN.test(id)) throw new BadRequestException('Unknown school district');
    return this.lists(id);
  }

  private assertAsked(): void {
    if (!MARKET.assignedSchools) throw new NotFoundException();
  }

  private async lists(districtId: string | undefined): Promise<Omit<SchoolListsDto, 'district'>> {
    if (!districtId) return { elementary: [], middle: [], high: [] };
    const schools = await this.prisma.school.findMany({
      where: { districtId: { in: districtId.split(',') } },
      select: { name: true, elementary: true, middle: true, high: true },
    });
    // Alphabetical, so no school is ranked or put forward.
    const names = (level: 'elementary' | 'middle' | 'high') =>
      [...new Set(schools.filter((school) => school[level]).map((school) => school.name))].sort((a, b) =>
        a.localeCompare(b, 'en', { numeric: true }),
      );
    return { elementary: names('elementary'), middle: names('middle'), high: names('high') };
  }

  private async districtAt(lat: number, lng: number): Promise<District> {
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    const cached = this.districts.get(key);
    if (cached !== undefined) return cached;

    const url = new URL(CENSUS_URL);
    url.search = new URLSearchParams({
      x: String(lng),
      y: String(lat),
      benchmark: 'Public_AR_Current',
      vintage: 'Current_Current',
      layers: LAYERS.join(','),
      format: 'json',
    }).toString();

    let geographies: Record<string, CensusDistrict[]>;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const body = (await response.json()) as { result?: { geographies?: Record<string, CensusDistrict[]> } };
      if (!body.result?.geographies) throw new Error('no geographies in the answer');
      geographies = body.result.geographies;
    } catch (error) {
      this.logger.warn(`School district lookup failed: ${error instanceof Error ? error.message : String(error)}`);
      throw new ServiceUnavailableException('The school district lookup is not available just now');
    }

    const district = this.toDistrict(geographies);
    if (this.districts.size >= CACHE_LIMIT) this.districts.delete(this.districts.keys().next().value!);
    this.districts.set(key, district);
    return district;
  }

  /** A unified district where there is one; otherwise the elementary and secondary districts together. */
  private toDistrict(geographies: Record<string, CensusDistrict[]>): District {
    const of = (layer: (typeof LAYERS)[number]) => geographies[layer] ?? [];
    const unified = of('Unified School Districts');
    const chosen = unified.length > 0 ? unified : [...of('Elementary School Districts'), ...of('Secondary School Districts')];
    const found = chosen.filter((row): row is Required<CensusDistrict> => /^\d{7}$/.test(row.GEOID ?? '') && Boolean(row.NAME)).slice(0, 3);
    if (found.length === 0) return null;
    // Both names where they fit in the district box; the first alone otherwise.
    const both = found.map((row) => row.NAME).join(' / ');
    const name = [both, found[0].NAME].find((candidate) => !schoolNameIssue('School district', candidate)) ?? '';
    return { id: found.map((row) => row.GEOID).join(','), name };
  }
}
