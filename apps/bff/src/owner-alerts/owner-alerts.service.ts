import { Injectable, Logger } from '@nestjs/common';
import {
  DEFAULT_OWNER_ALERT_ORDER,
  normalizeOffChannels,
  normalizeOwnerAlertOrder,
  type OwnerAlertChannel,
  type OwnerAlertKind,
  paidChannelOpen,
  type FreeAdChannels,
  type OwnerAlertPreferenceDto,
} from '@bhavano/types/ownerAlerts';
import { NotificationsService } from '../notifications/notifications.service';
import { getOwnerAlertSettings } from './owner-alert-settings';
import { Msg91Provider } from '../notifications/providers/msg91.provider';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { isBulkImportOwner } from '../listings/bulk-import-owner';

export interface OwnerAlert {
  kind: OwnerAlertKind;
  listingId: string;
  listingTitle: string;
  /** The other person's first name; absent for a reveal (the owner is not told who looked). */
  name?: string;
  /** The interested person's number, when the owner may see it (see ListingsService.leadPhoneForOwner). Email, and the callback WhatsApp template: the other
   * WhatsApp and SMS templates are approved with name only. */
  phone?: string | null;
  conversationId?: string;
  /** A callback request's optional answers in one line (visit day, move-in). */
  detail?: string;
  /** The ad has Instant Alerts running (every boost includes it). WhatsApp and SMS cost per message, so they are used for Featured ads only; push and email are free for all. */
  featured: boolean;
  /** Use only these channels, still in the owner's order and never one they switched off. Absent = all four. */
  only?: readonly OwnerAlertChannel[];
}

/** Alerts that already told the owner of an ad about a seeker; one of these by WhatsApp or SMS within the day means no interest alert for a free ad. */
const SEEKER_ALERT_LOG_KINDS = ['listing_interest', 'contact_revealed', 'new_message', 'callback_request'];
const FREE_AD_INTEREST_GAP_MS = 24 * 60 * 60 * 1000;

export interface OwnerAlertResult {
  channel: OwnerAlertChannel;
  /** WhatsApp's message id (Meta `wamid…` or MSG91 request id), null for other channels or when the provider returned none. */
  messageId: string | null;
}

/** Walks the owner's channels in the order they chose and stops at the first one that delivers: the app (free, fastest), then WhatsApp / SMS / email as
 * available. An owner with the app always gets the app notification, and the email with it unless a paid channel they ranked higher was used: both are free. A channel that cannot reach the account (no device, no phone, no address) or whose template is not configured yet is skipped silently, so
 * enabling WhatsApp is just setting the template env vars once Meta approves them. See docs/plans/owner-notification-channel-preferences.md. */
