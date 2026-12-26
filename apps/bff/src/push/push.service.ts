import { addPhotosPath, MIN_PHOTOS } from '@bhavano/types/photoLimits';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MessageDto } from '@bhavano/types';
import { PrismaService } from '../prisma/prisma.service';
import { bothAppsSell, type MarketId } from '@bhavano/types/market';
import { MARKET } from '../market/market-config';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
/** Expo's documented cap per request. */
const CHUNK_SIZE = 100;
/** WhatsApp-preview length — enough to read the gist on a lock screen, short enough not to
 * dump a whole paragraph into a notification. */
const BODY_PREVIEW_CHARS = 140;

/** Android channels the mobile app creates in `apps/mobile/src/lib/push.ts` — must match
 * exactly or Expo drops the notification when the channel is missing. */
export const PUSH_CHANNEL_MESSAGES = 'messages';
export const PUSH_CHANNEL_LISTING_ACTIVITY = 'listing_activity';

/**
 * Android status-bar / tray small icon — drawable name produced by the `expo-notifications`
 * config plugin from `app.config.js`'s `icon: "./assets/android-icon-monochrome.png"`.
 * Omitted payloads fall back to the same default; setting it explicitly keeps kinds consistent
 * if a future channel ever overrides the plugin default.
 */
const ANDROID_NOTIFICATION_ICON = 'notification_icon';

interface ExpoTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

/** Subset of Expo Push Message fields we actually send — see
 * https://docs.expo.dev/push-notifications/sending-notifications/ */
interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  channelId: string;
  data: Record<string, string>;
  priority: 'default' | 'normal' | 'high';
  icon: string;
  subtitle?: string;
  badge?: number;
  collapseId?: string;
  tag?: string;
  threadId?: string;
  interruptionLevel?: 'active' | 'critical' | 'passive' | 'time-sensitive';
  richContent?: { image: string };
}

interface PushContent {
  title: string;
  body: string;
  data: Record<string, string>;
  channelId: string;
  /** iOS — shown under the title. */
  subtitle?: string;
  /** iOS app-icon badge. */
  badge?: number;
  /** Coalesce in-transit + (on iOS) replace displayed. */
  collapseId?: string;
  /** Android — replace an already-shown notification with the same tag. */
  tag?: string;
  /** iOS — visually group related notifications. */
  threadId?: string;
  priority?: 'default' | 'normal' | 'high';
  interruptionLevel?: 'active' | 'critical' | 'passive' | 'time-sensitive';
  /** Large image in the expanded notification (Android out of the box; iOS needs an NSE). */
  imageUrl?: string;
}

