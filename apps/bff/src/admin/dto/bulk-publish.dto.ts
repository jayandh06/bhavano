import { MAX_BULK_PUBLISH } from '@bhavano/types/bulkPublish';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsString } from 'class-validator';

export class BulkPublishCheckRequestDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_BULK_PUBLISH)
  @IsString({ each: true })
  listingIds!: string[];
}

export class BulkPublishRequestDto extends BulkPublishCheckRequestDto {
  @IsBoolean()
  includePreviewOnly!: boolean;
}
