import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';
import { APPLE_BOOST_DAYS, appleFeeAndBoostProductId, appleListingFeeProductId } from '@bhavano/types/appleProducts';

const TIERS = ['property', 'other'] as const;
const FEE_PRODUCT_IDS = TIERS.flatMap((tier) => [
  appleListingFeeProductId(tier),
  ...APPLE_BOOST_DAYS.map((days) => appleFeeAndBoostProductId(tier, days)),
]);

/** Fees to compare with, before they are saved. Left out: the saved ones. */
export class ApplePricesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  property?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  other?: number;
}

export class UpdateApplePricesDto {
  @IsOptional()
  @IsIn(FEE_PRODUCT_IDS)
  productId?: string;
}