/**
 * Expo push to a user's mobile devices for advertiser engagement (messages, listing views /
 * interest, favourites).
 *
 * Called directly over HTTP (no `expo-server-sdk` dependency) for the same reason
 * `whatsapp.provider.ts` calls the Graph API directly — one less package between us and the
 * upstream, and the payload is a single well-documented shape.
 *
 * Best-effort exactly like the notification providers: unconfigured logs and skips, a failed
 * send logs and returns. Nothing here may throw into the request path that triggered it.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  /** Avoid spamming logs on every like/message while the flag is off. */
  private loggedDisabledSkip = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    if (this.enabled) {
      if (this.accessToken) {
        this.logger.log('Expo push enabled (EXPO_PUSH_ENABLED=true, EXPO_ACCESS_TOKEN set)');
      } else {
        this.logger.warn(
          'Expo push enabled but EXPO_ACCESS_TOKEN is unset — Expo will 403 if the project has push security on (@finfolia-technologies-llp/bhavano)',
        );
      }
    } else {
      this.logger.warn(
        'Expo push disabled — set EXPO_PUSH_ENABLED=true on this BFF and restart to deliver OS notifications',
      );
    }
  }

  /** Off by default — a dev machine has no Expo project set up and should not be firing real
   * pushes. Set EXPO_PUSH_ENABLED=true in the deployed BFF. */
  get enabled(): boolean {
    return this.config.get<string>('EXPO_PUSH_ENABLED') === 'true';
  }

  /** Personal access token from expo.dev → Access tokens. Required when the EAS project has
   * "Enhanced security for push notifications" enabled (anonymous send → 403 UNAUTHORIZED). */
  private get accessToken(): string | undefined {
    const raw = this.config.get<string>('EXPO_ACCESS_TOKEN')?.trim();
    return raw || undefined;
  }

  /** Upsert on the token, not on (userId, platform): the same physical device logging into a
   * different account must re-point its one row, so the previous user stops getting this
   * device's message pushes. */
  async registerToken(
    userId: string,
    token: string,
    platform: 'ios' | 'android',
  ): Promise<void> {
    await this.prisma.pushToken.upsert({
      where: { token },
      update: { userId, platform, lastSeenAt: new Date() },
      create: { userId, token, platform },
    });
  }

  async removeToken(token: string): Promise<void> {
    await this.prisma.pushToken.deleteMany({ where: { token } });
  }

  /** Returns whether a send was attempted (see `sendToUser`'s own doc comment) — callers log a
   * `new_message` row to `ListingNotificationLog` (`channel: 'push'`) when this is `true`, the
   * same way the Instant-Alerts-gated email/WhatsApp leg already logs itself in
   * `MessagingService.deliverInstantAlertMessageNotification`. */
  async notifyNewMessage(
    recipientId: string,
    message: MessageDto,
    senderName: string,
    opts: { unreadCount?: number; listingTitle?: string; imageUrl?: string } = {},
  ): Promise<boolean> {
    // Always a freshly-sent message here (see sendMessage/sendFirstMessage), never a deleted
    // one, so body is never actually null despite MessageDto's general shape.
    const rawBody = message.body!;
    const body =
      rawBody.length > BODY_PREVIEW_CHARS ? `${rawBody.slice(0, BODY_PREVIEW_CHARS - 1)}…` : rawBody;
    const listingTitle = opts.listingTitle?.trim();

    return this.sendToUser(recipientId, {
      // Listing title leads, sender is a prefix on the message — the group-chat convention. Not
      // Expo's `subtitle` for the sender: that field is iOS-only, so on Android the sender would
      // vanish entirely. Falls back to the sender as title when the ad's title is unknown.
      title: listingTitle || senderName,
      // Leading 💬, like the ❤️ / 👀 on the listing-activity pushes — it marks this as a message
      // at a glance and is the one icon that renders identically on iOS and Android.
      body: `💬 ${listingTitle ? `${senderName}: ${body}` : body}`,
      badge: opts.unreadCount,
      channelId: PUSH_CHANNEL_MESSAGES,
      priority: 'high',
      interruptionLevel: 'time-sensitive',
      collapseId: message.conversationId,
      tag: `msg:${message.conversationId}`,
      threadId: message.conversationId,
      imageUrl: opts.imageUrl,
      data: {
        kind: 'message',
        conversationId: message.conversationId,
        ...(listingTitle ? { listingTitle } : {}),
      },
    });
  }

  /** Owner push when a logged-in seeker opens their listing (interest / view). Returns whether a
   * send was attempted — the caller (`ListingsService.notifyOwnerOfInterest`) logs a
   * `listing_interest` row to `ListingNotificationLog` (`channel: 'push'`) when this is `true`,
   * the same way its Instant-Alerts-gated email/WhatsApp leg already logs itself. */
  async notifyListingInterest(
    recipientId: string,
    params: {
      listingId: string;
      listingTitle: string;
      interestedName: string;
      imageUrl?: string;
      /** This person's number, set only when the owner may see it free (Featured ad or Agent Pro, Seeker contact on, person shareable). */
      phone?: string | null;
    },
  ): Promise<boolean> {
    return this.sendToUser(recipientId, {
      title: params.listingTitle,
      body: `👀 ${params.interestedName} viewed your ad${params.phone ? ` · call ${params.phone}` : ''}`,
      channelId: PUSH_CHANNEL_LISTING_ACTIVITY,
      priority: 'high',
      interruptionLevel: 'active',
      collapseId: `interest:${params.listingId}`,
      tag: `interest:${params.listingId}`,
      threadId: params.listingId,
      imageUrl: params.imageUrl,
      data: {
        kind: 'listing_interest',
        path: '/my-listings',
        listingId: params.listingId,
      },
    });
  }

  /** Owner push for a callback request: the number is in it, so the owner can call from the notification. `reminder` is the one next-day repeat. */
  async notifyCallbackRequest(
    recipientId: string,
    params: { listingId: string; listingTitle: string; name: string; phone: string; detail: string; reminder: boolean },
  ): Promise<boolean> {
    return this.sendToUser(recipientId, {
      title: params.reminder ? `${params.name} is still waiting for your call` : `📞 ${params.name} asked you to call`,
      body: [`Call ${params.phone}`, params.detail, params.listingTitle].filter(Boolean).join(' · '),
      channelId: PUSH_CHANNEL_LISTING_ACTIVITY,
      priority: 'high',
      interruptionLevel: 'active',
      collapseId: `callback:${params.listingId}:${params.phone}`,
      tag: `callback:${params.listingId}:${params.phone}`,
      threadId: params.listingId,
      data: { kind: 'callback_request', path: '/my-listings', listingId: params.listingId },
    });
  }

  /** Owner push when someone unlocks their contact details. Anonymous on purpose: the app does not tell the owner who looked (the seeker spent a reveal
   * to call, not to be called back). Returns whether a send was attempted, like the other owner pushes. */
  async notifyContactRevealed(recipientId: string, params: { listingId: string; listingTitle: string }): Promise<boolean> {
    return this.sendToUser(recipientId, {
      title: params.listingTitle,
      body: '📞 Someone viewed your number',
      channelId: PUSH_CHANNEL_LISTING_ACTIVITY,
      priority: 'high',
      interruptionLevel: 'active',
      collapseId: `reveal:${params.listingId}`,
      tag: `reveal:${params.listingId}`,
      threadId: params.listingId,
      data: { kind: 'contact_revealed', path: '/my-listings', listingId: params.listingId },
    });
  }

  /** Seeker push when a new ad matches their saved search. Opens the ad. Returns whether a send was attempted, like the owner pushes. */
  async notifySavedSearchMatch(recipientId: string, params: { listingId: string; listingTitle: string; savedSearchName: string }): Promise<boolean> {
    return this.sendToUser(recipientId, {
      title: `New match for "${params.savedSearchName}"`,
      body: `🏠 ${params.listingTitle}`,
      channelId: PUSH_CHANNEL_LISTING_ACTIVITY,
      priority: 'high',
      interruptionLevel: 'active',
      collapseId: `match:${params.listingId}`,
      tag: `match:${params.listingId}`,
      threadId: 'saved_search_match',
      data: { kind: 'saved_search_match', path: `/listing/${params.listingId}`, listingId: params.listingId },
    });
  }

  /** Owner push when someone favourites their listing — all ads, not only boosted (email/WhatsApp
   * for likes stays boost-gated). Returns whether a send was attempted — the caller
   * (`ListingsService.notifyOwnerOfLike`) logs a `liked` row to `ListingNotificationLog`
   * (`channel: 'push'`) when this is `true`, the same way its boost-gated email/WhatsApp leg
   * already logs itself. */
  async notifyListingFavourite(
    recipientId: string,
    params: {
      listingId: string;
      listingTitle: string;
      likerName: string;
      imageUrl?: string;
      /** Same rule as `notifyListingInterest`'s `phone`. */
      phone?: string | null;
    },
  ): Promise<boolean> {
    return this.sendToUser(recipientId, {
      title: params.listingTitle,
      body: `❤️ ${params.likerName} favourited your ad${params.phone ? ` · call ${params.phone}` : ''}`,
      channelId: PUSH_CHANNEL_LISTING_ACTIVITY,
      priority: 'high',
      interruptionLevel: 'active',
      collapseId: `favourite:${params.listingId}`,
      tag: `favourite:${params.listingId}`,
      threadId: params.listingId,
      imageUrl: params.imageUrl,
      data: {
        kind: 'listing_favourite',
        path: '/my-listings',
        listingId: params.listingId,
      },
    });
  }

  /** Referral programme alerts (signup, reward, expiry, revoked). Tapping opens the app's
   * Referrals screen. `kind` doubles as the collapse key, so a repeat replaces the last one. */
  async notifyReferral(
    recipientId: string,
    params: { kind: 'referral_signup' | 'referral_reward' | 'referral_expiring' | 'referral_revoked'; title: string; body: string },
  ): Promise<void> {
    await this.sendToUser(recipientId, {
      title: params.title,
      body: params.body,
      channelId: PUSH_CHANNEL_LISTING_ACTIVITY,
      priority: 'default',
      interruptionLevel: 'active',
      collapseId: params.kind,
      tag: params.kind,
      data: { kind: params.kind, path: '/referrals' },
    });
  }

  /** "You posted recently" return nudge (see `ListingPostedReminderJob`) — pushes the Featured
   * upgrade when the listing isn't boosted yet, otherwise a plain check-in. Mirrors
   * `notifyListingFavourite`'s "all ads, not only boosted" push reach — the boost gate on this
   * notification is about *copy* (whether to pitch Featured), not about whether to send at all. */
  async notifyListingPostedReminder(
    recipientId: string,
    listingTitle: string,
    isBoosted: boolean,
  ): Promise<void> {
    await this.sendToUser(recipientId, {
      title: listingTitle,
      body: isBoosted || !bothAppsSell(MARKET)
        ? `How's "${listingTitle}" doing? Check your views and messages.`
        : `🌟 Feature "${listingTitle}" to get seen first`,
      channelId: PUSH_CHANNEL_LISTING_ACTIVITY,
      priority: 'default',
      interruptionLevel: 'active',
      collapseId: `posted-reminder:${listingTitle}`,
      tag: 'posted-reminder',
      data: { kind: 'listing_posted_reminder', path: '/my-listings' },
    });
  }

  /** "Finish posting your ad" — see `NotificationsService.notifyPendingCheckoutReminder` and
   * docs/plans/pending-checkout-payment-reminder.md. `path` carries the listing id as
   * `?openPublishCheckout=<id>` (not a bare `/my-listings`), which `AutoOpenPublishCheckout`
   * reads to reopen that specific listing's checkout modal — `onNotificationTap`
   * (apps/mobile/src/lib/push.ts) already forwards this `path` string as-is, so no mobile code
   * change was needed to support it. */
  async notifyPendingCheckoutReminder(
    recipientId: string,
    listingTitle: string,
    listingId: string,
    previewOnly = false,
    stage: 1 | 2 | 3 = 1,
    goLiveDay: string | null = null,
    photosPending = false,
  ): Promise<void> {
    const { title, body } = photosPending ? photosNeededPushCopy(listingTitle, stage) : pendingCheckoutPushCopy(listingTitle, previewOnly, stage, goLiveDay);
    await this.sendToUser(recipientId, {
      title,
      body,
      channelId: PUSH_CHANNEL_LISTING_ACTIVITY,
      priority: 'default',
      interruptionLevel: 'active',
      collapseId: `pending-checkout-reminder:${listingId}`,
      tag: 'pending-checkout-reminder',
      data: {
        kind: 'pending_checkout_reminder',
        path: photosPending ? addPhotosPath(listingId) : `/my-listings?openPublishCheckout=${listingId}`,
      },
    });
  }

  /** Daily recap of activity on currently Featured listings — a boost benefit and additive to
   * the real-time pushes above. See docs/plans/owner-win-back-notifications-and-mobile-email-capture.md. */
  async notifyDailyActivityDigest(
    recipientId: string,
    counts: { views: number; favourites: number; messages: number },
  ): Promise<void> {
    await this.sendToUser(recipientId, {
      title: 'Your Featured ad activity',
      body: `👀 ${counts.views} views · ❤️ ${counts.favourites} favourites · 💬 ${counts.messages} new messages`,
      channelId: PUSH_CHANNEL_LISTING_ACTIVITY,
      priority: 'default',
      interruptionLevel: 'active',
      collapseId: 'daily-activity-digest',
      tag: 'daily-activity-digest',
      data: { kind: 'daily_activity_digest', path: '/my-listings' },
    });
  }

  /** Returns whether a send was actually attempted (at least one registered device existed) —
   * not full delivery confirmation, which Expo's fire-and-forget ticket API can't give beyond
   * "accepted for delivery" anyway. Callers that need to log a notification as sent (see
   * `notifyNewMessage`/`notifyListingFavourite`/`notifyListingInterest`'s own doc comments) use
   * this the same way `dispatchPushPreferEmailPreferWhatsapp` already uses `pushToken.findFirst`
   * — token existence, not delivery success, is the only signal available. */
  private async sendToUser(recipientId: string, content: PushContent): Promise<boolean> {
    if (!this.enabled) {
      if (!this.loggedDisabledSkip) {
        this.loggedDisabledSkip = true;
        this.logger.warn(
          `Skipping push for user ${recipientId} (and further recipients) — EXPO_PUSH_ENABLED is not "true"`,
        );
      }
      return false;
    }

    try {
      const tokens = await this.prisma.pushToken.findMany({
        where: { userId: recipientId },
        select: { token: true },
      });
      if (tokens.length === 0) {
        // Not debug: "the recipient has no registered device" is the most common reason a push
        // never shows up, and it has to be visible at the default log level to diagnose.
        this.logger.log(
          `No PushToken rows for user ${recipientId}; nothing to send for "${content.title}"`,
        );
        return false;
      }

      const stale = new Set<string>();
      let accepted = 0;
      let rejected = 0;
      for (let i = 0; i < tokens.length; i += CHUNK_SIZE) {
        const chunk = tokens.slice(i, i + CHUNK_SIZE);
        const payload: ExpoPushMessage[] = chunk.map(({ token }) => {
          const msg: ExpoPushMessage = {
            to: token,
            title: content.title,
            body: content.body,
            sound: 'default',
            channelId: content.channelId,
            data: content.data,
            priority: content.priority ?? 'high',
            icon: ANDROID_NOTIFICATION_ICON,
          };
          if (content.subtitle) msg.subtitle = content.subtitle;
          if (content.badge !== undefined) msg.badge = content.badge;
          if (content.collapseId) msg.collapseId = content.collapseId;
          if (content.tag) msg.tag = content.tag;
          if (content.threadId) msg.threadId = content.threadId;
          if (content.interruptionLevel) msg.interruptionLevel = content.interruptionLevel;
          if (content.imageUrl) msg.richContent = { image: content.imageUrl };
          return msg;
        });

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        };
        if (this.accessToken) {
          headers.Authorization = `Bearer ${this.accessToken}`;
        }

        const res = await fetch(EXPO_PUSH_URL, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          this.logger.error(
            `Expo push failed (${res.status}) for user ${recipientId}: ${await res.text()}`,
          );
          continue;
        }

        const parsed = (await res.json()) as { data?: ExpoTicket[] };
        (parsed.data ?? []).forEach((ticket, idx) => {
          if (ticket.status === 'ok') accepted += 1;
          else rejected += 1;
          if (ticket.status === 'error') {
            if (ticket.details?.error === 'DeviceNotRegistered') {
              stale.add(chunk[idx].token);
            } else {
              this.logger.warn(
                `Expo push ticket error for user ${recipientId}: ${ticket.message ?? ticket.details?.error ?? 'unknown'}`,
              );
            }
          }
        });
      }

      this.logger.log(
        `Push to user ${recipientId} ("${content.title}"): ${tokens.length} device(s), ${accepted} accepted by Expo, ${rejected} rejected`,
      );

      if (stale.size > 0) {
        this.logger.warn(
          `Removing ${stale.size} unregistered push token(s) for user ${recipientId} (Expo: DeviceNotRegistered) — the device re-registers on its next login or cold start`,
        );
        await this.prisma.pushToken.deleteMany({
          where: { token: { in: [...stale] } },
        });
      }
      return true;
    } catch (error) {
      this.logger.error(
        `Expo push threw for user ${recipientId}: ${error instanceof Error ? error.message : error}`,
      );
      return false;
    }
  }
}

