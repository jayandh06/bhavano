import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import {
  BUY_TIMELINES,
  CALLBACK_NAME_MAX,
  CALLBACK_SHARING_TYPES,
  VISIT_SLOTS,
  type BuyTimeline,
  type CallbackSharingType,
  type VisitSlot,
} from '@bhavano/types/callbackRequest';
import { phoneErrorMessage } from '@bhavano/types/market';
import { MARKET } from '../market/market-config';

/** The name goes into a WhatsApp template and an email subject: one line only. */
const oneLine = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value);

export class CreateCallbackRequestDto {
  @IsString()
  @Length(1, 50)
  listingId!: string;

  @Transform(oneLine)
  @IsString()
  @Length(2, CALLBACK_NAME_MAX, { message: 'Enter your name' })
  // The name reaches the owner under Bhavano's name, so it cannot carry a link or a second number.
  @Matches(/^(?!.*(?:https?:|www\.|\d{5}))/i, { message: 'Enter just your name' })
  name!: string;

  @IsString()
  @Matches(MARKET.phoneNationalPattern, { message: phoneErrorMessage(MARKET.id) })
  phone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  visitDate?: string;

  @IsOptional()
  @IsIn(VISIT_SLOTS)
  visitSlot?: VisitSlot;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  moveInDate?: string;

  @IsOptional()
  @IsIn(CALLBACK_SHARING_TYPES)
  sharingType?: CallbackSharingType;

  @IsOptional()
  @IsIn(BUY_TIMELINES)
  buyTimeline?: BuyTimeline;

  /** Honeypot: hidden from people, so any value means a bot. */
  @IsOptional()
  @IsString()
  fax?: string;
}

export class ConfirmCallbackRequestDto {
  @Matches(/^\d{6}$/, { message: 'Enter the 6-digit code' })
  code!: string;
}

export class UpdateCallbackRequestSettingsDto {
  @IsBoolean()
  pg!: boolean;

  @IsBoolean()
  rent!: boolean;

  @IsBoolean()
  sell!: boolean;
}
