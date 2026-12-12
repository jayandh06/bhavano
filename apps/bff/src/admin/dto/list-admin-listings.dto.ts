import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import type {
  ListingCategory,
  ListingPublishState,
  ListingStatus,
  ModerationState,
  TransactionType,
} from '@bhavano/types';

const LISTING_CATEGORIES: ListingCategory[] = [
  'house',
  'apartment',
  'villa',
  'condo',
  'townhouse',
  'multifamily',
  'manufactured',
  'room',
  'pg',
  'storage',
  'coworking',
  'furniture',
  'interiors',
  'plot',
  'commercial',
];
const MODERATION_STATES: ModerationState[] = ['approved', 'flagged'];
const TRANSACTION_TYPES: TransactionType[] = ['buy', 'sell', 'rent', 'lease'];
const LISTING_STATUSES: ListingStatus[] = ['active', 'sold', 'rented', 'deactivated'];
const PUBLISH_STATES: ListingPublishState[] = ['live', 'pending_checkout', 'awaiting_claim', 'scheduled'];
/** `exclude` hides listings created by the bulk-import tools (still owned by the Bulk Import account); `only` shows just those. */
export const BULK_IMPORT_FILTERS = ['exclude', 'only'] as const;
export type BulkImportFilter = (typeof BULK_IMPORT_FILTERS)[number];
/** One asc/desc pair per sortable column on the admin listings table, so each header can be a
 * sort toggle. `messageCount` is included even though it isn't a column on Listing — it's a
 * relation count, which Prisma can order by (`conversations: { _count }`), unlike the admin
 * page-visits screen's pageViewCount which is counted in a separate query. */
const ADMIN_LISTING_SORT_VALUES = [
  'createdAt_desc',
  'createdAt_asc',
  'updatedAt_desc',
  'updatedAt_asc',
  'status_asc',
  'status_desc',
  'title_asc',
  'title_desc',
  'category_asc',
  'category_desc',
  'transactionType_asc',
  'transactionType_desc',
  'moderationState_asc',
  'moderationState_desc',
  'source_asc',
  'source_desc',
  'claimSource_asc',
  'claimSource_desc',
  'price_asc',
  'price_desc',
  'viewCount_asc',
  'viewCount_desc',
  'likeCount_asc',
  'likeCount_desc',
  'messageCount_asc',
  'messageCount_desc',
  'expiresAt_asc',
  'expiresAt_desc',
  'organicViewCount_asc',
  'organicViewCount_desc',
  'anonymousViewCount_asc',
  'anonymousViewCount_desc',
  'owner_asc',
  'owner_desc',
  'boosted_asc',
  'boosted_desc',
] as const;

export type AdminListingSort = (typeof ADMIN_LISTING_SORT_VALUES)[number];

/** Featured filter: `now` = a boost is running; `ended` = was featured but no boost is running; `ever` = has had a boost; `never` = has not. */
export const BOOSTED_FILTERS = ['now', 'ended', 'ever', 'never'] as const;
export type BoostedFilter = (typeof BOOSTED_FILTERS)[number];

/** Splits ads awaiting payment: `payment` = the seller posted it and has not paid; `preview` = only saved at Preview, never posted. */
export const UNPAID_FILTERS = ['payment', 'preview'] as const;
export type UnpaidFilter = (typeof UNPAID_FILTERS)[number];

export class ListAdminListingsDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsIn(BOOSTED_FILTERS)
  boosted?: BoostedFilter;

  @IsOptional()
  @IsIn(MODERATION_STATES)
  moderationState?: ModerationState;

  // Plain `@Type(() => Boolean)` calls `Boolean(value)` on the raw query string, and
  // `Boolean("false")` is `true` — this maps "true"/"false" explicitly instead.
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  adminReviewed?: boolean;

  @IsOptional()
  @IsIn(LISTING_CATEGORIES)
  category?: ListingCategory;

  @IsOptional()
  @IsIn(TRANSACTION_TYPES)
  transactionType?: TransactionType;

  @IsOptional()
  @IsIn(LISTING_STATUSES)
  status?: ListingStatus;

  @IsOptional()
  @IsIn(PUBLISH_STATES)
  publishState?: ListingPublishState;

  @IsOptional()
  @IsIn(UNPAID_FILTERS)
  unpaid?: UnpaidFilter;

  @IsOptional()
  @IsIn(BULK_IMPORT_FILTERS)
  bulkImport?: BulkImportFilter;

  @IsOptional()
  @IsString()
  cityId?: string;

  @IsOptional()
  @IsString()
  areaId?: string;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  @IsOptional()
  @IsDateString()
  createdTo?: string;

  @IsOptional()
  @IsDateString()
  updatedFrom?: string;

  @IsOptional()
  @IsDateString()
  updatedTo?: string;

  @IsOptional()
  @IsIn(ADMIN_LISTING_SORT_VALUES)
  sort?: AdminListingSort;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 25;
}
