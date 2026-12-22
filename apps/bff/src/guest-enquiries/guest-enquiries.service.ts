import { createHash, randomInt } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { moveInDateProblem } from '@bhavano/types/guestEnquiry';
import { buildListingPath } from '@bhavano/types/listingPath';
import { isBulkImportOwner, OWNER_UNVERIFIED_MESSAGE } from '../listings/bulk-import-owner';
import { MARKET, MARKET_TIME_ZONE } from '../market/market-config';
import { BOUNCE_REASON_PREFIX, isSpamComplaint } from '../notifications/email-bounces';
import { renderEmail } from '../notifications/emailLayout';
import { EmailProvider } from '../notifications/providers/email.provider';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateGuestEnquiryDto } from './dto';

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const HOUR_MS = 60 * 60 * 1000;
/** Codes one address can be sent in an hour, so the form cannot be used to flood someone's inbox. */
const MAX_CODES_PER_HOUR = 5;
/** Owners one address can write to in a day. */
const MAX_DELIVERED_PER_DAY = 20;
const DELIVERED_RETENTION_DAYS = 180;
const UNCONFIRMED_RETENTION_DAYS = 7;

const LISTING_SELECT = {
  id: true,
  title: true,
  slug: true,
  category: true,
  city: { select: { name: true } },
  area: { select: { name: true } },
  transactionType: true,
  status: true,
  publishState: true,
  moderationState: true,
  owner: { select: { phone: true, email: true, deletedAt: true } },
} as const;

/** Salted with the address, as in EmailVerificationService. */
const hashCode = (email: string, code: string) => createHash('sha256').update(`${email}:${code}`).digest('hex');

/** Enquiries from visitors without an account (docs/plans/us-fix-first.md). The owner hears nothing until the visitor's email is
 * proven, then gets one email whose Reply goes straight to the visitor. */
@Injectable()
export class GuestEnquiriesService {
  private readonly logger = new Logger(GuestEnquiriesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailProvider,
  ) {}

