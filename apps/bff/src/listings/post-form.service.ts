import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const POST_FORM_SETTINGS_ID = 'singleton';

/** The redesigned post-ad Details form is shown to `v2Percent` of visitors (0 to 100); admins always get it. See docs/plans/post-ad-simpler-form.md. */
export interface PostFormSettingsDto {
  v2Percent: number;
  /** Share of visitors who answer guided questions instead of filling in a form (docs/plans/post-ad-guided-conversation.md). Taken from the
   * other end of the 0-99 range than `v2Percent`, and wins where the two overlap. */
  guidedPercent: number;
}

/** Nobody until an admin sets it: deploying never changes what visitors see on its own. */
export const DEFAULT_POST_FORM_SETTINGS: PostFormSettingsDto = { v2Percent: 0, guidedPercent: 0 };

// Belt and braces: the DTO already bounds it, but a bad row must never switch a new form on for everyone by accident.
const bounded = (percent: number) => (Number.isInteger(percent) ? Math.min(100, Math.max(0, percent)) : 0);

function toDto(row: PostFormSettingsDto): PostFormSettingsDto {
  return { v2Percent: bounded(row.v2Percent), guidedPercent: bounded(row.guidedPercent) };
}

@Injectable()
export class PostFormService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(): Promise<PostFormSettingsDto> {
    const existing = await this.prisma.postFormSetting.findUnique({ where: { id: POST_FORM_SETTINGS_ID } });
    if (existing) return toDto(existing);
    return toDto(
      await this.prisma.postFormSetting.create({ data: { id: POST_FORM_SETTINGS_ID, ...DEFAULT_POST_FORM_SETTINGS } }),
    );
  }

  /** `guidedPercent` may be missing (an admin page from before it existed): the saved value is then left alone. */
  async updateSettings(input: { v2Percent: number; guidedPercent?: number }): Promise<PostFormSettingsDto> {
    const data = { v2Percent: input.v2Percent, ...(input.guidedPercent === undefined ? {} : { guidedPercent: input.guidedPercent }) };
    return toDto(
      await this.prisma.postFormSetting.upsert({
        where: { id: POST_FORM_SETTINGS_ID },
        update: data,
        create: { id: POST_FORM_SETTINGS_ID, ...data },
      }),
    );
  }
}