@Injectable()
export class OwnerAlertsService {
  private readonly logger = new Logger(OwnerAlertsService.name);
  /** Ads whose free-ad interest alert is being sent now, so two viewers in the same moment do not both pass the once-a-day check. */
  private readonly freeAdInterestInFlight = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly msg91: Msg91Provider,
    private readonly notifications: NotificationsService,
  ) {}

  async getPreference(userId: string): Promise<OwnerAlertPreferenceDto> {
    const [row, user, device, settings] = await Promise.all([
      this.prisma.ownerAlertPreference.findUnique({ where: { userId }, select: { channels: true, offChannels: true } }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { phone: true, email: true } }),
      this.prisma.pushToken.findFirst({ where: { userId }, select: { id: true } }),
      getOwnerAlertSettings(this.prisma),
    ]);
    return {
      freeAdChannels: { whatsapp: settings.whatsappForFreeAds, sms: settings.smsForFreeAds },
      channels: row ? normalizeOwnerAlertOrder(row.channels) : [...DEFAULT_OWNER_ALERT_ORDER],
      confirmed: row !== null,
      available: { push: device !== null, whatsapp: !!user?.phone, sms: !!user?.phone, email: !!user?.email },
      offChannels: normalizeOffChannels(row?.offChannels),
    };
  }

  /** Either argument left out keeps what is stored: older apps send only the order, the on/off switches send only `offChannels`. */
  async setPreference(userId: string, channels?: string[], offChannels?: string[]): Promise<OwnerAlertPreferenceDto> {
    const ordered = channels ? normalizeOwnerAlertOrder(channels) : undefined;
    const off = offChannels ? normalizeOffChannels(offChannels) : undefined;
    await this.prisma.ownerAlertPreference.upsert({
      where: { userId },
      create: { userId, channels: ordered ?? [...DEFAULT_OWNER_ALERT_ORDER], offChannels: off ?? [] },
      update: { ...(ordered ? { channels: ordered } : {}), ...(off ? { offChannels: off } : {}) },
    });
    return this.getPreference(userId);
  }

  /** Fire-and-forget for callers: never throws, never delays the action that caused it. Resolves to the channel that delivered and, for WhatsApp, the
   * provider's message id (both for the caller's ListingNotificationLog rows: the id is what the WhatsApp status webhooks match delivered/read
   * reports to), one entry per channel, or an empty list when nothing could. */
  async alert(ownerId: string, alert: OwnerAlert): Promise<OwnerAlertResult[]> {
    const delivered: OwnerAlertResult[] = [];
    try {
      const [pref, user, settings] = await Promise.all([
        this.prisma.ownerAlertPreference.findUnique({ where: { userId: ownerId }, select: { channels: true, offChannels: true } }),
        this.prisma.user.findUnique({ where: { id: ownerId }, select: { phone: true, email: true } }),
        getOwnerAlertSettings(this.prisma),
      ]);
      const off = new Set(normalizeOffChannels(pref?.offChannels));
      const freeAds: FreeAdChannels = { whatsapp: settings.whatsappForFreeAds, sms: settings.smsForFreeAds };
      if (!user) return delivered;
      const order = pref ? normalizeOwnerAlertOrder(pref.channels) : [...DEFAULT_OWNER_ALERT_ORDER];
      const send = async (channel: OwnerAlertChannel): Promise<boolean> => {
        if (off.has(channel) || (alert.only && !alert.only.includes(channel))) return false;
        const sent = await this.trySend(channel, ownerId, user, alert, freeAds);
        if (sent) delivered.push({ channel, messageId: typeof sent === 'string' ? sent : null });
        return !!sent;
      };
      let first: OwnerAlertChannel | null = null;
      for (const channel of order) {
        // A switched-off channel is passed over, so the next one the owner left on is tried instead.
        if (await send(channel)) {
          first = channel;
          break;
        }
      }
      // A callback request has its own push and always goes to one more channel, so it is left as it is.
      if (first === null || alert.kind === 'callback') return delivered;
      if (first === 'push') await send('email');
      else await send('push');
    } catch (err) {
      this.logger.error(`Owner alert (${alert.kind}) failed for listing ${alert.listingId}`, err);
    }
    return delivered;
  }

  /** The email that goes with the app notification when an owner replies to a seeker who has the app. A seeker without the app gets none, as before.
   * Never throws. Writes its own log row, naming the seeker as the recipient. */
  async emailReplyToSeeker(seekerId: string, reply: { listingId: string; listingTitle: string; name: string; conversationId: string }): Promise<void> {
    try {
      const [user, device] = await Promise.all([
        this.prisma.user.findUnique({ where: { id: seekerId }, select: { phone: true, email: true } }),
        this.prisma.pushToken.findFirst({ where: { userId: seekerId }, select: { id: true } }),
      ]);
      if (!user?.email || !device) return;
      const reachable = await this.notifications.withChannelSwitches(seekerId, user);
      const sent = await this.notifications.sendOwnerAlertEmail(reachable, 'message', { title: reply.listingTitle, name: reply.name }, reply.conversationId);
      if (!sent) return;
      await this.prisma.listingNotificationLog.create({
        data: { listingId: reply.listingId, kind: 'new_message', channel: 'email', userId: seekerId },
      });
    } catch (err) {
      this.logger.error(`Reply email to a seeker failed for listing ${reply.listingId}`, err);
    }
  }

  /** "Someone viewed your ad" for an ad that is not Featured: WhatsApp only, while the admin switch is on, at most once per ad in 24 hours, and not when the
   * owner heard about a seeker on this ad by WhatsApp or SMS in that time. An owner with the app has had the push already, so gets nothing more (unless
   * they ranked WhatsApp above the app). Writes its own log row, because the once-a-day check reads it. Never throws; a failed check sends nothing. */
  async alertInterestOnFreeAd(ownerId: string, seekerId: string, ad: { listingId: string; listingTitle: string; name: string }): Promise<void> {
    const { listingId } = ad;
    if (this.freeAdInterestInFlight.has(listingId)) return;
    this.freeAdInterestInFlight.add(listingId);
    try {
      if (!(await getOwnerAlertSettings(this.prisma)).interestForFreeAds) return;
      const [listing, recent, unlocked] = await Promise.all([
        this.prisma.listing.findUnique({
          where: { id: listingId },
          select: { status: true, moderationState: true, owner: { select: { phone: true } } },
        }),
        this.prisma.listingNotificationLog.findFirst({
          where: {
            listingId,
            kind: { in: SEEKER_ALERT_LOG_KINDS },
            channel: { in: ['whatsapp', 'sms'] },
            sentAt: { gt: new Date(Date.now() - FREE_AD_INTEREST_GAP_MS) },
          },
          select: { id: true },
        }),
        this.prisma.contactReveal.findUnique({ where: { listingId_userId: { listingId, userId: seekerId } }, select: { id: true } }),
      ]);
      if (!listing || listing.status !== 'active' || listing.moderationState !== 'approved' || isBulkImportOwner(listing.owner)) return;
      if (recent || unlocked) return;
      // `featured: true` opens the paid channel: the switch checked above is what allows it here, not "WhatsApp for all ads".
      const sent = await this.alert(ownerId, { kind: 'interest', ...ad, featured: true, only: ['push', 'whatsapp'] });
      const whatsapp = sent.find((s) => s.channel === 'whatsapp');
      if (!whatsapp) return;
      await this.prisma.listingNotificationLog.create({
        data: { listingId, kind: 'listing_interest', channel: 'whatsapp', providerMessageId: whatsapp.messageId },
      });
    } catch (err) {
      this.logger.error(`Free-ad interest alert failed for listing ${listingId}`, err);
    } finally {
      this.freeAdInterestInFlight.delete(listingId);
    }
  }

  private async trySend(
    channel: OwnerAlertChannel,
    ownerId: string,
    user: { phone: string | null; email: string | null },
    a: OwnerAlert,
    freeAds: FreeAdChannels,
  ): Promise<boolean | string> {
    const vars = { title: a.listingTitle, name: a.name };
    switch (channel) {
      case 'push':
        // A callback request is pushed by its own service and goes on to the next channel as well, so the push does not end the walk.
        if (a.kind === 'callback') return false;
        // A message and an interest are pushed by their own code paths, always and before this runs, so "push" is satisfied exactly when the owner has a
        // device. Only the reveal has no push of its own, so it is sent here.
        if (a.kind === 'reveal') {
          return this.push.notifyContactRevealed(ownerId, { listingId: a.listingId, listingTitle: a.listingTitle });
        }
        return (await this.prisma.pushToken.findFirst({ where: { userId: ownerId }, select: { id: true } })) !== null;
      case 'whatsapp': {
        if (!user.phone || !paidChannelOpen('whatsapp', a.featured, freeAds)) return false;
        const suffix = a.kind === 'message' && a.conversationId ? a.conversationId : 'my-listings';
        const { sent, messageId } = await this.msg91.sendOwnerAlert(user.phone, a.kind, {
          ...vars,
          ...(a.kind === 'callback' ? { phone: a.phone, detail: a.detail } : {}),
          buttonSuffix: suffix,
        });
        // The id, when the provider gave one, so the caller can log it for delivery/read tracking.
        return sent ? (messageId ?? true) : false;
      }
      case 'sms':
        return user.phone && paidChannelOpen('sms', a.featured, freeAds) ? this.msg91.sendOwnerAlertSms(user.phone, a.kind, vars) : false;
      case 'email':
        return this.notifications.sendOwnerAlertEmail(user, a.kind, { ...vars, phone: a.phone, ...(a.detail ? { detail: a.detail } : {}) }, a.conversationId);
    }
  }
}

