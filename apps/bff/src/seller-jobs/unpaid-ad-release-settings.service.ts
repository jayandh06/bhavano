import { BadRequestException, Injectable } from '@nestjs/common';
import type { UnpaidAdReleaseSetting } from '@prisma/client';
import {
  DEFAULT_UNPAID_AD_RELEASE_SETTINGS,
  unpaidAdReleaseProblem,
  type UnpaidAdReleaseInput,
  type UnpaidAdReleaseSettings,
} from '@bhavano/types/unpaidAdRelease';
import { PrismaService } from '../prisma/prisma.service';

const SETTINGS_ID = 'singleton';

/** The admin's rules for unpaid ads (docs/plans/auto-release-unpaid-ads.md). Read live: no cache, so a change takes effect at the
 * next run of either job. */
@Injectable()
export class UnpaidAdReleaseSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The defaults until an admin first saves, without writing a row. */
  async getSettings(): Promise<UnpaidAdReleaseSettings> {
    const row = await this.prisma.unpaidAdReleaseSetting.findUnique({ where: { id: SETTINGS_ID } });
    return row ? toSettings(row) : { ...DEFAULT_UNPAID_AD_RELEASE_SETTINGS };
  }

  async updateSettings(input: UnpaidAdReleaseInput, now: Date = new Date()): Promise<UnpaidAdReleaseSettings> {
    const problem = unpaidAdReleaseProblem(input);
    if (problem) throw new BadRequestException(problem);

    const current = await this.prisma.unpaidAdReleaseSetting.findUnique({ where: { id: SETTINGS_ID } });
    // Stamped each time it goes from off to on, so switching it on never releases the ads already waiting.
    const autoReleaseFrom =
      input.autoReleaseEnabled && !current?.autoReleaseEnabled ? now : (current?.autoReleaseFrom ?? null);
    const data = {
      nudgesEnabled: input.nudgesEnabled,
      nudge1AfterHours: input.nudge1AfterHours,
      nudge2AfterHours: input.nudge2AfterHours,
      nudge3AfterHours: input.nudge3AfterHours,
      autoReleaseEnabled: input.autoReleaseEnabled,
      autoReleaseAfterHours: input.autoReleaseAfterHours,
      autoReleaseIncludePreviewOnly: input.autoReleaseIncludePreviewOnly,
      autoReleaseFrom,
    };
    const row = await this.prisma.unpaidAdReleaseSetting.upsert({
      where: { id: SETTINGS_ID },
      update: data,
      create: { id: SETTINGS_ID, ...data },
    });
    return toSettings(row);
  }
}

function toSettings(row: UnpaidAdReleaseSetting): UnpaidAdReleaseSettings {
  return {
    nudgesEnabled: row.nudgesEnabled,
    nudge1AfterHours: row.nudge1AfterHours,
    nudge2AfterHours: row.nudge2AfterHours,
    nudge3AfterHours: row.nudge3AfterHours,
    autoReleaseEnabled: row.autoReleaseEnabled,
    autoReleaseAfterHours: row.autoReleaseAfterHours,
    autoReleaseIncludePreviewOnly: row.autoReleaseIncludePreviewOnly,
    autoReleaseFrom: row.autoReleaseFrom?.toISOString() ?? null,
  };
}
