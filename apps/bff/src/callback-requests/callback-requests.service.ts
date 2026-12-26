import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  CALLBACK_KINDS,
  callbackDetailLines,
  callbackDetailsFor,
  callbackDetailsProblem,
  callbackKindFor,
  type CallbackDetails,
  type CallbackKind,
  type CallbackRequestAdminDto,
  type CallbackRequestCreatedDto,
  type CallbackRequestDto,
  type CallbackRequestSettingsDto,
} from '@bhavano/types/callbackRequest';
import { AuthService } from '../auth/auth.service';
import { isBulkImportOwner, OWNER_UNVERIFIED_MESSAGE } from '../listings/bulk-import-owner';
import { MARKET_TIME_ZONE } from '../market/market-config';
import { OwnerAlertsService } from '../owner-alerts/owner-alerts.service';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { callbacksInMarket, getCallbackRequestSettings, setCallbackRequestSettings } from './callback-request-settings';
import type { CreateCallbackRequestDto } from './dto';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** Codes one number can be sent in an hour, so the form cannot be used to flood someone's phone. */
const MAX_CODES_PER_HOUR = 5;
/** Owners one number can ask in a day. */
const MAX_CONFIRMED_PER_DAY = 10;
/** A code lasts 10 minutes; a request older than this cannot be confirmed with a later login code. */
const CONFIRM_WINDOW_MS = 15 * 60 * 1000;
const CONFIRMED_RETENTION_DAYS = 180;
const UNCONFIRMED_RETENTION_DAYS = 7;
const REMIND_AFTER_MS = 18 * HOUR_MS;
const REMIND_BEFORE_MS = 72 * HOUR_MS;

const LISTING_SELECT = {
  id: true,
  title: true,
  category: true,
  transactionType: true,
  status: true,
  publishState: true,
  moderationState: true,
  ownerId: true,
  owner: { select: { phone: true, deletedAt: true } },
} as const;

interface CallbackRow {
  visitDate: Date | null;
  visitSlot: string | null;
  moveInDate: Date | null;
  sharingType: string | null;
  buyTimeline: string | null;
}

const toDate = (value?: string) => (value ? new Date(`${value}T00:00:00Z`) : null);

function detailsOf(row: CallbackRow): CallbackDetails {
  return {
    ...(row.visitDate ? { visitDate: row.visitDate.toISOString().slice(0, 10) } : {}),
    ...(row.visitSlot ? { visitSlot: row.visitSlot as CallbackDetails['visitSlot'] } : {}),
    ...(row.moveInDate ? { moveInDate: row.moveInDate.toISOString().slice(0, 10) } : {}),
    ...(row.sharingType ? { sharingType: row.sharingType as CallbackDetails['sharingType'] } : {}),
    ...(row.buyTimeline ? { buyTimeline: row.buyTimeline as CallbackDetails['buyTimeline'] } : {}),
  };
}

/** "Request a callback" (docs/plans/callback-requests.md). The owner hears nothing until the seeker's number is confirmed. Free for both sides: it spends no
 * reveal credit, and the owner sees the number whether or not the ad is Featured. */
@Injectable()
export class CallbackRequestsService {
  private readonly logger = new Logger(CallbackRequestsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly ownerAlerts: OwnerAlertsService,
    private readonly push: PushService,
  ) {}

  async create(dto: CreateCallbackRequestDto, userId?: string): Promise<CallbackRequestCreatedDto> {
    const { listing, kind } = await this.reachableListing(dto.listingId);
    if (listing.owner.phone === dto.phone || listing.ownerId === userId) throw new BadRequestException('This is your own ad.');

    const today = new Intl.DateTimeFormat('en-CA', { timeZone: MARKET_TIME_ZONE }).format(new Date());
    const details = callbackDetailsFor(kind, dto);
    const problem = callbackDetailsProblem(details, today);
    if (problem) throw new BadRequestException(problem);

    const now = Date.now();
    const [recent, confirmedToday, already, user] = await Promise.all([
      this.prisma.callbackRequest.count({ where: { phone: dto.phone, createdAt: { gte: new Date(now - HOUR_MS) } } }),
      this.prisma.callbackRequest.count({ where: { phone: dto.phone, confirmedAt: { gte: new Date(now - DAY_MS) } } }),
      this.prisma.callbackRequest.findFirst({
        where: { phone: dto.phone, listingId: listing.id, confirmedAt: { gte: new Date(now - DAY_MS) } },
        select: { id: true },
      }),
      userId ? this.prisma.user.findUnique({ where: { id: userId }, select: { phone: true, phoneVerifiedAt: true } }) : null,
    ]);
    if (already) throw new ConflictException('You already asked for a callback on this ad today. The owner has your number.');
    if (recent >= MAX_CODES_PER_HOUR || confirmedToday >= MAX_CONFIRMED_PER_DAY) {
      throw new BadRequestException('Too many callback requests from this number. Please try again later.');
    }

    const row = await this.prisma.callbackRequest.create({
      data: {
        listingId: listing.id,
        kind,
        name: dto.name,
        phone: dto.phone,
        visitDate: toDate(details.visitDate),
        visitSlot: details.visitSlot ?? null,
        moveInDate: toDate(details.moveInDate),
        sharingType: details.sharingType ?? null,
        buyTimeline: details.buyTimeline ?? null,
      },
      select: { id: true },
    });

    // Signed in with this very number, already verified: a code would prove nothing new.
    if (user?.phoneVerifiedAt && user.phone === dto.phone) {
      await this.deliver(row.id);
      return { id: row.id, confirmed: true };
    }
    const channel = await this.auth.sendOtp(dto.phone);
    return { id: row.id, confirmed: false, channel };
  }

