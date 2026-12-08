import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import type { ImpersonationPlatform } from '@bhavano/types';

export class StartImpersonationDto {
  /** Required: every viewing of someone's account should say why (a ticket, a report). */
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;

  @IsIn(['web', 'app'])
  platform!: ImpersonationPlatform;
}

export class ExchangeImpersonationDto {
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  code!: string;
}
