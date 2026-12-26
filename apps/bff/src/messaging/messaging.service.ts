import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  AdminConversationRowDto,
  AdminConversationRowsPage,
  AdminConversationsPage,
  ConversationDetailDto,
  ConversationSummaryDto,
  MessageCardDto,
  MessageDto,
} from '@bhavano/types';
import { PrismaService } from '../prisma/prisma.service';
import { OwnerAlertsService } from '../owner-alerts/owner-alerts.service';
import { ListingsService } from '../listings/listings.service';
import { isBulkImportOwner, OWNER_UNVERIFIED_MESSAGE } from '../listings/bulk-import-owner';
import type { Conversation, Message, Prisma } from '@prisma/client';

function toMessageDto(message: Message, opts: { revealDeletedBody?: boolean } = {}): MessageDto {
  const isDeleted = message.deletedAt != null;
  return {
    id: message.id,
    conversationId: message.conversationId,
    senderId: message.senderId,
    body: isDeleted && !opts.revealDeletedBody ? null : message.body,
    createdAt: message.createdAt.toISOString(),
    readAt: message.readAt?.toISOString() ?? null,
    deletedAt: message.deletedAt?.toISOString() ?? null,
    card: isDeleted || message.card == null ? null : (message.card as unknown as MessageCardDto),
  };
}

/** Thread types an admin opens with an advertiser, as opposed to a buyer's `inquiry`. */
const STAFF_THREAD_TYPES: ('moderation' | 'announcement')[] = ['moderation', 'announcement'];

/** How a staff-sent thread is labelled in the owner's inbox — always "Bhavano Admin", never the
 * acting admin's personal name and never a phone number. `moderation` (takedown/fix) and
 * `announcement` (tip/offer) share the label but stay separate thread types, so the inbox can
 * still tell them apart and a sales message never lands inside a takedown conversation. */
export const STAFF_SENDER_LABEL = 'Bhavano Admin';
function staffLabel(type: string): string | null {
  return type === 'moderation' || type === 'announcement' ? STAFF_SENDER_LABEL : null;
}

@Injectable()
export class MessagingService {
  private readonly logger = new Logger(MessagingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ownerAlerts: OwnerAlertsService,
    private readonly listingsService: ListingsService,
  ) {}

  /** Starting a conversation and sending its first message are one atomic step — there is no
   * "empty conversation" state a buyer can leave behind just by tapping Contact owner. Buyer-only
   * by construction (the ownerId === senderId guard below): a seller only ever replies on an
   * already-existing conversation via sendMessage. */
  async sendFirstMessage(
    listingId: string,
    senderId: string,
    body: string,
  ): Promise<{
    conversationId: string;
    message: MessageDto;
    recipientId: string;
    senderName: string;
    listingTitle: string;
    listingId: string;
  }> {
    const result = await this.prisma.$transaction(async (tx) => {
      const listing = await tx.listing.findUnique({
        where: { id: listingId },
        include: { owner: { select: { phone: true } } },
      });
      if (!listing) throw new NotFoundException('Listing not found');
      if (listing.ownerId === senderId) {
        throw new BadRequestException("You can't message yourself about your own listing");
      }
      if (isBulkImportOwner(listing.owner)) {
        throw new ConflictException({ message: OWNER_UNVERIFIED_MESSAGE, code: 'OWNER_UNVERIFIED' });
      }
      const blockedCount = await tx.blockedUser.count({
        where: {
          OR: [
            { blockerId: senderId, blockedId: listing.ownerId },
            { blockerId: listing.ownerId, blockedId: senderId },
          ],
        },
      });
      if (blockedCount > 0) throw new ForbiddenException("You can't message this user");

      const conversation = await tx.conversation.upsert({
        where: { listingId_inquirerId_type: { listingId, inquirerId: senderId, type: 'inquiry' } },
        update: {},
        create: { listingId, inquirerId: senderId, posterId: listing.ownerId, type: 'inquiry' },
      });
      // Before creating the message — "was this conversation already unread" is otherwise
      // unanswerable once the row we're about to create is itself sitting in the table.
      const wasUnread = await tx.message.count({
        where: { conversationId: conversation.id, senderId: { not: senderId }, readAt: null, deletedAt: null },
      });
      const [message, sender] = await Promise.all([
        tx.message.create({ data: { conversationId: conversation.id, senderId, body } }),
        tx.user.findUnique({ where: { id: senderId }, select: { name: true } }),
      ]);
      return {
        conversationId: conversation.id,
        message: toMessageDto(message),
        recipientId: listing.ownerId,
        senderName: sender?.name ?? 'Buyer',
        listingTitle: listing.title,
        wasUnread,
      };
    });

    // Always the listing owner receiving a genuine inquiry — sendFirstMessage is buyer-only by
    // construction (the ownerId === senderId guard above), so both gates the messaging hook
    // checks elsewhere are already satisfied here without re-deriving them.
    this.notifyInstantAlertsIfEligible({
      listingId,
      recipientId: result.recipientId,
      senderName: result.senderName,
      conversationId: result.conversationId,
      wasUnread: result.wasUnread,
    });

    // Record identified interest for the owner's My listings panel — notify:false so Instant
    // Alerts / push from the message path aren't doubled by the interest notify.
    void this.listingsService.recordInterest(listingId, senderId, 'message').catch(() => undefined);

    return {
      conversationId: result.conversationId,
      message: result.message,
      recipientId: result.recipientId,
      senderName: result.senderName,
      listingTitle: result.listingTitle,
      listingId,
    };
  }