  async confirm(id: string, code: string): Promise<{ confirmed: true }> {
    const row = await this.prisma.callbackRequest.findUnique({
      where: { id },
      select: { phone: true, listingId: true, confirmedAt: true, createdAt: true },
    });
    if (!row) throw new BadRequestException('Incorrect code');
    if (row.confirmedAt) return { confirmed: true };
    if (Date.now() - row.createdAt.getTime() > CONFIRM_WINDOW_MS) throw new BadRequestException('This code has expired. Please ask for a new one.');
    // The ad may have been closed since the code was sent.
    await this.reachableListing(row.listingId);
    await this.auth.consumeOtp(row.phone, code);
    await this.deliver(id);
    return { confirmed: true };
  }

  /** The owner's own requests on one ad, newest first. `markOpened` is false while staff view the site as the owner. */
  async listForOwner(listingId: string, ownerId: string, markOpened: boolean): Promise<CallbackRequestDto[]> {
    await this.assertOwner(listingId, ownerId);
    const rows = await this.prisma.callbackRequest.findMany({
      where: { listingId, confirmedAt: { not: null } },
      orderBy: { confirmedAt: 'desc' },
      take: 100,
    });
    if (markOpened && rows.some((r) => !r.ownerOpenedAt)) {
      await this.prisma.callbackRequest.updateMany({
        where: { id: { in: rows.map((r) => r.id) }, ownerOpenedAt: null },
        data: { ownerOpenedAt: new Date() },
      });
    }
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      requestedAt: r.confirmedAt!.toISOString(),
      contactedAt: r.ownerContactedAt?.toISOString() ?? null,
      ...detailsOf(r),
    }));
  }

  async markContacted(id: string, ownerId: string): Promise<void> {
    const { count } = await this.prisma.callbackRequest.updateMany({
      where: { id, confirmedAt: { not: null }, ownerContactedAt: null, listing: { ownerId } },
      data: { ownerContactedAt: new Date() },
    });
    if (count > 0) return;
    const row = await this.prisma.callbackRequest.findFirst({ where: { id, listing: { ownerId } }, select: { id: true } });
    if (!row) throw new NotFoundException();
  }

  /** The switches, and the last 30 days per kind of ad. */
  async adminView(): Promise<CallbackRequestAdminDto> {
    const since = { gte: new Date(Date.now() - 30 * DAY_MS) };
    const [settings, rows] = await Promise.all([
      getCallbackRequestSettings(this.prisma),
      this.prisma.callbackRequest.groupBy({
        by: ['kind'],
        where: { createdAt: since },
        // Counts the rows where the column is set.
        _count: { _all: true, confirmedAt: true, ownerOpenedAt: true, ownerContactedAt: true },
      }),
    ]);
    const byKind = new Map(rows.map((r) => [r.kind, r._count]));
    return {
      settings,
      stats: CALLBACK_KINDS.map((kind) => {
        const c = byKind.get(kind);
        return { kind, codesSent: c?._all ?? 0, confirmed: c?.confirmedAt ?? 0, opened: c?.ownerOpenedAt ?? 0, contacted: c?.ownerContactedAt ?? 0 };
      }),
    };
  }

  setSettings(input: CallbackRequestSettingsDto): Promise<CallbackRequestSettingsDto> {
    return setCallbackRequestSettings(this.prisma, input);
  }

  /** One reminder, the next day, for a request the owner has not opened. Daytime only. */
  @Cron('25 9-19 * * *', { timeZone: MARKET_TIME_ZONE })
  async remindOwners(): Promise<void> {
    if (!callbacksInMarket()) return;
    const now = Date.now();
    const due = await this.prisma.callbackRequest.findMany({
      where: {
        confirmedAt: { lte: new Date(now - REMIND_AFTER_MS), gte: new Date(now - REMIND_BEFORE_MS) },
        ownerOpenedAt: null,
        remindedAt: null,
        listing: { status: 'active', publishState: 'live' },
      },
      select: { id: true, listingId: true },
      orderBy: { confirmedAt: 'desc' },
      take: 200,
    });
    const reminded = new Set<string>();
    for (const row of due) {
      // Claimed first, so two servers cannot both send it.
      const { count } = await this.prisma.callbackRequest.updateMany({ where: { id: row.id, remindedAt: null }, data: { remindedAt: new Date() } });
      // Several unopened requests on one ad make one reminder: My listings shows them all.
      if (count === 0 || reminded.has(row.listingId)) continue;
      reminded.add(row.listingId);
      await this.tellOwner(row.id, true);
    }
    if (reminded.size > 0) this.logger.log(`Reminded owners of ${reminded.size} ads about unopened callback requests`);
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeOld(): Promise<void> {
    const before = (days: number) => new Date(Date.now() - days * DAY_MS);
    const { count } = await this.prisma.callbackRequest.deleteMany({
      where: {
        OR: [
          { createdAt: { lt: before(CONFIRMED_RETENTION_DAYS) } },
          { confirmedAt: null, createdAt: { lt: before(UNCONFIRMED_RETENTION_DAYS) } },
        ],
      },
    });
    if (count > 0) this.logger.log(`Deleted ${count} old callback requests`);
  }

  /** Confirms once (a double tap tells the owner once), then tells the owner without holding up the seeker. */
  private async deliver(id: string): Promise<void> {
    const { count } = await this.prisma.callbackRequest.updateMany({ where: { id, confirmedAt: null }, data: { confirmedAt: new Date() } });
    if (count > 0) void this.tellOwner(id, false);
  }

  /** The app notification and, as well, the owner's first other channel (WhatsApp unless they chose otherwise): a callback waits on the owner, so it does not
   * stop at a push nobody may see. Never throws: the request is in My listings either way. */
  private async tellOwner(id: string, reminder: boolean): Promise<void> {
    try {
      const row = await this.prisma.callbackRequest.findUnique({
        where: { id },
        include: { listing: { select: { id: true, title: true, ownerId: true } } },
      });
      if (!row) return;
      const { listing } = row;
      const kind = reminder ? 'callback_reminder' : 'callback_request';
      const detail = callbackDetailLines(detailsOf(row)).join(' · ');
      const pushed = await this.push.notifyCallbackRequest(listing.ownerId, { listingId: listing.id, listingTitle: listing.title, name: row.name, phone: row.phone, detail, reminder });
      if (pushed) await this.logAlert(listing.id, kind, 'push', null);
      const sent = await this.ownerAlerts.alert(listing.ownerId, {
        kind: 'callback',
        listingId: listing.id,
        listingTitle: listing.title,
        name: row.name,
        phone: row.phone,
        detail,
        // Callback alerts are free on every ad, so the paid channels are open whether or not it is Featured.
        featured: true,
      });
      for (const { channel, messageId } of sent) await this.logAlert(listing.id, kind, channel, messageId);
    } catch (err) {
      this.logger.error(`Could not tell the owner about callback request ${id}`, err);
    }
  }

  private async logAlert(listingId: string, kind: 'callback_request' | 'callback_reminder', channel: string, providerMessageId: string | null): Promise<void> {
    await this.prisma.listingNotificationLog.create({ data: { listingId, kind, channel, providerMessageId } });
  }

  private async assertOwner(listingId: string, ownerId: string): Promise<void> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, select: { ownerId: true } });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.ownerId !== ownerId) throw new ForbiddenException('Not your listing');
  }

  /** A live ad of a kind that is switched on, whose owner has an account here. Never an unclaimed import: that business has not agreed to hear from us. */
  private async reachableListing(listingId: string) {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, select: LISTING_SELECT });
    if (!listing || listing.status !== 'active' || listing.publishState !== 'live' || listing.moderationState !== 'approved') {
      throw new NotFoundException('This ad is no longer available.');
    }
    const kind: CallbackKind | null = callbackKindFor(listing.category, listing.transactionType);
    if (!kind || !(await getCallbackRequestSettings(this.prisma))[kind]) throw new NotFoundException('Callback requests are not available on this ad.');
    if (isBulkImportOwner(listing.owner) || listing.owner.deletedAt) throw new ConflictException(OWNER_UNVERIFIED_MESSAGE);
    return { listing, kind };
  }
}
