import { IsBoolean, IsInt, Min } from 'class-validator';

/** The ranges and the order of the nudges are checked by `unpaidAdReleaseProblem`, which the admin form shares. */
export class UpdateUnpaidAdReleaseDto {
  @IsBoolean()
  nudgesEnabled!: boolean;

  @IsInt()
  @Min(1)
  nudge1AfterHours!: number;

  @IsInt()
  @Min(1)
  nudge2AfterHours!: number;

  @IsInt()
  @Min(1)
  nudge3AfterHours!: number;

  @IsBoolean()
  autoReleaseEnabled!: boolean;

  @IsInt()
  @Min(1)
  autoReleaseAfterHours!: number;

  @IsBoolean()
  autoReleaseIncludePreviewOnly!: boolean;
}
