import { NotFoundException } from '@nestjs/common';
import { MessagingService } from './messaging.service';
import { PrismaService } from '../prisma/prisma.service';
import { OwnerAlertsService } from '../owner-alerts/owner-alerts.service';

const notNotified = { alert: jest.fn().mockResolvedValue([]), emailReplyToSeeker: jest.fn().mockResolvedValue(undefined) } as unknown as OwnerAlertsService;

const HOUR_MS = 60 * 60 * 1000;
const future = (hours = 1) => new Date(Date.now() + hours * HOUR_MS);
const past = (hours = 1) => new Date(Date.now() - hours * HOUR_MS);

function makeService(conversations: unknown[]) {
  const prisma = {
    conversation: { findMany: jest.fn().mockResolvedValue(conversations) },
    message: { count: jest.fn().mockResolvedValue(0) },
  } as unknown as PrismaService;
  return { service: new MessagingService(prisma, notNotified, { recordInterest: jest.fn().mockResolvedValue({ interested: true, notified: false }) } as never), prisma };
}

function conversation(posterId: string, inquirerId: string, premiumUntil: Date | null, type: 'inquiry' | 'moderation' | 'announcement' = 'inquiry') {
  return {
    id: 'c1',
    listingId: 'l1',
    listing: { title: 'A listing', city: { name: 'Bengaluru' }, area: { name: 'Koramangala' } },
    posterId,
    inquirerId,
    poster: { id: posterId, name: 'Poster', phone: null },
    inquirer: { id: inquirerId, name: 'Inquirer', phone: null, premiumUntil },
    type,
    createdAt: past(48),
    messages: [] as { createdAt: Date }[],
  };
}

describe('MessagingService.listConversations — Verified Buyer badge (premiumUntil)', () => {
  it('shows the badge to the poster when the inquirer has an active premiumUntil', async () => {
    const { service } = makeService([conversation('poster1', 'buyer1', future())]);
    const [result] = await service.listConversations('poster1');
    expect(result.otherPartyIsVerifiedBuyer).toBe(true);
  });

  it('hides the badge from the poster once the inquirer premiumUntil has lapsed', async () => {
    const { service } = makeService([conversation('poster1', 'buyer1', past())]);
    const [result] = await service.listConversations('poster1');
    expect(result.otherPartyIsVerifiedBuyer).toBe(false);
  });

  it('hides the badge from the poster when the inquirer never subscribed', async () => {
    const { service } = makeService([conversation('poster1', 'buyer1', null)]);
    const [result] = await service.listConversations('poster1');
    expect(result.otherPartyIsVerifiedBuyer).toBe(false);
  });

  it('never shows the badge from the inquirer\'s own side, even if the inquirer is premium', async () => {
    const { service } = makeService([conversation('poster1', 'buyer1', future())]);
    const [result] = await service.listConversations('buyer1');
    expect(result.otherPartyIsVerifiedBuyer).toBe(false);
  });
});

describe('MessagingService.listConversations — unified inquiry + moderation inbox', () => {
  it('lists owned and enquiry threads with a message, and a sent staff thread only once someone else has replied', async () => {
    const { service, prisma } = makeService([]);
    await service.listConversations('user1');
    expect(prisma.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { posterId: 'user1' },
            { inquirerId: 'user1', type: 'inquiry' },
            {
              inquirerId: 'user1',
              type: { in: ['moderation', 'announcement'] },
              messages: { some: { senderId: { not: 'user1' }, deletedAt: null } },
            },
          ],
          messages: { some: { deletedAt: null } },
        },
      }),
    );
  });

  it.each(['moderation', 'announcement'] as const)(
    'names the advertiser, not "Bhavano Admin", to the admin who sent the %s thread',
    async (type) => {
      const { service } = makeService([conversation('owner1', 'admin1', null, type)]);
      const [result] = await service.listConversations('admin1');
      expect(result.otherPartyName).toBe('Poster');
    },
  );

  it('labels moderation threads as Bhavano Admin and never shows Verified Buyer on them', async () => {
    const { service } = makeService([conversation('owner1', 'admin1', future(), 'moderation')]);
    const [result] = await service.listConversations('owner1');
    expect(result.type).toBe('moderation');
    expect(result.otherPartyName).toBe('Bhavano Admin');
    expect(result.otherPartyIsVerifiedBuyer).toBe(false);
  });

  it('puts the thread with the newest message first, whenever the thread itself started', async () => {
    const message = (id: string, createdAt: Date) => ({
      id,
      conversationId: id,
      senderId: 'owner1',
      body: 'hi',
      card: null,
      readAt: null,
      deletedAt: null,
      createdAt,
    });
    const newerThread = { ...conversation('owner1', 'admin1', null, 'announcement'), id: 'boost', createdAt: past(2) };
    newerThread.messages = [message('boost', past(2))];
    const olderThread = { ...conversation('owner1', 'admin1', null, 'moderation'), id: 'review', createdAt: past(24) };
    olderThread.messages = [message('review', past(1))];
    const { service } = makeService([newerThread, olderThread]);

    const result = await service.listConversations('admin1');

    expect(result.map((c) => c.id)).toEqual(['review', 'boost']);
  });
});

