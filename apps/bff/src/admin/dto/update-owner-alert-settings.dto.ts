import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateOwnerAlertSettingsDto {
  @IsBoolean()
  whatsappForFreeAds!: boolean;

  @IsBoolean()
  smsForFreeAds!: boolean;

  @IsOptional()
  @IsBoolean()
  interestForFreeAds?: boolean;
}
