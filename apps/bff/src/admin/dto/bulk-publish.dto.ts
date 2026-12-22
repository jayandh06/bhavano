import { MAX_BULK_ADS } from '@bhavano/types/bulkPublish';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsString } from 'class-validator';

/** The ads a bulk action on admin Listings applies to. */
export class BulkListingIdsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_BULK_ADS)
  @IsString({ each: true })
  listingIds!: string[];
}

export class BulkPublishRequestDto extends BulkListingIdsDto {
  @IsBoolean()
  includePreviewOnly!: boolean;
}