describe('MessagingService.sendFirstMessage — unclaimed Bulk Import listings', () => {
  it('refuses a first message, since nobody would receive it', async () => {
    const tx = {
      listing: {
        findUnique: jest.fn().mockResolvedValue({ id: 'l1', ownerId: 'bulk', title: 'PG', owner: { phone: '9000000002' } }),
      },
      conversation: { upsert: jest.fn() },
      message: { count: jest.fn(), create: jest.fn() },
    };
    const prisma = { $transaction: (run: (t: typeof tx) => unknown) => run(tx) } as unknown as PrismaService;
    const service = new MessagingService(prisma, notNotified, { recordInterest: jest.fn() } as never);

    await expect(service.sendFirstMessage('l1', 'buyer1', 'Is it available?')).rejects.toMatchObject({
      status: 409,
      response: { code: 'OWNER_UNVERIFIED' },
    });
    expect(tx.conversation.upsert).not.toHaveBeenCalled();
  });
});

describe('MessagingService — announcement threads (the Boost message)', () => {
  it("labels them \"Bhavano Admin\" — never the sending admin's own name", async () => {
    // The admin user has a real display name; it must not reach the owner's inbox.
    const row = conversation('owner1', 'admin1', future(), 'announcement');
    row.inquirer.name = 'Priya Sharma';
    const { service } = makeService([row]);
    const [result] = await service.listConversations('owner1');
    expect(result.type).toBe('announcement');
    expect(result.otherPartyName).toBe('Bhavano Admin');
    expect(JSON.stringify(result)).not.toContain('Priya');
    expect(result.otherPartyIsVerifiedBuyer).toBe(false);
  });

  function makeAnnouncementService(listing: unknown) {
    const prisma = {
      listing: { findUnique: jest.fn().mockResolvedValue(listing) },
      conversation: { upsert: jest.fn().mockResolvedValue({ id: 'conv1' }) },
      message: {
        create: jest.fn().mockResolvedValue({
          id: 'm1',
          conversationId: 'conv1',
          senderId: 'admin1',
          body: 'hello',
          createdAt: new Date('2026-09-28T10:00:00Z'),
          readAt: null,
          deletedAt: null,
        }),
      },
    } as unknown as PrismaService;
    return {
      service: new MessagingService(prisma, notNotified, {} as never),
      prisma,
    };
  }

  it('creates one announcement thread per listing and admin, then the message in it', async () => {
    const { service, prisma } = makeAnnouncementService({ ownerId: 'owner1', title: 'A listing' });

    const result = await service.sendAnnouncement('l1', 'admin1', 'hello');

    expect(prisma.conversation.upsert).toHaveBeenCalledWith({
      where: { listingId_inquirerId_type: { listingId: 'l1', inquirerId: 'admin1', type: 'announcement' } },
      update: {},
      create: { listingId: 'l1', inquirerId: 'admin1', posterId: 'owner1', type: 'announcement' },
    });
    expect(prisma.message.create).toHaveBeenCalledWith({
      data: { conversationId: 'conv1', senderId: 'admin1', body: 'hello' },
    });
    expect(result).toMatchObject({ conversationId: 'conv1', recipientId: 'owner1', listingTitle: 'A listing' });
  });

  it('refuses a missing listing, and an admin messaging about their own listing', async () => {
    await expect(makeAnnouncementService(null).service.sendAnnouncement('l1', 'admin1', 'x')).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      makeAnnouncementService({ ownerId: 'admin1', title: 'Mine' }).service.sendAnnouncement('l1', 'admin1', 'x'),
    ).rejects.toThrow("can't send an announcement about your own listing");
  });
});

