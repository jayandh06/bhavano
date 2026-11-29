import { Controller, Get, Query } from '@nestjs/common';
import type { SchoolListsDto } from '@bhavano/types/assignedSchools';
import { SchoolsService } from './schools.service';

/** Public, like the other location lookups. Answers 404 in a market that does not ask the school questions. */
@Controller('schools')
export class SchoolsController {
  constructor(private readonly schools: SchoolsService) {}

  @Get('by-location')
  byLocation(@Query('lat') lat?: string, @Query('lng') lng?: string): Promise<SchoolListsDto> {
    return this.schools.byLocation(lat ? Number(lat) : NaN, lng ? Number(lng) : NaN);
  }

  @Get('by-district')
  byDistrict(@Query('id') id?: string): Promise<Omit<SchoolListsDto, 'district'>> {
    return this.schools.byDistrict(id ?? '');
  }
}
