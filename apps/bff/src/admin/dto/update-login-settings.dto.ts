import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import {
  EMAIL_LOGIN_MODES,
  PHONE_REQUIREMENT_MODES,
  type EmailLoginMode,
  type PhoneRequirementMode,
} from '@bhavano/types/loginSettings';

/** A switch left out is left as it is, so an admin screen from before the per-method switches still saves. */
export class UpdateLoginSettingsDto {
  @IsIn(EMAIL_LOGIN_MODES as readonly string[])
  emailLogin!: EmailLoginMode;

  @IsIn(PHONE_REQUIREMENT_MODES as readonly string[])
  phoneRequirement!: PhoneRequirementMode;

  @IsOptional()
  @IsBoolean()
  google?: boolean;

  @IsOptional()
  @IsBoolean()
  apple?: boolean;

  @IsOptional()
  @IsBoolean()
  whatsappCode?: boolean;

  @IsOptional()
  @IsBoolean()
  smsCode?: boolean;
}