  async create(dto: CreateGuestEnquiryDto): Promise<{ id: string }> {
    this.assertOpen();
    const listing = await this.reachableListing(dto.listingId);

    let moveInDate: Date | null = null;
    if (listing.transactionType === 'rent') {
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: MARKET_TIME_ZONE }).format(new Date());
      const problem = moveInDateProblem(dto.moveInDate, today);
      if (problem) throw new BadRequestException(problem);
      moveInDate = new Date(`${dto.moveInDate}T00:00:00Z`);
    }

    const now = Date.now();
    const [blocked, recentCodes, deliveredToday, already] = await Promise.all([
      this.prisma.suppressionEntry.findUnique({ where: { value: dto.email }, select: { reason: true } }),
      this.prisma.guestEnquiry.count({ where: { email: dto.email, createdAt: { gte: new Date(now - HOUR_MS) } } }),
      this.prisma.guestEnquiry.count({ where: { email: dto.email, deliveredAt: { gte: new Date(now - 24 * HOUR_MS) } } }),
      this.prisma.guestEnquiry.findFirst({
        where: { email: dto.email, listingId: listing.id, deliveredAt: { gte: new Date(now - 24 * HOUR_MS) } },
        select: { id: true },
      }),
    ]);
    if (blocked && isSpamComplaint(blocked.reason)) {
      throw new BadRequestException("We can't send email to this address. Please use a different one, or contact support@bhavano.com.");
    }
    if (already) throw new ConflictException('You already sent an inquiry about this listing today. The reply will come to your email.');
    if (recentCodes >= MAX_CODES_PER_HOUR || deliveredToday >= MAX_DELIVERED_PER_DAY) {
      throw new BadRequestException('Too many inquiries from this email address. Please try again later.');
    }

    const code = randomInt(100000, 1000000).toString();
    const enquiry = await this.prisma.guestEnquiry.create({
      data: {
        listingId: listing.id,
        name: dto.name,
        email: dto.email,
        moveInDate,
        message: dto.message || null,
        codeHash: hashCode(dto.email, code),
        codeExpires: new Date(now + CODE_TTL_MS),
      },
      select: { id: true },
    });

    // Nothing the visitor typed goes into this one: the address is not proven yet, so it may be a stranger's.
    const paragraphs = [
      'Use the code below to send your inquiry on Bhavano. It is valid for 10 minutes.',
      "If you didn't ask for this, you can ignore this email. Nothing is sent without the code.",
    ];
    const sent = await this.email.send(
      dto.email,
      'Your Bhavano inquiry code',
      `Your code is ${code}.\n\n${paragraphs.join('\n\n')}`,
      {
        html: renderEmail({ heading: 'Confirm your email', preheader: 'Your code is inside. It expires in 10 minutes.', paragraphs, code }),
        ignoreBounces: true,
      },
    );
    if (!sent) throw new BadRequestException("Couldn't send the code. Please try again.");
    return enquiry;
  }

  async confirm(id: string, code: string): Promise<{ delivered: true }> {
    this.assertOpen();
    const enquiry = await this.prisma.guestEnquiry.findUnique({ where: { id } });
    if (!enquiry) throw new BadRequestException('Incorrect code');
    if (enquiry.deliveredAt) return { delivered: true };
    if (enquiry.codeExpires.getTime() < Date.now()) throw new BadRequestException('This code has expired. Please ask for a new one.');

    // Counted in the same statement that checks the limit, so parallel guesses cannot get past it.
    const attempt = await this.prisma.guestEnquiry.updateMany({
      where: { id, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (attempt.count === 0) throw new BadRequestException('Too many attempts. Please ask for a new code.');
    if (enquiry.codeHash !== hashCode(enquiry.email, code)) throw new BadRequestException('Incorrect code');

    // The listing may have been closed or taken down since the code was sent.
    const listing = await this.reachableListing(enquiry.listingId);

    // Claimed before sending, so a double tap cannot email the owner twice.
    const claim = await this.prisma.guestEnquiry.updateMany({ where: { id, deliveredAt: null }, data: { deliveredAt: new Date() } });
    if (claim.count === 0) return { delivered: true };

    const site = process.env.PUBLIC_SITE_URL ?? 'https://www.bhavano.com';
    const link = `${site}${buildListingPath({ ...listing, cityName: listing.city.name, area: listing.area.name })}`;
    const paragraphs = [
      `${enquiry.name} is interested in "${listing.title}".`,
      ...(enquiry.moveInDate
        ? [`Move-in date: ${enquiry.moveInDate.toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })}`]
        : []),
      ...(enquiry.message ? [enquiry.message] : []),
      `Email: ${enquiry.email} (confirmed). Reply to this email to answer them.`,
      'They wrote without a Bhavano account, so this inquiry is not in your Messages.',
    ];
    const sent = await this.email.send(
      listing.owner.email,
      `New inquiry from ${enquiry.name}: ${listing.title}`,
      [...paragraphs, `Your listing: ${link}`].join('\n\n'),
      {
        replyTo: enquiry.email,
        html: renderEmail({
          heading: 'You have a new inquiry',
          preheader: `${enquiry.name} asked about your listing.`,
          paragraphs,
          button: { label: 'View your listing', url: link },
        }),
      },
    );
    if (!sent) {
      // Not delivered, so say so, and let the same code be tried again.
      await this.prisma.guestEnquiry.update({ where: { id }, data: { deliveredAt: null } });
      this.logger.error(`Guest enquiry ${id} could not be emailed to the owner of ${listing.id}`);
      throw new BadRequestException("We couldn't reach the owner by email. Please try again, or sign in and send a message.");
    }
    await this.prisma.suppressionEntry.deleteMany({
      where: { value: enquiry.email, reason: { startsWith: BOUNCE_REASON_PREFIX } },
    });
    return { delivered: true };
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeOld(): Promise<void> {
    const before = (days: number) => new Date(Date.now() - days * 24 * HOUR_MS);
    const { count } = await this.prisma.guestEnquiry.deleteMany({
      where: {
        OR: [
          { createdAt: { lt: before(DELIVERED_RETENTION_DAYS) } },
          { deliveredAt: null, createdAt: { lt: before(UNCONFIRMED_RETENTION_DAYS) } },
        ],
      },
    });
    if (count > 0) this.logger.log(`Deleted ${count} old guest enquiries`);
  }

  private assertOpen(): void {
    if (!MARKET.guestEnquiries) throw new NotFoundException();
  }

  /** A live listing whose owner has an account and an email. Never an unclaimed import: those agents have not agreed to hear from us. */
  private async reachableListing(listingId: string) {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, select: LISTING_SELECT });
    if (!listing || listing.status !== 'active' || listing.publishState !== 'live' || listing.moderationState !== 'approved') {
      throw new NotFoundException('This listing is no longer available.');
    }
    if (isBulkImportOwner(listing.owner)) throw new ConflictException(OWNER_UNVERIFIED_MESSAGE);
    const ownerEmail = listing.owner.email;
    if (!ownerEmail || listing.owner.deletedAt) {
      throw new ConflictException('This owner can only be reached by signing in and sending a message.');
    }
    return { ...listing, owner: { email: ownerEmail } };
  }
}