describe('MessagingService.getUnreadTotal', () => {
  it('counts unread across inquiry and moderation threads the user participates in', async () => {
    const count = jest.fn().mockResolvedValue(4);
    const prisma = { message: { count } } as unknown as PrismaService;
    const service = new MessagingService(prisma, notNotified, { recordInterest: jest.fn().mockResolvedValue({ interested: true, notified: false }) } as never);

    await expect(service.getUnreadTotal('u1')).resolves.toBe(4);
    expect(count).toHaveBeenCalledWith({
      where: {
        senderId: { not: 'u1' },
        readAt: null,
        deletedAt: null,
        conversation: { OR: [{ posterId: 'u1' }, { inquirerId: 'u1' }] },
      },
    });
  });
});

describe('MessagingService.getMessagesAsAdmin', () => {
  function makeAdminReadService(conversationRow: unknown) {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      conversation: { findUnique: jest.fn().mockResolvedValue(conversationRow) },
      message: { findMany },
    } as unknown as PrismaService;
    return { service: new MessagingService(prisma, notNotified, { recordInterest: jest.fn().mockResolvedValue({ interested: true, notified: false }) } as never), findMany };
  }

  it('returns the thread for a genuine buyer-inquiry conversation on the given listing', async () => {
    const { service, findMany } = makeAdminReadService({
      id: 'c1',
      listingId: 'l1',
      type: 'inquiry',
      posterId: 'owner1',
      inquirerId: 'buyer1',
    });
    await service.getMessagesAsAdmin('l1', 'c1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { conversationId: 'c1' } }),
    );
  });

  it('404s when the conversation belongs to a different listing', async () => {
    const { service } = makeAdminReadService({ id: 'c1', listingId: 'other-listing', type: 'inquiry' });
    await expect(service.getMessagesAsAdmin('l1', 'c1')).rejects.toThrow(NotFoundException);
  });

  it('404s on the admin↔owner moderation thread — never readable through this listing-scoped path', async () => {
    const { service } = makeAdminReadService({ id: 'c1', listingId: 'l1', type: 'moderation' });
    await expect(service.getMessagesAsAdmin('l1', 'c1')).rejects.toThrow(NotFoundException);
  });

  it('404s when the conversation does not exist at all', async () => {
    const { service } = makeAdminReadService(null);
    await expect(service.getMessagesAsAdmin('l1', 'missing')).rejects.toThrow(NotFoundException);
  });
});

describe('MessagingService.listConversationsForListingAsAdmin', () => {
  it('queries only this listing\'s type: inquiry conversations, never the moderation thread', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = {
      conversation: { findMany, count },
    } as unknown as PrismaService;
    const service = new MessagingService(prisma, notNotified, { recordInterest: jest.fn().mockResolvedValue({ interested: true, notified: false }) } as never);

    await service.listConversationsForListingAsAdmin('l1', 0, 25);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { listingId: 'l1', type: 'inquiry' } }),
    );
    expect(count).toHaveBeenCalledWith({ where: { listingId: 'l1', type: 'inquiry' } });
  });

  it('flags unreadByOwner only when the buyer sent the last message and the owner has not read it', async () => {
    const row = {
      id: 'c1',
      inquirer: { id: 'buyer1', name: 'Priya', phone: null, email: null },
      inquirerId: 'buyer1',
      createdAt: new Date(),
      messages: [{ id: 'm1', conversationId: 'c1', senderId: 'buyer1', body: 'hi', createdAt: new Date(), readAt: null }],
    };
    const prisma = {
      conversation: {
        findMany: jest.fn().mockResolvedValue([row]),
        count: jest.fn().mockResolvedValue(1),
      },
    } as unknown as PrismaService;
    const service = new MessagingService(prisma, notNotified, { recordInterest: jest.fn().mockResolvedValue({ interested: true, notified: false }) } as never);

    const result = await service.listConversationsForListingAsAdmin('l1', 0, 25);
    expect(result.items[0].unreadByOwner).toBe(true);
  });

  it('does not flag unreadByOwner when the owner sent the last message', async () => {
    const row = {
      id: 'c1',
      inquirer: { id: 'buyer1', name: 'Priya', phone: null, email: null },
      inquirerId: 'buyer1',
      createdAt: new Date(),
      messages: [{ id: 'm1', conversationId: 'c1', senderId: 'owner1', body: 'thanks', createdAt: new Date(), readAt: null }],
    };
    const prisma = {
      conversation: {
        findMany: jest.fn().mockResolvedValue([row]),
        count: jest.fn().mockResolvedValue(1),
      },
    } as unknown as PrismaService;
    const service = new MessagingService(prisma, notNotified, { recordInterest: jest.fn().mockResolvedValue({ interested: true, notified: false }) } as never);

    const result = await service.listConversationsForListingAsAdmin('l1', 0, 25);
    expect(result.items[0].unreadByOwner).toBe(false);
  });
});

