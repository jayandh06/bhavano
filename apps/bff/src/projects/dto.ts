import { Equals, IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';
import { phoneErrorMessage } from '@bhavano/types/market';
import { SPONSOR_PLACEMENTS, type SponsorPlacement } from '@bhavano/types/sponsored';
import { MARKET } from '../market/market-config';

export class CreateProjectEnquiryDto {
  @IsString()
  @Length(2, 80)
  name!: string;

  @IsString()
  @Matches(MARKET.phoneNationalPattern, { message: phoneErrorMessage(MARKET.id) })
  phone!: string;

  @Equals(true, { message: 'Tick the box so the builder may contact you' })
  consent!: boolean;

  /** Honeypot: hidden from people, so any value means a bot. */
  @IsOptional()
  @IsString()
  website?: string;
}

export class SponsorEventDto {
  @IsIn(SPONSOR_PLACEMENTS)
  placement!: SponsorPlacement;

  @IsIn(['view', 'click'])
  type!: 'view' | 'click';
}