  /** The admin's moderation thread for a listing if one exists, without creating it. The admin listing page only needs to *read*
   * the thread; creating it on every view left an empty thread for every listing an admin had opened. */
  findModerationThread(listingId: string, adminId: string): Promise<Conversation | null> {
    return this.prisma.conversation.findUnique({
      where: { listingId_inquirerId_type: { listingId, inquirerId: adminId, type: 'moderation' } },
    });
  }

  /** Admin↔owner thread about a flagged listing — kept as its own `type` so it can never
   * collide with (or be mistaken for) a genuine buyer inquiry on the same listing. */
  async getOrCreateModerationThread(listingId: string, adminId: string): Promise<Conversation> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new NotFoundException('Listing not found');

    return this.prisma.conversation.upsert({
      where: { listingId_inquirerId_type: { listingId, inquirerId: adminId, type: 'moderation' } },
      update: {},
      create: { listingId, inquirerId: adminId, posterId: listing.ownerId, type: 'moderation' },
    });
  }

  /** Staff-to-owner tip/offer about one listing (the Boost message) — a separate thread `type` from
   * moderation, one per listing per sending admin. Creates the thread and the message together and
   * returns what the caller needs for the realtime unread update and the push, exactly as
   * `sendMessage` does: this service cannot broadcast (the gateway depends on it), so the caller
   * does. The owner can reply; a reply lands in the sending admin's own inbox, same as moderation. */
  async sendAnnouncement(
    listingId: string,
    adminId: string,
    body: string,
    card?: MessageCardDto,
  ): Promise<{
    conversationId: string;
    message: MessageDto;
    recipientId: string;
    listingTitle: string;
  }> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { ownerId: true, title: true },
    });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.ownerId === adminId) {
      throw new BadRequestException("You can't send an announcement about your own listing");
    }
    const conversation = await this.prisma.conversation.upsert({
      where: { listingId_inquirerId_type: { listingId, inquirerId: adminId, type: 'announcement' } },
      update: {},
      create: { listingId, inquirerId: adminId, posterId: listing.ownerId, type: 'announcement' },
    });
    const message = await this.prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: adminId,
        body,
        ...(card ? { card: card as unknown as Prisma.InputJsonValue } : {}),
      },
    });
    return {
      conversationId: conversation.id,
      message: toMessageDto(message),
      recipientId: listing.ownerId,
      listingTitle: listing.title,
    };
  }

  /** Unified owner/buyer inbox — buyer inquiries **and** staff threads (moderation, announcement) that
   * already have at least one non-deleted message. Empty moderation rows (created when an admin
   * merely opens a listing via `getOrCreateModerationThread`) stay out because of the
   * `messages: { some: { deletedAt: null } }` filter.
   *
   * The admin who sent a staff thread sees it only once the advertiser has replied. The automatic Boost,
   * expiry and feedback messages are all sent under one admin account, which would otherwise find
   * hundreds of its own outgoing messages in its inbox and miss the replies among them. The admin
   * Messages screen (`listConversationsAsAdmin`) still lists every thread. */
  async listConversations(userId: string): Promise<ConversationSummaryDto[]> {
    const conversations = await this.prisma.conversation.findMany({
      // `some: { deletedAt: null }`, not just `some: {}` — a conversation whose only messages
      // have all been deleted has no active content left either, so it drops out of the inbox
      // the same as one that never had a message at all. The Conversation/Message rows
      // themselves are untouched (soft-delete, kept for admin moderation) — this only changes
      // what's listed here. sendFirstMessage's upsert still finds and reuses the same row if
      // either side messages again, so nothing is lost or duplicated.
      where: {
        OR: [
          { posterId: userId },
          { inquirerId: userId, type: 'inquiry' },
          {
            inquirerId: userId,
            type: { in: STAFF_THREAD_TYPES },
            messages: { some: { senderId: { not: userId }, deletedAt: null } },
          },
        ],
        messages: { some: { deletedAt: null } },
      },
      include: {
        listing: { select: { title: true, city: { select: { name: true } }, area: { select: { name: true } } } },
        poster: { select: { id: true, name: true, phone: true } },
        inquirer: { select: { id: true, name: true, phone: true, premiumUntil: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });
    // Newest activity first, so a reply on an old thread comes back to the top. There's no
    // last-message column to order by in the query, and the inbox isn't paginated.
    const latestAt = (c: (typeof conversations)[number]) =>
      (c.messages[0]?.createdAt ?? c.createdAt).getTime();
    conversations.sort((a, b) => latestAt(b) - latestAt(a));

    return Promise.all(
      conversations.map(async (c) => {
        const viewerIsPoster = c.posterId === userId;
        const otherParty = viewerIsPoster ? c.inquirer : c.poster;
        const unreadCount = await this.prisma.message.count({
          where: { conversationId: c.id, senderId: { not: userId }, readAt: null, deletedAt: null },
        });
        // Only sellers see this, and only on buyer inquiries — never on a moderation thread
        // (the "other party" there is staff, not a premium seeker).
        const otherPartyIsVerifiedBuyer =
          c.type === 'inquiry' &&
          viewerIsPoster &&
          (c.inquirer.premiumUntil?.getTime() ?? 0) > Date.now();
        return {
          id: c.id,
          listingId: c.listingId,
          listingTitle: c.listing.title,
          listingArea: c.listing.area.name,
          listingCityName: c.listing.city.name,
          type: c.type,
          otherPartyId: otherParty.id,
          // Never the raw phone number — a caller with no display name previously fell through
          // to `otherParty.phone`, handing out contact info the paid reveal flow exists to gate
          // (see contact-reveal.service.ts). To the advertiser a staff thread always reads as
          // "Bhavano Admin", so an admin's personal name never looks like a buyer in the unified
          // inbox; the admin who sent it sees the advertiser.
          otherPartyName:
            (viewerIsPoster ? staffLabel(c.type) : null) ?? otherParty.name ?? (viewerIsPoster ? 'Buyer' : 'Seller'),
          otherPartyIsVerifiedBuyer,
          lastMessage: c.messages[0] ? toMessageDto(c.messages[0]) : null,
          unreadCount,
        };
      }),
    );
  }

  /** The thread's own context — who it is with and which listing it is about. Participant-gated
   * like every other read here: a conversation id is a cuid, but guessing one should not reveal
   * a listing anyone was asking about. */
  async getConversation(
    conversationId: string,
    userId: string,
  ): Promise<ConversationDetailDto> {
    await this.assertParticipant(conversationId, userId);
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        listing: {
          select: {
            id: true,
            title: true,
            slug: true,
            category: true,
            transactionType: true,
            city: { select: { name: true } },
            area: { select: { name: true } },
          },
        },
        poster: { select: { id: true, name: true, phone: true } },
        inquirer: { select: { id: true, name: true, phone: true } },
      },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');

    const viewerIsPoster = conversation.posterId === userId;
    const otherParty = viewerIsPoster
      ? conversation.inquirer
      : conversation.poster;
    return {
      id: conversation.id,
      type: conversation.type,
      // Same naming as listConversations — never the raw phone number; the advertiser sees staff,
      // not the acting admin's personal display name, and the admin sees the advertiser.
      otherPartyName:
        (viewerIsPoster ? staffLabel(conversation.type) : null) ?? otherParty.name ?? (viewerIsPoster ? 'Buyer' : 'Seller'),
      listing: {
        id: conversation.listing.id,
        title: conversation.listing.title,
        slug: conversation.listing.slug,
        category: conversation.listing.category,
        transactionType: conversation.listing.transactionType,
        cityName: conversation.listing.city.name,
        area: conversation.listing.area.name,
      },
      blocked: await this.isBlockedEitherWay(userId, otherParty.id),
    };
  }

  /** True if either side has blocked the other. Checked with a single OR query rather than two
   * separate lookups since the caller only ever needs "can these two message each other", not
   * which direction — see BlockedUser's own doc comment and ConversationDetailDto.blocked. */
  private async isBlockedEitherWay(userA: string, userB: string): Promise<boolean> {
    const count = await this.prisma.blockedUser.count({
      where: {
        OR: [
          { blockerId: userA, blockedId: userB },
          { blockerId: userB, blockedId: userA },
        ],
      },
    });
    return count > 0;
  }

  /** Blocks whoever the caller isn't, in this conversation — the client never has to know or
   * pass the other party's raw id (same minimal-exposure pattern as getConversation's
   * otherPartyName). Upsert, not create: blocking someone already blocked is a no-op, not a
   * unique-constraint error. */
  async blockOtherParticipant(conversationId: string, userId: string): Promise<void> {
    const conversation = await this.assertParticipant(conversationId, userId);
    const otherId = conversation.posterId === userId ? conversation.inquirerId : conversation.posterId;
    await this.prisma.blockedUser.upsert({
      where: { blockerId_blockedId: { blockerId: userId, blockedId: otherId } },
      update: {},
      create: { blockerId: userId, blockedId: otherId },
    });
  }

  /** Reverses blockOtherParticipant — only ever removes a block the caller themselves placed, so
   * unblocking from one conversation can't lift a block the *other* party placed from theirs. */
  async unblockOtherParticipant(conversationId: string, userId: string): Promise<void> {
    const conversation = await this.assertParticipant(conversationId, userId);
    const otherId = conversation.posterId === userId ? conversation.inquirerId : conversation.posterId;
    await this.prisma.blockedUser.deleteMany({ where: { blockerId: userId, blockedId: otherId } });
  }

  /** Total unread messages across every conversation this user is in (inquiry **and**
   * moderation), in either role — matches the unified Messages inbox. Empty moderation
   * threads contribute nothing (no messages). Excludes deleted messages so a soft-deleted
   * unread cannot leave a phantom badge. */
  async getUnreadTotal(userId: string): Promise<number> {
    return this.prisma.message.count({
      where: {
        senderId: { not: userId },
        readAt: null,
        deletedAt: null,
        conversation: { OR: [{ posterId: userId }, { inquirerId: userId }] },
      },
    });
  }

  async getMessages(conversationId: string, userId: string): Promise<MessageDto[]> {
    await this.assertParticipant(conversationId, userId);
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
    return messages.map((m) => toMessageDto(m));
  }

  /** One listing's admin "Messages" table — buyer-inquiry conversations only (`type: 'inquiry'`),
   * the admin↔owner moderation thread on the same listingId never appears here. */
  async listConversationsForListingAsAdmin(
    listingId: string,
    offset: number,
    limit: number,
  ): Promise<AdminConversationsPage> {
    const where: Prisma.ConversationWhereInput = { listingId, type: 'inquiry' };
    const [rows, total] = await Promise.all([
      this.prisma.conversation.findMany({
        where,
        include: {
          inquirer: {
            select: { id: true, name: true, phone: true, email: true },
          },
          messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limit,
      }),
      this.prisma.conversation.count({ where }),
    ]);

    return {
      items: rows.map((c) => {
        const last = c.messages[0];
        return {
          id: c.id,
          inquirer: c.inquirer,
          lastMessage: last ? toMessageDto(last) : null,
          unreadByOwner:
            last != null &&
            last.senderId === c.inquirerId &&
            last.readAt === null,
          createdAt: c.createdAt.toISOString(),
        };
      }),
      total,
    };
  }

  /** Every conversation on the platform for the admin Messages screen: who messaged whom, about which
   * listing, with filters. Newest-started first. Buyer enquiries by default; `type: 'any'` adds the staff
   * moderation and announcement threads. Read-only, and never marks anything read. */
  async listConversationsAsAdmin(query: {
    type?: 'inquiry' | 'moderation' | 'announcement' | 'any';
    from?: string;
    to?: string;
    userId?: string;
    listingId?: string;
    q?: string;
    offset?: number;
    limit: number;
  }): Promise<AdminConversationRowsPage> {
    const text = query.q?.trim();
    const personMatch = (text: string): Prisma.UserWhereInput => ({
      OR: [
        { name: { contains: text, mode: 'insensitive' } },
        { phone: { contains: text } },
        { email: { contains: text, mode: 'insensitive' } },
      ],
    });
    const type = query.type ?? 'inquiry';
    const where: Prisma.ConversationWhereInput = {
      ...(type === 'any' ? {} : { type }),
      // A staff moderation thread with no message is not a conversation: opening any listing in admin gets-or-creates its thread
      // (getOrCreateModerationThread) so the Messages box can send, and nothing is sent. Showing them listed an empty
      // "message to the advertiser" for every listing an admin had looked at. Buyer enquiries are only created with a first message.
      NOT: { type: 'moderation', messages: { none: {} } },
      ...(query.listingId ? { listingId: query.listingId } : {}),
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
      ...(query.userId ? { OR: [{ inquirerId: query.userId }, { posterId: query.userId }] } : {}),
      ...(text
        ? {
            AND: [
              {
                OR: [
                  { inquirer: personMatch(text) },
                  { poster: personMatch(text) },
                  { listing: { title: { contains: text, mode: 'insensitive' } } },
                ],
              },
            ],
          }
        : {}),
    };
    const userSelect = { id: true, name: true, phone: true, email: true } as const;
    const [rows, total] = await Promise.all([
      this.prisma.conversation.findMany({
        where,
        include: {
          inquirer: { select: userSelect },
          poster: { select: userSelect },
          listing: {
            select: { id: true, title: true, category: true, transactionType: true, city: { select: { name: true } }, area: { select: { name: true } } },
          },
          messages: { orderBy: { createdAt: 'desc' }, take: 1 },
          _count: { select: { messages: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: query.offset ?? 0,
        take: query.limit,
      }),
      this.prisma.conversation.count({ where }),
    ]);
    // Who wrote first in each conversation. A conversation's inquirer is whoever opened it, which is not always who
    // sent the first message (an owner can write into a chat the buyer only opened), so From/To follow this instead.
    const firstMessages = rows.length
      ? await this.prisma.message.findMany({
          where: { conversationId: { in: rows.map((r) => r.id) } },
          orderBy: [{ conversationId: 'asc' }, { createdAt: 'asc' }],
          distinct: ['conversationId'],
          select: { conversationId: true, senderId: true },
        })
      : [];
    const firstSender = new Map(firstMessages.map((m) => [m.conversationId, m.senderId]));
    const items: AdminConversationRowDto[] = rows.map((c) => {
      const last = c.messages[0];
      return {
        id: c.id,
        type: c.type,
        createdAt: c.createdAt.toISOString(),
        lastMessageAt: (last?.createdAt ?? c.createdAt).toISOString(),
        messageCount: c._count.messages,
        listing: {
          id: c.listing.id,
          title: c.listing.title,
          category: c.listing.category,
          transactionType: c.listing.transactionType,
          cityName: c.listing.city.name,
          area: c.listing.area.name,
        },
        inquirer: c.inquirer,
        poster: c.poster,
        firstSenderId: firstSender.get(c.id) ?? null,
        lastMessage: last ? toMessageDto(last, { revealDeletedBody: true }) : null,
        lastMessageUnread: last != null && last.readAt === null,
      };
    });
    return { items, total };
  }

  /** Admin-only read of any one conversation's thread (inquiry, moderation or announcement), for the Messages
   * screen. Like `getMessagesAsAdmin` it never calls `markRead`, so looking never counts as the owner replying. */
  async getConversationMessagesAsAdmin(conversationId: string): Promise<MessageDto[]> {
    const conversation = await this.prisma.conversation.findUnique({ where: { id: conversationId }, select: { id: true } });
    if (!conversation) throw new NotFoundException('Conversation not found');
    const messages = await this.prisma.message.findMany({ where: { conversationId }, orderBy: { createdAt: 'asc' } });
    return messages.map((m) => toMessageDto(m, { revealDeletedBody: true }));
  }

  /** Admin-only read of one buyer-inquiry thread — `getMessages` above can't be reused here since
   * an admin is never a real `posterId`/`inquirerId` participant in a buyer↔seller conversation.
   * Still scoped, not a blind bypass: 404s unless the conversation actually belongs to the given
   * listing and is a genuine inquiry (not the moderation thread), so a mismatched conversationId
   * can't leak a different listing's thread onto this page. Deliberately never calls `markRead` —
   * an admin looking at a thread must never register as the owner having actually responded. */
  async getMessagesAsAdmin(
    listingId: string,
    conversationId: string,
  ): Promise<MessageDto[]> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (
      !conversation ||
      conversation.listingId !== listingId ||
      conversation.type !== 'inquiry'
    ) {
      throw new NotFoundException('Conversation not found');
    }
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
    return messages.map((m) => toMessageDto(m, { revealDeletedBody: true }));
  }

  /** Only the sender can delete their own message. Soft-delete, not removal — `deletedAt` masks
   * the body in toMessageDto's default mapping (see its own doc), but the row (and the admin
   * read path above) keeps the original text for moderation. */
  async deleteMessage(
    messageId: string,
    userId: string,
  ): Promise<{ message: MessageDto; conversationId: string }> {
    const message = await this.prisma.message.findUnique({ where: { id: messageId } });
    if (!message || message.deletedAt) throw new NotFoundException('Message not found');
    if (message.senderId !== userId) {
      throw new ForbiddenException('You can only delete your own messages');
    }
    const updated = await this.prisma.message.update({
      where: { id: messageId },
      data: { deletedAt: new Date() },
    });
    return { message: toMessageDto(updated), conversationId: updated.conversationId };
  }

  /** Also returns the other participant's id, the sender's display name, and the listing title —
   * the caller pushes a realtime unread update and a mobile notification (titled with the
   * ad, body prefixed with the sender's name) to the recipient. */
  async sendMessage(
    conversationId: string,
    senderId: string,
    body: string,
  ): Promise<{
    message: MessageDto;
    recipientId: string;
    senderName: string;
    listingTitle: string;
    listingId: string;
  }> {
    const conversation = await this.assertParticipant(conversationId, senderId);
    // Before creating the message — same reasoning as sendFirstMessage's identical check.
    const recipientId =
      conversation.posterId === senderId ? conversation.inquirerId : conversation.posterId;
    if (await this.isBlockedEitherWay(senderId, recipientId)) {
      throw new ForbiddenException("You can't message this user");
    }
    const wasUnread = await this.prisma.message.count({
      where: { conversationId, senderId: { not: senderId }, readAt: null, deletedAt: null },
    });
    const [message, sender, listing] = await Promise.all([
      this.prisma.message.create({ data: { conversationId, senderId, body } }),
      this.prisma.user.findUnique({ where: { id: senderId }, select: { name: true, phone: true } }),
      this.prisma.listing.findUnique({
        where: { id: conversation.listingId },
        select: { title: true },
      }),
    ]);
    // Never the raw phone number — this titles a push notification, which can sit on a locked
    // screen for anyone nearby to read. Same fix/reasoning as listConversations/getConversation.
    // Staff threads (moderation and announcement) always title as staff, not the acting admin's
    // personal name.
    const senderIsPoster = conversation.posterId === senderId;
    const senderName =
      conversation.posterId !== senderId && staffLabel(conversation.type)
        ? STAFF_SENDER_LABEL
        : (sender?.name ?? (senderIsPoster ? 'Seller' : 'Buyer'));

    // Instant Alerts is bought by and for the advertiser (the poster) — never fires for the
    // inquirer's own messages, and never for the admin↔owner moderation thread.
    if (conversation.type === 'inquiry' && recipientId === conversation.posterId) {
      this.notifyInstantAlertsIfEligible({
        listingId: conversation.listingId,
        recipientId,
        senderName,
        conversationId,
        wasUnread,
      });
    } else if (conversation.type === 'inquiry' && wasUnread === 0) {
      // The owner replied: the app notification is sent by the controller, and an app user gets the email with it. First unread message only, as above.
      void this.ownerAlerts.emailReplyToSeeker(recipientId, {
        listingId: conversation.listingId,
        listingTitle: listing?.title ?? '',
        name: senderName,
        conversationId,
      });
    }

    return {
      message: toMessageDto(message),
      recipientId,
      senderName,
      listingTitle: listing?.title ?? '',
      listingId: conversation.listingId,
    };
  }

  /** Picture for a new-message push — the listing's first photo. Best-effort by the caller. */
  getListingPushImageUrl(listingId: string): Promise<string | undefined> {
    return this.listingsService.getPushImageUrl(listingId);
  }

  async markRead(conversationId: string, userId: string): Promise<void> {
    await this.assertParticipant(conversationId, userId);
    await this.prisma.message.updateMany({
      where: { conversationId, senderId: { not: userId }, readAt: null },
      data: { readAt: new Date() },
    });
  }

  /** The zero→nonzero edge trigger: only fires on the message that puts the recipient back into
   * an unread state, not the second or fifth one piling on top of an already-unread thread — see
   * docs/plans/instant-alerts-paid-message-notifications.md. Fire-and-forget, never awaited by
   * the caller — a slow/failed send must never add latency to (or block) sending the message
   * itself. */
  private notifyInstantAlertsIfEligible(params: {
    listingId: string;
    recipientId: string;
    senderName: string;
    conversationId: string;
    wasUnread: number;
  }): void {
    if (params.wasUnread !== 0) return;
    void this.deliverInstantAlertMessageNotification(params).catch((err: unknown) =>
      this.logger.error(`Failed to send Instant Alerts message notification for listing ${params.listingId}`, err),
    );
  }

  private async deliverInstantAlertMessageNotification(params: {
    listingId: string;
    recipientId: string;
    senderName: string;
    conversationId: string;
  }): Promise<void> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: params.listingId },
      select: { title: true, instantAlertsUntil: true },
    });
    if (!listing) return;
    // Everyone is told on a free channel (app, then email); WhatsApp and SMS are used only while the ad is Featured.
    const featured = (listing.instantAlertsUntil?.getTime() ?? 0) > Date.now();

    const sent = await this.ownerAlerts.alert(params.recipientId, {
      kind: 'message',
      listingId: params.listingId,
      listingTitle: listing.title,
      name: params.senderName,
      conversationId: params.conversationId,
      featured,
    });
    // The push itself is logged by the controller; these rows are for the other channels the alert actually reached.
    for (const { channel, messageId } of sent) {
      if (channel === 'push') continue;
      await this.prisma.listingNotificationLog.create({
        data: { listingId: params.listingId, kind: 'new_message', channel, providerMessageId: messageId },
      });
    }
  }

  private async assertParticipant(conversationId: string, userId: string): Promise<Conversation> {
    const conversation = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.posterId !== userId && conversation.inquirerId !== userId) {
      throw new ForbiddenException('Not a participant in this conversation');
    }
    return conversation;
  }
}