describe('MessagingService.sendMessage', () => {
  function makeSendService(conversationRow: unknown, sender: unknown) {
    const created = {
      id: 'm1',
      conversationId: 'c1',
      senderId: 'poster1',
      body: 'hi',
      createdAt: new Date(),
      readAt: null,
    };
    const prisma = {
      conversation: { findUnique: jest.fn().mockResolvedValue(conversationRow) },
      message: { create: jest.fn().mockResolvedValue(created), count: jest.fn().mockResolvedValue(0) },
      user: { findUnique: jest.fn().mockResolvedValue(sender) },
      listing: { findUnique: jest.fn().mockResolvedValue({ title: '2 BHK for rent' }) },
      blockedUser: { count: jest.fn().mockResolvedValue(0) },
    } as unknown as PrismaService;
    return { service: new MessagingService(prisma, notNotified, { recordInterest: jest.fn().mockResolvedValue({ interested: true, notified: false }) } as never), prisma };
  }

  it('returns the other participant as recipient and the sender\'s name', async () => {
    const { service } = makeSendService(
      { id: 'c1', posterId: 'poster1', inquirerId: 'buyer1', listingId: 'l1', type: 'inquiry' },
      { name: 'Asha', phone: null },
    );
    const result = await service.sendMessage('c1', 'poster1', 'hi');
    expect(result.recipientId).toBe('buyer1');
    expect(result.senderName).toBe('Asha');
    expect(result.message.id).toBe('m1');
    expect(result.listingTitle).toBe('2 BHK for rent');
  });

  it('emails the seeker about an owner reply, on the first unread message only, and never about their own message', async () => {
    const email = notNotified.emailReplyToSeeker as jest.Mock;
    email.mockClear();
    const thread = { id: 'c1', posterId: 'poster1', inquirerId: 'buyer1', listingId: 'l1', type: 'inquiry' };
    const { service, prisma } = makeSendService(thread, { name: 'Asha', phone: null });
    await service.sendMessage('c1', 'poster1', 'hi');
    expect(email).toHaveBeenCalledWith('buyer1', { listingId: 'l1', listingTitle: '2 BHK for rent', name: 'Asha', conversationId: 'c1' });
    (prisma.message.count as jest.Mock).mockResolvedValue(1);
    await service.sendMessage('c1', 'poster1', 'hi again');
    await makeSendService({ ...thread, type: 'moderation' }, { name: 'Asha', phone: null }).service.sendMessage('c1', 'poster1', 'hi');
    expect(email).toHaveBeenCalledTimes(1);
  });

  it('falls back to a role label, never the sender\'s phone, when there is no name', async () => {
    const withPhone = makeSendService(
      { id: 'c1', posterId: 'p', inquirerId: 'b', listingId: 'l1', type: 'inquiry' },
      { name: null, phone: '9990001111' },
    ).service;
    await expect(withPhone.sendMessage('c1', 'b', 'hi')).resolves.toMatchObject({
      recipientId: 'p',
      senderName: 'Buyer',
    });

    const anon = makeSendService(
      { id: 'c1', posterId: 'p', inquirerId: 'b', listingId: 'l1', type: 'inquiry' },
      null,
    ).service;
    await expect(anon.sendMessage('c1', 'b', 'hi')).resolves.toMatchObject({
      senderName: 'Buyer',
    });
  });

  it.each(['moderation', 'announcement'])(
    'titles an admin\'s message in a %s thread as "Bhavano Admin", never the admin\'s own name',
    async (type) => {
      const { service } = makeSendService(
        { id: 'c1', posterId: 'owner1', inquirerId: 'admin1', listingId: 'l1', type },
        { name: 'Jay (admin)', phone: null },
      );
      await expect(service.sendMessage('c1', 'admin1', 'hi')).resolves.toMatchObject({
        recipientId: 'owner1',
        senderName: 'Bhavano Admin',
      });
    },
  );

  it("uses the owner's own name when the owner replies in a staff thread", async () => {
    const { service } = makeSendService(
      { id: 'c1', posterId: 'owner1', inquirerId: 'admin1', listingId: 'l1', type: 'announcement' },
      { name: 'Asha', phone: null },
    );
    await expect(service.sendMessage('c1', 'owner1', 'hi')).resolves.toMatchObject({ senderName: 'Asha' });
  });

  /** The reporter's own words: "clicking an owner's name in a listing row" has nothing to do
   * with this feature — this is the Guideline 1.2 blocking mechanism added 2026-10-04. Either
   * direction (blocker-as-sender or blocker-as-recipient) refuses the send, so a blocked sender
   * can't route around being blocked by replying instead of initiating. */
  it('refuses to send when either party has blocked the other', async () => {
    const { service, prisma } = makeSendService(
      { id: 'c1', posterId: 'poster1', inquirerId: 'buyer1', listingId: 'l1', type: 'inquiry' },
      { name: 'Asha', phone: null },
    );
    (prisma.blockedUser.count as jest.Mock).mockResolvedValue(1);

    await expect(service.sendMessage('c1', 'poster1', 'hi')).rejects.toMatchObject({ status: 403 });
    expect(prisma.message.create).not.toHaveBeenCalled();
  });

  it('allows sending when neither party has blocked the other', async () => {
    const { service, prisma } = makeSendService(
      { id: 'c1', posterId: 'poster1', inquirerId: 'buyer1', listingId: 'l1', type: 'inquiry' },
      { name: 'Asha', phone: null },
    );
    await expect(service.sendMessage('c1', 'poster1', 'hi')).resolves.toMatchObject({ recipientId: 'buyer1' });
    expect(prisma.blockedUser.count).toHaveBeenCalledWith({
      where: {
        OR: [
          { blockerId: 'poster1', blockedId: 'buyer1' },
          { blockerId: 'buyer1', blockedId: 'poster1' },
        ],
      },
    });
  });
});

