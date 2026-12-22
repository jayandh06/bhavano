import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { ENQUIRY_MESSAGE_MAX, ENQUIRY_NAME_MAX } from '@bhavano/types/guestEnquiry';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** A name goes into an email subject: one line only. */
const oneLine = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value);

export class CreateGuestEnquiryDto {
  @IsString()
  @Length(1, 50)
  listingId!: string;

  @Transform(oneLine)
  @IsString()
  @Length(2, ENQUIRY_NAME_MAX, { message: 'Enter your name' })
  name!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(200)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  moveInDate?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(ENQUIRY_MESSAGE_MAX)
  message?: string;

  /** Honeypot: hidden from people, so any value means a bot. */
  @IsOptional()
  @IsString()
  fax?: string;
}

export class ConfirmGuestEnquiryDto {
  @Matches(/^\d{6}$/, { message: 'Enter the 6-digit code' })
  code!: string;
}