/** Push copy for an ad saved to add photos later — docs/plans/save-ad-add-photos-later.md. */
export function photosNeededPushCopy(listingTitle: string, stage: 1 | 2 | 3): { title: string; body: string } {
  if (stage === 1) return { title: 'Your ad is saved', body: `Add ${MIN_PHOTOS} photos to "${listingTitle}" so it can go live.` };
  if (stage === 2) return { title: 'Your ad is waiting for photos', body: `"${listingTitle}" needs ${MIN_PHOTOS} photos. Phone photos are fine.` };
  return { title: 'Last reminder', body: `"${listingTitle}" still isn't live. Add ${MIN_PHOTOS} photos, or ask us to help.` };
}

/** Push copy per reminder stage — see docs/plans/unpublished-preview-reminder-sequence.md. */
export function pendingCheckoutPushCopy(
  listingTitle: string,
  previewOnly: boolean,
  stage: 1 | 2 | 3,
  goLiveDay: string | null = null,
  marketId: MarketId = MARKET.id,
): { title: string; body: string } {
  if (goLiveDay) {
    return {
      title: previewOnly ? 'Your ad is not live yet' : 'Complete payment to publish',
      body: `"${listingTitle}": pay to go live now, or it goes live on ${goLiveDay}.`,
    };
  }
  if (stage === 2) {
    return previewOnly
      ? { title: 'Your ad is still waiting', body: `"${listingTitle}" is saved. Featured is optional — post it now.` }
      : { title: 'Your ad is waiting to go live', body: `Payment for "${listingTitle}" wasn't completed. ${marketId === 'in' ? 'Try UPI, card or net banking.' : 'Try again, or use a different card.'}` };
  }
  if (stage === 3) {
    return { title: 'Last reminder', body: `"${listingTitle}" still isn't live. Finish posting in a minute, or ask us to help.` };
  }
  return {
    title: previewOnly ? 'Finish posting your ad' : 'Complete payment to publish',
    body: `"${listingTitle}" isn't live yet — finish posting it.`,
  };
}
