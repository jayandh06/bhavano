import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdatePostFormSettingsDto {
  /** Share of visitors (0 to 100) who get the redesigned post-ad Details form. */
  @IsInt()
  @Min(0)
  @Max(100)
  v2Percent!: number;

  /** Share of visitors (0 to 100) who get the guided questions. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  guidedPercent?: number;

  /** Share of app installs (0 to 100) that get the guided questions. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  appGuidedPercent?: number;

  /** Share of website visitors (0 to 100) whose location step moves the map under a fixed pin. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  mapMovePercent?: number;
}