describe('MessagingService.sendFirstMessage — blocking', () => {
  function makeFirstMessageService(listing: unknown, blockedCount: number) {
    const tx = {
      listing: { findUnique: jest.fn().mockResolvedValue(listing) },
      blockedUser: { count: jest.fn().mockResolvedValue(blockedCount) },
      conversation: { upsert: jest.fn().mockResolvedValue({ id: 'conv1' }) },
      message: {
        // Non-zero so notifyInstantAlertsIfEligible's wasUnread !== 0 gate short-circuits before
        // it —  that path needs its own prisma mocks this test isn't about and doesn't provide.
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn().mockResolvedValue({
          id: 'm1',
          conversationId: 'conv1',
          senderId: 'buyer1',
          body: 'hi',
          createdAt: new Date(),
          readAt: null,
        }),
      },
      user: { findUnique: jest.fn().mockResolvedValue({ name: 'Buyer' }) },
    };
    const prisma = { $transaction: (run: (t: typeof tx) => unknown) => run(tx) } as unknown as PrismaService;
    return {
      service: new MessagingService(
        prisma,
        notNotified,
        { recordInterest: jest.fn().mockResolvedValue({ interested: true, notified: false }) } as never,
      ),
      tx,
    };
  }

  it('refuses a first message to someone who blocked (or was blocked by) the sender', async () => {
    const { service, tx } = makeFirstMessageService(
      { id: 'l1', ownerId: 'owner1', title: 'A listing', owner: { phone: '9000000001' } },
      1,
    );
    await expect(service.sendFirstMessage('l1', 'buyer1', 'hi')).rejects.toMatchObject({ status: 403 });
    expect(tx.conversation.upsert).not.toHaveBeenCalled();
  });

  it('allows a first message when nobody has blocked anybody', async () => {
    const { service } = makeFirstMessageService(
      { id: 'l1', ownerId: 'owner1', title: 'A listing', owner: { phone: '9000000001' } },
      0,
    );
    await expect(service.sendFirstMessage('l1', 'buyer1', 'hi')).resolves.toMatchObject({ conversationId: 'conv1' });
  });
});

