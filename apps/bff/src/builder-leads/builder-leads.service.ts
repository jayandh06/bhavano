import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  BUILDER_CONSENT_TEXT,
  BUILDER_CONTACT_EMAIL,
  BUILDER_SELLS_LABELS,
  type AdminBuilderLeadPage,
  type BuilderSells,
} from '@bhavano/types/builderLead';
import { PrismaService } from '../prisma/prisma.service';
import { EmailProvider } from '../notifications/providers/email.provider';
import { MARKET } from '../market/market-config';
import type { CreateBuilderLeadDto, ListBuilderLeadsDto } from './dto';

const RETENTION_DAYS = 365;

@Injectable()
export class BuilderLeadsService {
  private readonly logger = new Logger(BuilderLeadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailProvider,
  ) {}

  async create(dto: CreateBuilderLeadDto): Promise<{ ok: true }> {
    if (MARKET.id !== 'in') throw new NotFoundException();
    const lead = {
      contactName: dto.contactName,
      company: dto.company,
      city: dto.city,
      sells: dto.sells ?? 'homes',
      email: dto.email,
      phone: dto.phone,
      projectName: dto.projectName || null,
      companyWebsite: dto.companyWebsite || null,
      message: dto.message || null,
    };
    // Saved before the email, which can fail quietly. A repeat from the same company and address is not emailed again.
    const { count } = await this.prisma.builderLead.createMany({
      data: [{ ...lead, consentText: BUILDER_CONSENT_TEXT }],
      skipDuplicates: true,
    });
    if (count > 0) {
      await this.email.send(
        BUILDER_CONTACT_EMAIL,
        `[Bhavano builder] ${lead.company}, ${lead.city}`,
        [
          `Company: ${lead.company}`,
          `Contact: ${lead.contactName}`,
          `City:    ${lead.city}`,
          `Selling: ${BUILDER_SELLS_LABELS[lead.sells]}`,
          `Email:   ${lead.email}`,
          `Phone:   ${lead.phone}`,
          `Project: ${lead.projectName ?? '-'}`,
          `Website: ${lead.companyWebsite ?? '-'}`,
          '',
          lead.message ?? '',
        ].join('\n'),
      );
    }
    return { ok: true };
  }

  async list({ offset = 0, limit = 50 }: ListBuilderLeadsDto): Promise<AdminBuilderLeadPage> {
    const [rows, total] = await Promise.all([
      this.prisma.builderLead.findMany({ orderBy: { createdAt: 'desc' }, skip: offset, take: limit, omit: { consentText: true } }),
      this.prisma.builderLead.count(),
    ]);
    return { items: rows.map((row) => ({ ...row, sells: row.sells as BuilderSells, createdAt: row.createdAt.toISOString() })), total };
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeOld(): Promise<void> {
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const { count } = await this.prisma.builderLead.deleteMany({ where: { createdAt: { lt: cutoff } } });
    if (count > 0) this.logger.log(`Deleted ${count} builder leads older than ${RETENTION_DAYS} days`);
  }
}
