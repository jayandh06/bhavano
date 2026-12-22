import type { AdsAndSalesBucket } from '@bhavano/types/adsAndSales';
import { IsDateString, IsIn, IsOptional, Matches } from 'class-validator';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class AdsAndSalesQueryDto {
  /** First and last day, YYYY-MM-DD, in the market's time zone. No `from` = everything since sales began; no `to` = today. */
  @IsOptional() @Matches(DAY) @IsDateString({ strict: true }) from?: string;
  @IsOptional() @Matches(DAY) @IsDateString({ strict: true }) to?: string;
  /** Left out, it follows the length of the period. */
  @IsOptional() @IsIn(['day', 'week', 'month']) bucket?: AdsAndSalesBucket;
  /** Google Ads campaign ids, comma separated. */
  @IsOptional() @Matches(/^\d{1,20}(,\d{1,20}){0,49}$/) campaigns?: string;
  @IsOptional() @IsIn(['previous', 'off']) compare?: 'previous' | 'off';
  /** The month the running yearly total starts in: January, or April for India's financial year. */
  @IsOptional() @IsIn(['1', '4']) yearStartMonth?: '1' | '4';
}