describe('MessagingService — block/unblock', () => {
  function makeBlockService(conversationRow: unknown) {
    const prisma = {
      conversation: { findUnique: jest.fn().mockResolvedValue(conversationRow) },
      blockedUser: { upsert: jest.fn(), deleteMany: jest.fn() },
    } as unknown as PrismaService;
    return { service: new MessagingService(prisma, notNotified, {} as never), prisma };
  }

  it('blocks the other participant without the caller ever naming their id', async () => {
    const { service, prisma } = makeBlockService({ id: 'c1', posterId: 'poster1', inquirerId: 'buyer1' });
    await service.blockOtherParticipant('c1', 'poster1');
    expect(prisma.blockedUser.upsert).toHaveBeenCalledWith({
      where: { blockerId_blockedId: { blockerId: 'poster1', blockedId: 'buyer1' } },
      update: {},
      create: { blockerId: 'poster1', blockedId: 'buyer1' },
    });
  });

  it('resolves "the other participant" from whichever side the caller is on', async () => {
    const { service, prisma } = makeBlockService({ id: 'c1', posterId: 'poster1', inquirerId: 'buyer1' });
    await service.blockOtherParticipant('c1', 'buyer1');
    expect(prisma.blockedUser.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: { blockerId: 'buyer1', blockedId: 'poster1' } }),
    );
  });

  it('unblock only ever removes a block the caller themselves placed', async () => {
    const { service, prisma } = makeBlockService({ id: 'c1', posterId: 'poster1', inquirerId: 'buyer1' });
    await service.unblockOtherParticipant('c1', 'poster1');
    expect(prisma.blockedUser.deleteMany).toHaveBeenCalledWith({
      where: { blockerId: 'poster1', blockedId: 'buyer1' },
    });
  });
});

describe('MessagingService.getConversation — blocked flag', () => {
  function makeGetConversationService(conversationRow: unknown, blockedCount: number) {
    const prisma = {
      conversation: { findUnique: jest.fn().mockResolvedValue(conversationRow) },
      blockedUser: { count: jest.fn().mockResolvedValue(blockedCount) },
    } as unknown as PrismaService;
    return new MessagingService(prisma, notNotified, {} as never);
  }

  const row = {
    id: 'c1',
    type: 'inquiry',
    posterId: 'poster1',
    inquirerId: 'buyer1',
    poster: { id: 'poster1', name: 'Poster', phone: null },
    inquirer: { id: 'buyer1', name: 'Buyer', phone: null },
    listing: {
      id: 'l1',
      title: 'A listing',
      slug: 'a-listing',
      category: 'apartment',
      transactionType: 'rent',
      city: { name: 'Bengaluru' },
      area: { name: 'Koramangala' },
    },
  };

  it('reports blocked: true when a block exists in either direction', async () => {
    const service = makeGetConversationService(row, 1);
    await expect(service.getConversation('c1', 'poster1')).resolves.toMatchObject({ blocked: true });
  });

  it('reports blocked: false when no block exists', async () => {
    const service = makeGetConversationService(row, 0);
    await expect(service.getConversation('c1', 'poster1')).resolves.toMatchObject({ blocked: false });
  });

  it.each([
    ['poster1', 'Bhavano Admin'],
    ['buyer1', 'Poster'],
  ])('names the other side of a staff thread for %s as %s', async (viewer, name) => {
    const service = makeGetConversationService({ ...row, type: 'announcement' }, 0);
    await expect(service.getConversation('c1', viewer)).resolves.toMatchObject({ otherPartyName: name });
  });
});

