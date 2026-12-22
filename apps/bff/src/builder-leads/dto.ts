import { Transform, Type } from 'class-transformer';
import { Equals, IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { BUILDER_SELLS, type BuilderSells } from '@bhavano/types/builderLead';
import { phoneErrorMessage } from '@bhavano/types/market';
import { MARKET } from '../market/market-config';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateBuilderLeadDto {
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  contactName!: string;

  @Transform(trim)
  @IsString()
  @Length(2, 120)
  company!: string;

  @Transform(trim)
  @IsString()
  @Length(2, 60)
  city!: string;

  @IsOptional()
  @IsIn(BUILDER_SELLS)
  sells?: BuilderSells;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(120)
  email!: string;

  @IsString()
  @Matches(MARKET.phoneNationalPattern, { message: phoneErrorMessage(MARKET.id) })
  phone!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  projectName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  companyWebsite?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  message?: string;

  @Equals(true, { message: 'Tick the box so we may contact you' })
  consent!: boolean;

  /** Honeypot: hidden from people, so any value means a bot. */
  @IsOptional()
  @IsString()
  fax?: string;
}

export class ListBuilderLeadsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}
