import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { LEGAL_ENTITY } from '@bhavano/types/legalEntity';
import {
  enquiryConsentText,
  indiaDate,
  isCampaignRunning,
  sponsoredProjects,
  type SponsoredProject,
  type SponsorPlacement,
} from '@bhavano/types/sponsored';
import { PrismaService } from '../prisma/prisma.service';
import { EmailProvider } from '../notifications/providers/email.provider';
import { MARKET } from '../market/market-config';

const RETENTION_DAYS = 365;

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailProvider,
  ) {}

  /** Only a project whose campaign is running today can be written about, so the tables cannot be filled with made-up slugs. */
  private running(slug: string): SponsoredProject {
    const project = sponsoredProjects(process.env).find((p) => p.slug === slug);
    if (MARKET.id !== 'in' || !project || !isCampaignRunning(project, new Date())) {
      throw new NotFoundException('This project is not taking enquiries');
    }
    return project;
  }

  async enquire(slug: string, args: { name: string; phone: string }): Promise<{ ok: true }> {
    const project = this.running(slug);
    const name = args.name.trim();
    if (name.length < 2) throw new BadRequestException('Enter your name');

    // Saved before the email, which can fail quietly. A second enquiry from the same number is answered the same way
    // and not emailed again.
    const { count } = await this.prisma.projectEnquiry.createMany({
      data: [{ projectSlug: slug, name, phone: args.phone, consentText: enquiryConsentText(project) }],
      skipDuplicates: true,
    });
    if (count > 0) {
      // Goes to our own inbox, which passes it on: builders' addresses are not kept in this public repository.
      await this.email.send(
        LEGAL_ENTITY.supportEmail,
        `[Bhavano enquiry] ${project.name} (${project.builder})`,
        [
          `Project: ${project.name} by ${project.builder}, ${project.locality}, ${project.cityName}`,
          `Name:    ${name}`,
          `Phone:   ${args.phone}`,
          `Consent: ${enquiryConsentText(project)}`,
          '',
          'Pass this to the builder.',
        ].join('\n'),
      );
    }
    return { ok: true };
  }

  async record(slug: string, placement: SponsorPlacement, type: 'view' | 'click'): Promise<void> {
    this.running(slug);
    const day = new Date(`${indiaDate(new Date())}T00:00:00.000Z`);
    const field = type === 'view' ? 'views' : 'clicks';
    await this.prisma.sponsorStat.upsert({
      where: { day_projectSlug_placement: { day, projectSlug: slug, placement } },
      create: { day, projectSlug: slug, placement, [field]: 1 },
      update: { [field]: { increment: 1 } },
    });
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeOldEnquiries(): Promise<void> {
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const { count } = await this.prisma.projectEnquiry.deleteMany({ where: { createdAt: { lt: cutoff } } });
    if (count > 0) this.logger.log(`Deleted ${count} project enquiries older than ${RETENTION_DAYS} days`);
  }
}