describe('MessagingService.listConversationsAsAdmin — the admin Messages screen', () => {
  const when = new Date('2026-10-20T10:00:00Z');
  const row = (overrides: Record<string, unknown> = {}) => ({
    id: 'c1',
    type: 'inquiry',
    inquirerId: 'buyer1',
    createdAt: when,
    inquirer: { id: 'buyer1', name: 'Asha', phone: '9000000001', email: null },
    poster: { id: 'owner1', name: 'Ravi', phone: '9000000002', email: null },
    listing: { id: 'l1', title: '2 BHK', category: 'apartment', transactionType: 'rent', city: { name: 'Bengaluru' }, area: { name: 'HSR Layout' } },
    messages: [{ id: 'm1', conversationId: 'c1', senderId: 'buyer1', body: 'Is it available?', createdAt: when, readAt: null, deletedAt: null, card: null }],
    _count: { messages: 3 },
    ...overrides,
  });

  function setup(rows: unknown[], firstMessages: { conversationId: string; senderId: string }[] = [{ conversationId: 'c1', senderId: 'buyer1' }]) {
    const prisma = {
      conversation: { findMany: jest.fn().mockResolvedValue(rows), count: jest.fn().mockResolvedValue(rows.length) },
      message: { findMany: jest.fn().mockResolvedValue(firstMessages) },
    } as unknown as PrismaService;
    const service = new MessagingService(prisma, notNotified, { recordInterest: jest.fn() } as never);
    return { service, prisma };
  }

  it('lists buyer enquiries by default and maps who messaged whom', async () => {
    const { service, prisma } = setup([row()]);
    const result = await service.listConversationsAsAdmin({ limit: 25 });
    expect((prisma.conversation.findMany as jest.Mock).mock.calls[0][0].where).toMatchObject({ type: 'inquiry' });
    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      messageCount: 3,
      inquirer: { name: 'Asha' },
      poster: { name: 'Ravi' },
      listing: { title: '2 BHK', cityName: 'Bengaluru', area: 'HSR Layout' },
      firstSenderId: 'buyer1',
      lastMessageUnread: true,
    });
  });

  it("includes staff threads only when asked for 'any'", async () => {
    const { service, prisma } = setup([row({ type: 'moderation' })]);
    const result = await service.listConversationsAsAdmin({ type: 'any', limit: 25 });
    expect((prisma.conversation.findMany as jest.Mock).mock.calls[0][0].where).not.toHaveProperty('type');
    expect(result.items[0].lastMessageUnread).toBe(true);
  });

  it('leaves out staff moderation threads that have no message, which opening a listing in admin creates', async () => {
    const { service, prisma } = setup([row({ type: 'moderation' })]);
    await service.listConversationsAsAdmin({ type: 'any', limit: 25 });
    const call = (prisma.conversation.findMany as jest.Mock).mock.calls[0][0];
    expect(call.where.NOT).toEqual({ type: 'moderation', messages: { none: {} } });
    // The same filter counts the total, so the page numbers match the rows.
    expect((prisma.conversation.count as jest.Mock).mock.calls[0][0].where.NOT).toEqual(call.where.NOT);
  });

  it('names who actually wrote first, which is not always who opened the conversation', async () => {
    // The buyer opened the chat, but the owner wrote the first (and only) message.
    const { service } = setup(
      [row({ messages: [{ id: 'm1', conversationId: 'c1', senderId: 'owner1', body: 'Hello', createdAt: when, readAt: null, deletedAt: null, card: null }] })],
      [{ conversationId: 'c1', senderId: 'owner1' }],
    );
    const [item] = (await service.listConversationsAsAdmin({ limit: 25 })).items;
    expect(item.inquirer.id).toBe('buyer1');
    expect(item.firstSenderId).toBe('owner1');
  });

  it('filters by either party, listing, date range and text', async () => {
    const { service, prisma } = setup([]);
    await service.listConversationsAsAdmin({
      userId: 'u1',
      listingId: 'l9',
      from: '2026-10-01T00:00:00.000+05:30',
      to: '2026-10-02T23:59:59.999+05:30',
      q: 'asha',
      limit: 10,
      offset: 20,
    });
    const args = (prisma.conversation.findMany as jest.Mock).mock.calls[0][0];
    expect(args.where.OR).toEqual([{ inquirerId: 'u1' }, { posterId: 'u1' }]);
    expect(args.where.listingId).toBe('l9');
    expect(args.where.createdAt.gte).toBeInstanceOf(Date);
    expect(args.where.AND[0].OR).toHaveLength(3);
    expect(args.skip).toBe(20);
    expect(args.take).toBe(10);
  });

  it('shows a conversation with no messages by its start time', async () => {
    const { service } = setup([row({ messages: [], _count: { messages: 0 } })], []);
    const [item] = (await service.listConversationsAsAdmin({ limit: 25 })).items;
    expect(item.lastMessage).toBeNull();
    expect(item.lastMessageAt).toBe(when.toISOString());
    expect(item.firstSenderId).toBeNull();
    expect(item.lastMessageUnread).toBe(false);
  });
});
