import { AdminService } from './admin.service';
import { PrismaService } from '../prisma/prisma.service';
import { ListingsService } from '../listings/listings.service';
import { MessagingService } from '../messaging/messaging.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RateLimitService } from '../rate-limit/rate-limit.service';
import { ContactRevealService } from '../contact-reveal/contact-reveal.service';
import { BoostPricingSettingsService } from '../plans/boost-pricing-settings.service';
import { SubscriptionPlanSettingsService } from '../plans/subscription-plan-settings.service';
import { InstantAlertsPricingSettingsService } from '../plans/instant-alerts-pricing-settings.service';
import { AccountDeletionService } from '../users/account-deletion.service';
import type { AccountMergeService } from '../users/account-merge.service';
import type { PushService } from '../push/push.service';
import type { MessagingGateway } from '../messaging/messaging.gateway';
import type { SavedSearchesService } from '../saved-searches/saved-searches.service';
import { DEFAULT_BOOST_PRICE_SETTINGS } from '@bhavano/types/boostPricing';
import { DEFAULT_INSTANT_ALERTS_PRICE_SETTINGS } from '@bhavano/types/instantAlertsPricing';
import { ACTIVE_PROMO_CODE } from '@bhavano/types/promoCode';
import { Prisma } from '@prisma/client';

function makeService(
  overrides: Record<string, unknown> = {},
  notificationsOverrides: Record<string, unknown> = {},
  listingsOverrides: Record<string, unknown> = {},
) {
  const prisma = {
    user: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'u1',
        name: 'Test User',
        phone: '+919876543210',
        email: null,
        role: 'user',
        createdAt: new Date('2026-01-01'),
        acquisitionSource: null,
        acquisitionMedium: null,
        acquisitionCampaign: null,
        city: null,
      }),
    },
    loginEvent: { findMany: jest.fn().mockResolvedValue([]) },
    listing: { findMany: jest.fn().mockResolvedValue([]) },
    listingEditLog: { findMany: jest.fn().mockResolvedValue([]) },
    listingNotificationLog: { create: jest.fn(), createMany: jest.fn() },
    // The promotion quotes the live promo's price — no row means the plain, no-offer wording.
    discountCode: { findUnique: jest.fn().mockResolvedValue(null) },
    message: { findMany: jest.fn().mockResolvedValue([]) },
    favourite: { findMany: jest.fn().mockResolvedValue([]) },
    listingView: { findMany: jest.fn().mockResolvedValue([]) },
    visit: { findMany: jest.fn().mockResolvedValue([]) },
    ...overrides,
  } as unknown as PrismaService;

  const notificationsService = {
    notifyListingPosted: jest.fn().mockResolvedValue({ channel: 'email' }),
    notifyBoostPromotion: jest.fn().mockResolvedValue([{ channel: 'email' }]),
    withChannelSwitches: jest.fn((_userId: string, user: unknown) => Promise.resolve(user)),
    ...notificationsOverrides,
  } as unknown as NotificationsService;

  // The promotion quotes live prices, so these two are real stubs rather than `{}` — see
  // AdminService.sendBoostPromotion on why the figure comes from settings and not the copy.
  const boostPricingSettingsService = {
    getSettings: jest.fn().mockResolvedValue(DEFAULT_BOOST_PRICE_SETTINGS),
  } as unknown as BoostPricingSettingsService;
  const instantAlertsPricingSettingsService = {
    getSettings: jest.fn().mockResolvedValue(DEFAULT_INSTANT_ALERTS_PRICE_SETTINGS),
  } as unknown as InstantAlertsPricingSettingsService;

  const messagingService = {
    sendAnnouncement: jest.fn().mockResolvedValue({
      conversationId: 'conv1',
      message: { id: 'msg1', conversationId: 'conv1', senderId: 'admin1', body: 'x', createdAt: '', readAt: null, deletedAt: null },
      recipientId: 'owner1',
      listingTitle: 'A listing',
    }),
    getOrCreateModerationThread: jest.fn().mockResolvedValue({ id: 'modThread1' }),
    findModerationThread: jest.fn().mockResolvedValue(null),
    sendMessage: jest.fn().mockResolvedValue({
      message: { id: 'modMsg1', conversationId: 'modThread1', senderId: 'admin1', body: 'x', createdAt: '', readAt: null, deletedAt: null },
      recipientId: 'owner1',
      senderName: 'Bhavano Admin',
      listingTitle: 'A listing',
      listingId: 'listing1',
    }),
    getUnreadTotal: jest.fn().mockResolvedValue(1),
    getListingPushImageUrl: jest.fn().mockResolvedValue(undefined),
  } as unknown as MessagingService;
  const pushService = { notifyNewMessage: jest.fn().mockResolvedValue(undefined) } as unknown as PushService;
  const messagingGateway = { broadcastMessage: jest.fn(), notifyUnread: jest.fn() } as unknown as MessagingGateway;
  const accountMergeService = { mergeAsAdmin: jest.fn().mockResolvedValue(undefined) } as unknown as AccountMergeService;

  const service = new AdminService(
    prisma,
    listingsOverrides as unknown as ListingsService,
    messagingService,
    notificationsService,
    {} as RateLimitService,
    {} as ContactRevealService,
    boostPricingSettingsService,
    {} as SubscriptionPlanSettingsService,
    instantAlertsPricingSettingsService,
    { getSettings: jest.fn().mockResolvedValue({ propertyListingFee: 0, coworkingPgStorageListingFee: 0, furnitureInteriorsListingFee: 0, allowLivePublishWithPendingPayment: false }) } as unknown as import('../plans/platform-fee-settings.service').PlatformFeeSettingsService,
    {} as AccountDeletionService,
    accountMergeService,
    {} as SavedSearchesService,
    pushService,
    messagingGateway,
  );
  return { service, prisma, notificationsService, messagingService, pushService, messagingGateway, accountMergeService };
}

function listingRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'listing1',
    slug: 'a-listing',
    category: 'apartment',
    transactionType: 'rent',
    title: 'A listing',
    city: { name: 'Bengaluru' },
    area: { name: 'Koramangala' },
    ownerId: 'owner1',
    owner: { name: 'Owner', email: 'owner@example.com', phone: '+919876543210' },
    notificationLogs: [],
    // Live by default — the promotion refuses anything that isn't.
    status: 'active',
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    boostedUntil: null,
    instantAlertsUntil: null,
    ...overrides,
  };
}

describe('AdminService.getPageVisitAdOptions — the Campaign / Ad group dropdowns on Page visits', () => {
  it('lists known campaigns and ad groups with their visit counts, keeping an unknown id as a number', async () => {
    const groupBy = jest.fn().mockResolvedValue([
      { campaignId: '24185962743', adGroupId: '201241143962', _count: { _all: 40 } },
      { campaignId: '24185962743', adGroupId: '201241143962', _count: { _all: 2 } },
      { campaignId: '99999999', adGroupId: '88888888', _count: { _all: 5 } },
    ]);
    const { service } = makeService({ visit: { groupBy } });
    const options = await service.getPageVisitAdOptions();

    const rentOut = options.campaigns.find((c) => c.id === '24185962743');
    expect(rentOut).toEqual({ id: '24185962743', name: 'Metro-Rent Out Property (Owners)', visits: 42 });
    expect(options.campaigns.find((c) => c.id === '99999999')).toEqual({ id: '99999999', name: 'Campaign 99999999', visits: 5 });
    expect(options.adGroups.find((g) => g.id === '201241143962')).toMatchObject({ visits: 42, campaignId: '24185962743', campaignName: 'Metro-Rent Out Property (Owners)' });
    expect(options.adGroups.find((g) => g.id === '88888888')).toMatchObject({ name: 'Ad group 88888888', visits: 5 });
    // A campaign nobody has visited yet is still offered, with zero.
    expect(options.campaigns.some((c) => c.visits === 0)).toBe(true);
    expect(groupBy).toHaveBeenCalledWith(expect.objectContaining({ by: ['campaignId', 'adGroupId'] }));
  });
});

describe('AdminService.listUsers', () => {
  it('filters, sorts, and returns live listing and contact reveal balances', async () => {
    const stats = {
      id: 'u1',
      liveListings: 4,
      contactRevealsLeft: 5,
      freeRevealsRemaining: 1,
      revealCreditsRemaining: 4,
    };
    const queries: Prisma.Sql[] = [];
    const rawQuery = jest.fn((query: Prisma.Sql) => {
      queries.push(query);
      return Promise.resolve(queries.length === 1 ? [{ total: 1 }] : [stats]);
    });
    const userFindMany = jest.fn().mockResolvedValue([
      {
        id: 'u1',
        name: 'Test User',
        phone: '+919876543210',
        email: 'test@example.com',
        role: 'user',
        sellerType: 'owner',
        agencyName: null,
        city: { name: 'Bengaluru' },
        _count: { conversationsAsPoster: 2 },
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        notificationLogs: [],
      },
    ]);
    // Row highlights: u1 has bought before and holds a running boost, so both flags are set.
    const { service } = makeService({
      $queryRaw: rawQuery,
      user: { findMany: userFindMany },
      payment: { groupBy: jest.fn().mockResolvedValue([{ userId: 'u1' }]) },
      userSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      listing: { findMany: jest.fn().mockResolvedValue([{ ownerId: 'u1' }]) },
    });

    const result = await service.listUsers({
      name: 'Test',
      phone: '9876',
      email: 'example.com',
      city: 'Bengaluru',
      minLiveListings: 2,
      maxLiveListings: 8,
      minContactRevealsLeft: 1,
      maxContactRevealsLeft: 6,
      sort: 'contactRevealsLeft_desc',
      limit: 25,
    });

    const pageQuery = queries[1];
    expect(pageQuery.sql).toContain(
      'POSITION(LOWER(?) IN LOWER(COALESCE(u."name", \'\'))) > 0',
    );
    expect(pageQuery.sql).toContain('"liveListings" >= ?');
    expect(pageQuery.sql).toContain('"liveListings" <= ?');
    expect(pageQuery.sql).toContain('"contactRevealsLeft" >= ?');
    expect(pageQuery.sql).toContain('"contactRevealsLeft" <= ?');
    expect(pageQuery.sql).toContain(
      'ORDER BY "contactRevealsLeft" DESC NULLS LAST',
    );
    expect(pageQuery.values).toEqual(
      expect.arrayContaining([
        'Test',
        '9876',
        'example.com',
        'Bengaluru',
        2,
        8,
        1,
        6,
      ]),
    );
    expect(result).toEqual({
      items: [
        expect.objectContaining({
          id: 'u1',
          liveListings: 4,
          contactRevealsLeft: 5,
          freeRevealsRemaining: 1,
          revealCreditsRemaining: 4,
          enquiries: 2,
          purchased: true,
          activePurchase: true,
        }),
      ],
      total: 1,
    });
  });
});

describe('AdminService.listUsers — purchase filter', () => {
  async function sqlFor(purchase?: 'purchased' | 'active' | 'never') {
    const queries: Prisma.Sql[] = [];
    const rawQuery = jest.fn((query: Prisma.Sql) => {
      queries.push(query);
      return Promise.resolve(queries.length === 1 ? [{ total: 0 }] : []);
    });
    const { service } = makeService({ $queryRaw: rawQuery, user: { findMany: jest.fn().mockResolvedValue([]) } });
    await service.listUsers({ limit: 25, ...(purchase ? { purchase } : {}) } as never);
    return queries[0].sql;
  }

  it('has purchased: needs a paid payment above 0 (free grants and credits do not count)', async () => {
    const sql = await sqlFor('purchased');
    expect(sql).toContain(`EXISTS (SELECT 1 FROM "Payment" pay WHERE pay."userId" = u."id" AND pay."status" = 'paid' AND pay."amount" > 0)`);
    expect(sql).not.toContain('NOT EXISTS (SELECT 1 FROM "Payment"');
  });

  it('never purchased: no paid payment', async () => {
    expect(await sqlFor('never')).toContain('NOT EXISTS (SELECT 1 FROM "Payment" pay');
  });

  it('active purchase: an unexpired plan, or a running boost or alerts window on a listing they own', async () => {
    const sql = await sqlFor('active');
    expect(sql).toContain('FROM "UserSubscription" sub');
    expect(sql).toContain('sub."endsAt" > NOW()');
    expect(sql).toContain('live."boostedUntil" > NOW()');
    expect(sql).toContain('live."instantAlertsUntil" > NOW()');
  });

  it('adds nothing when no purchase filter is given', async () => {
    const sql = await sqlFor();
    expect(sql).not.toContain('"Payment" pay');
    expect(sql).not.toContain('"UserSubscription" sub');
  });
});

describe('AdminService moderation thread', () => {
  it('opening a listing only looks the thread up, so no empty thread is created', async () => {
    const { service, messagingService } = makeService();
    expect(await service.getThread('listing1', 'admin1')).toEqual({ id: null });
    expect(messagingService.findModerationThread).toHaveBeenCalledWith('listing1', 'admin1');
    expect(messagingService.getOrCreateModerationThread).not.toHaveBeenCalled();
  });

  it('returns the existing thread id when messages have been sent', async () => {
    const { service, messagingService } = makeService();
    (messagingService.findModerationThread as jest.Mock).mockResolvedValue({ id: 'modThread9' });
    expect(await service.getThread('listing1', 'admin1')).toEqual({ id: 'modThread9' });
  });

  it('creates the thread only when a message is about to be sent', async () => {
    const { service, messagingService } = makeService();
    expect(await service.createThread('listing1', 'admin1')).toEqual({ id: 'modThread1' });
    expect(messagingService.getOrCreateModerationThread).toHaveBeenCalledWith('listing1', 'admin1');
  });
});

describe('AdminService.getUserActivity', () => {
  it('reports the owner’s switched-off channels, and none when they have no preference row', async () => {
    const withPref = makeService();
    (withPref.prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'u1', name: 'Test User', phone: '+919876543210', email: null, role: 'user', createdAt: new Date('2026-01-01'),
      acquisitionSource: null, acquisitionMedium: null, acquisitionCampaign: null, city: null,
      ownerAlertPreference: { channels: ['push'], offChannels: ['email', 'whatsapp'] },
    });
    const a = await withPref.service.getUserActivity('u1');
    expect(a.user.offChannels).toEqual(['whatsapp', 'email']);
    const b = await makeService().service.getUserActivity('u1');
    expect(b.user.offChannels).toEqual([]);
  });

  it('returns every owned listing with moderation details for the admin user page', async () => {
    const createdAt = new Date('2026-09-12T12:02:00Z');
    const expiresAt = new Date('2026-10-12T12:02:00Z');
    const ownedListing = {
      id: 'listing1',
      title: 'A listing',
      category: 'apartment',
      transactionType: 'rent',
      status: 'active',
      publishState: 'pending_checkout',
      moderationState: 'approved',
      city: { name: 'Bengaluru' },
      area: { name: 'Koramangala' },
      price: 25000,
      createdAt,
      expiresAt,
      viewCount: 15,
    };
    const listingFindMany = jest.fn().mockResolvedValue([ownedListing]);
    const { service } = makeService({ listing: { findMany: listingFindMany } });

    const result = await service.getUserActivity('u1');

    expect(result.ownedListings).toEqual([
      {
        id: 'listing1',
        title: 'A listing',
        category: 'apartment',
        transactionType: 'rent',
        status: 'active',
        publishState: 'pending_checkout',
        moderationState: 'approved',
        cityName: 'Bengaluru',
        area: 'Koramangala',
        price: 25000,
        createdAt: createdAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
        viewCount: 15,
      },
    ]);
    expect(listingFindMany).toHaveBeenCalledTimes(2);
    expect(listingFindMany.mock.calls[1][0]).not.toHaveProperty('take');
  });

  it('shows an Updated listing event only for a real ListingEditLog "updated" row', async () => {
    const { service, prisma } = makeService({
      listingEditLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'log1',
            listingId: 'listing1',
            createdAt: new Date('2026-09-12T12:02:00Z'),
            listing: { title: 'It\'s a good house with a commercial ground floor' },
          },
        ]),
      },
    });

    const result = await service.getUserActivity('u1');

    const updateEvents = result.events.filter((e) => e.type === 'listing_updated');
    expect(updateEvents).toHaveLength(1);
    expect(updateEvents[0].summary).toBe('Updated listing "It\'s a good house with a commercial ground floor"');
    expect(updateEvents[0].timestamp).toBe('2026-09-12T12:02:00.000Z');

    // The real bug this replaces: listingEditLog.findMany is what's actually queried now, not
    // a comparison of the Listing row's own updatedAt/createdAt (which view/like counters and
    // boost rotation all bump too, regardless of whether the content changed at all).
    expect(prisma.listingEditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { actorId: 'u1', actorType: 'owner', action: 'updated' } }),
    );
  });

  it('a freshly-posted, never-edited listing shows no Updated listing event at all', async () => {
    // Regression case: previously, viewing your own new listing (bumping viewCount, which bumps
    // Listing.updatedAt via Prisma's own @updatedAt) was enough to make this fire, even though
    // nothing about the listing's content had changed.
    const { service } = makeService({
      listing: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'listing1',
            title: 'Never edited',
            category: 'apartment',
            transactionType: 'rent',
            status: 'active',
            publishState: 'live',
            moderationState: 'approved',
            city: { name: 'Bengaluru' },
            area: { name: 'Koramangala' },
            price: 25000,
            createdAt: new Date('2026-09-12T06:26:18Z'),
            expiresAt: new Date('2026-10-12T06:26:18Z'),
            viewCount: 0,
          },
        ]),
      },
      listingEditLog: { findMany: jest.fn().mockResolvedValue([]) },
    });

    const result = await service.getUserActivity('u1');

    expect(result.events.some((e) => e.type === 'listing_updated')).toBe(false);
  });
});

describe('AdminService.sendPostedNotification', () => {
  it('sends and logs a ListingNotificationLog row for a listing that has never had one', async () => {
    const { service, prisma, notificationsService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow()]) },
    });

    const result = await service.sendPostedNotification(['listing1']);

    expect(notificationsService.notifyListingPosted).toHaveBeenCalledWith(
      { name: 'Owner', email: 'owner@example.com', phone: '+919876543210' },
      expect.objectContaining({ id: 'listing1', cityName: 'Bengaluru', area: 'Koramangala' }),
      'owner1',
    );
    expect(prisma.listingNotificationLog.create).toHaveBeenCalledWith({
      data: { listingId: 'listing1', kind: 'posted', channel: 'email', providerMessageId: null },
    });
    expect(result).toEqual({ sent: 1, failed: 0, results: [{ listingId: 'listing1', success: true }] });
  });

  it('skips a listing that already has a "posted" notification log, without sending again', async () => {
    const { service, notificationsService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow({ notificationLogs: [{ id: 'log1' }] })]) },
    });

    const result = await service.sendPostedNotification(['listing1']);

    expect(notificationsService.notifyListingPosted).not.toHaveBeenCalled();
    expect(result).toEqual({
      sent: 0,
      failed: 1,
      results: [{ listingId: 'listing1', success: false, error: 'Already sent' }],
    });
  });

  it('skips the bulk-import placeholder owner — never a real recipient', async () => {
    const { service, notificationsService } = makeService({
      listing: {
        findMany: jest.fn().mockResolvedValue([
          listingRow({ owner: { name: null, email: null, phone: '9000000002' } }),
        ]),
      },
    });

    const result = await service.sendPostedNotification(['listing1']);

    expect(notificationsService.notifyListingPosted).not.toHaveBeenCalled();
    expect(result.results[0].error).toBe('Bulk-import placeholder owner — no real recipient');
  });

  it('records a failure, not a thrown error, when the owner has neither email nor phone', async () => {
    const { service, prisma } = makeService(
      {
        listing: {
          findMany: jest
            .fn()
            .mockResolvedValue([listingRow({ owner: { name: 'Ghost', email: null, phone: null } })]),
        },
      },
      { notifyListingPosted: jest.fn().mockResolvedValue(null) },
    );

    const result = await service.sendPostedNotification(['listing1']);

    expect(prisma.listingNotificationLog.create).not.toHaveBeenCalled();
    expect(result).toEqual({
      sent: 0,
      failed: 1,
      results: [{ listingId: 'listing1', success: false, error: 'Owner has no email or phone on file' }],
    });
  });

  it('reports "Listing not found" for an id that no longer resolves to a row', async () => {
    const { service } = makeService({ listing: { findMany: jest.fn().mockResolvedValue([]) } });

    const result = await service.sendPostedNotification(['missing1']);

    expect(result).toEqual({
      sent: 0,
      failed: 1,
      results: [{ listingId: 'missing1', success: false, error: 'Listing not found' }],
    });
  });

  it('processes a mixed batch independently — one already sent, one fresh', async () => {
    const { service } = makeService({
      listing: {
        findMany: jest.fn().mockResolvedValue([
          listingRow({ id: 'already', notificationLogs: [{ id: 'log1' }] }),
          listingRow({ id: 'fresh' }),
        ]),
      },
    });

    const result = await service.sendPostedNotification(['already', 'fresh']);

    expect(result.sent).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.results.find((r) => r.listingId === 'fresh')?.success).toBe(true);
    expect(result.results.find((r) => r.listingId === 'already')?.error).toBe('Already sent');
  });
});

/** The promotion is marketing, so what is worth pinning is mostly what it *refuses* to send. A
 * pitch that arrives twice, or lands on an ad that is already boosted, or on an expired one, costs
 * more trust than the sale is worth. */
describe('AdminService.sendBoostPromotion', () => {
  it('sends, quotes the live prices, and logs a boost_promo row', async () => {
    const { service, prisma, notificationsService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow()]) },
    });

    const result = await service.sendBoostPromotion(['listing1']);

    expect(notificationsService.notifyBoostPromotion).toHaveBeenCalledWith(
      { name: 'Owner', email: 'owner@example.com', phone: '+919876543210' },
      { id: 'listing1', title: 'A listing', cityName: 'Bengaluru', area: 'Koramangala' },
      // apartment is a property-tier category, so the 7-day entry price, from settings. No promo
      // row in the default stub, so full price and no offer wording.
      { boostPrice: 199, bundlePrice: 224, boostDays: 7, alertsPrice: 25 },
    );
    expect(prisma.listingNotificationLog.createMany).toHaveBeenCalledWith({
      data: [{ listingId: 'listing1', kind: 'boost_promo', channel: 'email', providerMessageId: null }],
    });
    expect(result).toEqual({ sent: 1, failed: 0, results: [{ listingId: 'listing1', success: true }] });
  });

  it('prices by category tier, so a furniture ad is not quoted an apartment price', async () => {
    const { service, notificationsService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow({ category: 'furniture' })]) },
    });

    await service.sendBoostPromotion(['listing1']);

    expect(notificationsService.notifyBoostPromotion).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ boostPrice: 49 }),
    );
  });

  it('refuses to promote an ad promoted inside the cooldown', async () => {
    const { service, notificationsService, prisma } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow({ notificationLogs: [{ id: 'log1' }] })]) },
    });

    const result = await service.sendBoostPromotion(['listing1']);

    expect(notificationsService.notifyBoostPromotion).not.toHaveBeenCalled();
    expect(result.results[0].error).toBe('Promoted in the last 14 days');
    // And the cooldown is a *window*, not "ever": the query only looks back that far.
    const where = (prisma.listing.findMany as jest.Mock).mock.calls[0][0].include.notificationLogs.where;
    expect(where.kind).toBe('boost_promo');
    expect(where.sentAt.gte).toBeInstanceOf(Date);
    expect(Date.now() - (where.sentAt.gte as Date).getTime()).toBeCloseTo(14 * 24 * 60 * 60 * 1000, -4);
  });

  it.each([
    ['sold', { status: 'sold' }],
    ['expired', { expiresAt: new Date(Date.now() - 1000) }],
  ])('refuses to sell a boost for an ad that is %s', async (_label, overrides) => {
    const { service, notificationsService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow(overrides)]) },
    });

    const result = await service.sendBoostPromotion(['listing1']);

    expect(notificationsService.notifyBoostPromotion).not.toHaveBeenCalled();
    expect(result.results[0].error).toBe('Not a live listing — nothing to promote');
  });

  it('skips an ad that is already boosted — Instant Alerts comes with the boost, so nothing is left to offer', async () => {
    const future = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const { service, notificationsService } = makeService({
      listing: {
        findMany: jest.fn().mockResolvedValue([listingRow({ boostedUntil: future })]),
      },
    });

    const result = await service.sendBoostPromotion(['listing1']);

    expect(notificationsService.notifyBoostPromotion).not.toHaveBeenCalled();
    expect(result.results[0].error).toBe('Already boosted');
  });

  it('still promotes a boost to an ad that only has a standalone Instant Alerts purchase', async () => {
    const { service, notificationsService } = makeService({
      listing: {
        findMany: jest
          .fn()
          .mockResolvedValue([listingRow({ instantAlertsUntil: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) })]),
      },
    });

    const result = await service.sendBoostPromotion(['listing1']);

    expect(notificationsService.notifyBoostPromotion).toHaveBeenCalled();
    expect(result.sent).toBe(1);
  });

  it('skips the bulk-import placeholder owner', async () => {
    const { service, notificationsService } = makeService({
      listing: {
        findMany: jest
          .fn()
          .mockResolvedValue([listingRow({ owner: { name: null, email: null, phone: '9000000002' } })]),
      },
    });

    const result = await service.sendBoostPromotion(['listing1']);

    expect(notificationsService.notifyBoostPromotion).not.toHaveBeenCalled();
    expect(result.results[0].error).toBe('Bulk-import placeholder owner — no real recipient');
  });

  it('names the missing WhatsApp template when a phone-only owner cannot be reached', async () => {
    const { service, prisma } = makeService(
      {
        listing: {
          findMany: jest
            .fn()
            .mockResolvedValue([listingRow({ owner: { name: 'Ravi', email: null, phone: '+919876543210' } })]),
        },
      },
      { notifyBoostPromotion: jest.fn().mockResolvedValue([]) },
    );

    const result = await service.sendBoostPromotion(['listing1']);

    expect(prisma.listingNotificationLog.createMany).not.toHaveBeenCalled();
    expect(result.results[0].error).toContain('MSG91_WHATSAPP_BOOST_PROMO_TEMPLATE_NAME');
  });

  it('quotes the discounted price, the original, and the end date while the promo is live', async () => {
    // A week out from whenever this test actually runs, not a fixed calendar date — a hardcoded
    // "still live" expiresAt is exactly the bug this suite is meant to catch: BHAVANO-SEP's own
    // fixed expiresAt passing at midnight broke this same assertion the moment the real clock
    // caught up to it, independent of anything under test.
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const { service, notificationsService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow()]) },
      discountCode: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'd1',
          code: ACTIVE_PROMO_CODE,
          discountPercent: 50,
          active: true,
          expiresAt,
        }),
      },
    });

    await service.sendBoostPromotion(['listing1']);

    expect(notificationsService.notifyBoostPromotion).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      {
        // ₹199 boost, ₹25 alerts, both halved and rounded the way the preview screen rounds.
        boostPrice: 100,
        bundlePrice: 112,
        boostDays: 7,
        alertsPrice: 25,
        offer: {
          discountPercent: 50,
          boostBasePrice: 199,
          bundleBasePrice: 224,
          // Same Intl.DateTimeFormat('en-IN', ..., timeZone: 'Asia/Kolkata') the service's own
          // formatOfferEnd uses — derived here rather than hardcoded, so this can't go stale again.
          endsOn: new Intl.DateTimeFormat('en-IN', {
            day: 'numeric',
            month: 'long',
            timeZone: 'Asia/Kolkata',
          }).format(expiresAt),
        },
      },
    );
  });

  it.each([
    ['inactive', { active: false, expiresAt: null }],
    ['expired', { active: true, expiresAt: new Date('2020-01-01T00:00:00Z') }],
  ])('falls back to full price and no offer wording when the promo is %s', async (_label, overrides) => {
    const { service, notificationsService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow()]) },
      discountCode: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'd1', code: ACTIVE_PROMO_CODE, discountPercent: 50, ...overrides }),
      },
    });

    await service.sendBoostPromotion(['listing1']);

    expect(notificationsService.notifyBoostPromotion).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { boostPrice: 199, bundlePrice: 224, boostDays: 7, alertsPrice: 25 },
    );
  });

  it('says "while it lasts" for an open-ended promo rather than inventing a date', async () => {
    const { service, notificationsService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow()]) },
      discountCode: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'd1', code: ACTIVE_PROMO_CODE, discountPercent: 20, active: true, expiresAt: null }),
      },
    });

    await service.sendBoostPromotion(['listing1']);

    expect(notificationsService.notifyBoostPromotion).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ offer: expect.objectContaining({ endsOn: 'while it lasts' }) }),
    );
  });

  it('processes a mixed batch independently', async () => {
    const { service } = makeService({
      listing: {
        findMany: jest.fn().mockResolvedValue([
          listingRow({ id: 'recent', notificationLogs: [{ id: 'log1' }] }),
          listingRow({ id: 'fresh' }),
        ]),
      },
    });

    const result = await service.sendBoostPromotion(['recent', 'fresh', 'missing']);

    expect(result.sent).toBe(1);
    expect(result.failed).toBe(2);
    expect(result.results.find((r) => r.listingId === 'fresh')?.success).toBe(true);
    expect(result.results.find((r) => r.listingId === 'missing')?.error).toBe('Listing not found');
  });
});

/** The in-app channel is the free way to send the same pitch. What matters is that it reaches the
 * owner's inbox and push exactly once, is recorded so the Listings page can show it, and does not
 * share a cooldown with email/WhatsApp — otherwise an email sent yesterday would silently block the
 * message the owner is actually more likely to see. */
describe('AdminService — moderation messages reach the owner like chat messages', () => {
  it('broadcasts, updates the unread badge and pushes as "Bhavano Admin" when an admin changes a status', async () => {
    const setStatusAsAdmin = jest.fn().mockResolvedValue({ id: 'listing1' });
    const { service, messagingService, pushService, messagingGateway } = makeService({}, {}, { setStatusAsAdmin });

    await service.setListingStatus('listing1', 'sold', 'admin1');

    expect(messagingService.sendMessage).toHaveBeenCalledWith('modThread1', 'admin1', 'Status changed to "sold" by an admin.');
    expect(messagingGateway.broadcastMessage).toHaveBeenCalledWith('modThread1', expect.objectContaining({ id: 'modMsg1' }));
    await new Promise((resolve) => setImmediate(resolve));
    expect(messagingGateway.notifyUnread).toHaveBeenCalledWith('owner1', { conversationId: 'modThread1', unreadCount: 1 });
    expect(pushService.notifyNewMessage).toHaveBeenCalledWith(
      'owner1',
      expect.objectContaining({ id: 'modMsg1' }),
      'Bhavano Admin',
      expect.objectContaining({ unreadCount: 1, listingTitle: 'A listing' }),
    );
  });

  it('never fails the admin action when the push step fails', async () => {
    const setStatusAsAdmin = jest.fn().mockResolvedValue({ id: 'listing1' });
    const { service, pushService } = makeService({}, {}, { setStatusAsAdmin });
    (pushService.notifyNewMessage as jest.Mock).mockRejectedValueOnce(new Error('expo down'));

    await expect(service.setListingStatus('listing1', 'sold', 'admin1')).resolves.toEqual({ id: 'listing1' });
    await new Promise((resolve) => setImmediate(resolve));
  });

  it('logs the push as a new_message notification once a device actually received it', async () => {
    const setStatusAsAdmin = jest.fn().mockResolvedValue({ id: 'listing1' });
    const { service, prisma, pushService } = makeService(
      {},
      {},
      { setStatusAsAdmin },
    );
    (pushService.notifyNewMessage as jest.Mock).mockResolvedValue(true);

    await service.setListingStatus('listing1', 'sold', 'admin1');
    await new Promise((resolve) => setImmediate(resolve));

    // See the disable-comment note elsewhere in this file for why this is a false positive on
    // this model.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(prisma.listingNotificationLog.create).toHaveBeenCalledWith({
      data: { listingId: 'listing1', kind: 'new_message', channel: 'push' },
    });
  });

  it('does not log a push notification when the recipient had no registered device', async () => {
    const setStatusAsAdmin = jest.fn().mockResolvedValue({ id: 'listing1' });
    const { service, prisma, pushService } = makeService(
      {},
      {},
      { setStatusAsAdmin },
    );
    (pushService.notifyNewMessage as jest.Mock).mockResolvedValue(false);

    await service.setListingStatus('listing1', 'sold', 'admin1');
    await new Promise((resolve) => setImmediate(resolve));

    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(prisma.listingNotificationLog.create).not.toHaveBeenCalled();
  });
});

describe('AdminService.sendBoostPromotion — in-app channel', () => {
  it('delivers an announcement, broadcasts it, pushes it and logs an in_app row', async () => {
    const { service, prisma, notificationsService, messagingService, pushService, messagingGateway } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow()]) },
    });

    const result = await service.sendBoostPromotion(['listing1'], { channel: 'in_app', adminId: 'admin1' });

    expect(notificationsService.notifyBoostPromotion).not.toHaveBeenCalled();
    expect(messagingService.sendAnnouncement).toHaveBeenCalledWith(
      'listing1',
      'admin1',
      expect.stringContaining('feature it for 7 days for ₹199'),
      expect.objectContaining({
        kind: 'boost_offer',
        listingId: 'listing1',
        ctaLabel: 'Feature my ad · ₹199',
        ctaPath: '/my-listings?openBoost=listing1&src=admin_boost_message',
      }),
    );
    // Older app versions show only the body, so its link carries the same tag as the button.
    expect((messagingService.sendAnnouncement as jest.Mock).mock.calls[0][2]).toContain(
      '/my-listings?openBoost=listing1&src=admin_boost_message',
    );
    // The longer option is quoted from the same settings, and there is no separate alerts price.
    const body = (messagingService.sendAnnouncement as jest.Mock).mock.calls[0][2] as string;
    expect(body).toContain('30 days is ₹599');
    expect(body).toContain('Instant Alerts is included');
    expect(body).not.toContain('+₹');
    expect(messagingGateway.broadcastMessage).toHaveBeenCalledWith('conv1', expect.objectContaining({ id: 'msg1' }));
    // The push and unread update are fire-and-forget, so let their promise chain settle.
    await new Promise((resolve) => setImmediate(resolve));
    expect(messagingGateway.notifyUnread).toHaveBeenCalledWith('owner1', { conversationId: 'conv1', unreadCount: 1 });
    expect(pushService.notifyNewMessage).toHaveBeenCalledWith(
      'owner1',
      expect.objectContaining({ id: 'msg1' }),
      'Bhavano Admin',
      expect.objectContaining({ unreadCount: 1, listingTitle: 'A listing' }),
    );
    expect(prisma.listingNotificationLog.create).toHaveBeenCalledWith({
      data: { listingId: 'listing1', kind: 'boost_promo', channel: 'in_app', providerMessageId: 'msg1' },
    });
    expect(result).toEqual({ sent: 1, failed: 0, results: [{ listingId: 'listing1', success: true }] });
  });

  it('has its own cooldown: the in-app query looks only at in_app rows, the outbound one excludes them', async () => {
    const inApp = makeService({ listing: { findMany: jest.fn().mockResolvedValue([listingRow()]) } });
    await inApp.service.sendBoostPromotion(['listing1'], { channel: 'in_app', adminId: 'admin1' });
    const inAppWhere = (inApp.prisma.listing.findMany as jest.Mock).mock.calls[0][0].include.notificationLogs.where;
    expect(inAppWhere.channel).toBe('in_app');

    const outbound = makeService({ listing: { findMany: jest.fn().mockResolvedValue([listingRow()]) } });
    await outbound.service.sendBoostPromotion(['listing1']);
    const outboundWhere = (outbound.prisma.listing.findMany as jest.Mock).mock.calls[0][0].include.notificationLogs.where;
    expect(outboundWhere.channel).toEqual({ not: 'in_app' });
  });

  it('refuses an ad already messaged inside the cooldown', async () => {
    const { service, messagingService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow({ notificationLogs: [{ id: 'log1' }] })]) },
    });

    const result = await service.sendBoostPromotion(['listing1'], { channel: 'in_app', adminId: 'admin1' });

    expect(messagingService.sendAnnouncement).not.toHaveBeenCalled();
    expect(result.results[0].error).toBe('Promoted in the last 14 days');
  });

  it('applies the same skip rules as the outbound send (sold listing)', async () => {
    const { service, messagingService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow({ status: 'sold' })]) },
    });

    const result = await service.sendBoostPromotion(['listing1'], { channel: 'in_app', adminId: 'admin1' });

    expect(messagingService.sendAnnouncement).not.toHaveBeenCalled();
    expect(result.results[0].error).toBe('Not a live listing — nothing to promote');
  });

  it('reports a failed delivery per listing instead of failing the batch', async () => {
    const { service, prisma, messagingService } = makeService({
      listing: { findMany: jest.fn().mockResolvedValue([listingRow(), listingRow({ id: 'listing2' })]) },
    });
    (messagingService.sendAnnouncement as jest.Mock).mockRejectedValueOnce(new Error('boom'));

    const result = await service.sendBoostPromotion(['listing1', 'listing2'], { channel: 'in_app', adminId: 'admin1' });

    expect(result.results).toEqual([
      { listingId: 'listing1', success: false, error: 'In-app message failed' },
      { listingId: 'listing2', success: true },
    ]);
    // A failed delivery must not be logged as sent — the Listings page would then claim it was.
    expect(prisma.listingNotificationLog.create).toHaveBeenCalledTimes(1);
  });

  it('needs a sending admin', async () => {
    const { service } = makeService();
    await expect(service.sendBoostPromotion(['listing1'], { channel: 'in_app' })).rejects.toThrow(
      'An in-app message needs a sending admin',
    );
  });
});

describe('AdminService.listRecentLogins — one row per user, not per LoginEvent', () => {
  function runQuery(overrides: {
    grouped: unknown[];
    lastEvents?: unknown[];
    visits?: unknown[];
    listingOwners?: unknown[];
    users?: unknown[];
  }) {
    return makeService({
      loginEvent: {
        groupBy: jest.fn().mockResolvedValue(overrides.grouped),
        findMany: jest.fn().mockResolvedValue(overrides.lastEvents ?? []),
      },
      visit: { findMany: jest.fn().mockResolvedValue(overrides.visits ?? []) },
      listing: { findMany: jest.fn().mockResolvedValue(overrides.listingOwners ?? []) },
      user: { findMany: jest.fn().mockResolvedValue(overrides.users ?? []) },
    });
  }

  it('builds a full per-user summary: first/last login, isNewUser, last method+device, hasPostedAd', async () => {
    const { service, prisma } = runQuery({
      // u1's first login is a full month before its last — a returning user. u2's first and
      // last login are the exact same instant — logged in exactly once, ever.
      grouped: [
        { userId: 'u1', _min: { createdAt: new Date('2026-01-01T00:00:00Z') }, _max: { createdAt: new Date('2026-02-01T00:00:00Z') } },
        { userId: 'u2', _min: { createdAt: new Date('2026-02-01T00:00:00Z') }, _max: { createdAt: new Date('2026-02-01T00:00:00Z') } },
      ],
      lastEvents: [
        { userId: 'u1', method: 'google', sessionId: 'sess1' },
        { userId: 'u2', method: 'otp', sessionId: null },
      ],
      visits: [{ sessionId: 'sess1', deviceType: 'desktop' }],
      listingOwners: [{ ownerId: 'u1' }],
      users: [
        { id: 'u1', name: 'Returning User', phone: '+911', email: null },
        { id: 'u2', name: 'Brand New User', phone: '+912', email: null },
      ],
    });

    const result = await service.listRecentLogins({ limit: 25 } as Parameters<typeof service.listRecentLogins>[0]);

    const u1 = result.items.find((i) => i.userId === 'u1');
    const u2 = result.items.find((i) => i.userId === 'u2');
    expect(u1).toMatchObject({ isNewUser: false, lastLoginMethod: 'google', lastLoginDevice: 'desktop', hasPostedAd: true });
    expect(u2).toMatchObject({ isNewUser: true, lastLoginMethod: 'otp', lastLoginDevice: null, hasPostedAd: false });
    // u2's last login had no sessionId at all (a mobile-app login) — Visit is never even queried
    // for it, since there's nothing to join against.
    expect(prisma.visit.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { sessionId: { in: ['sess1'] } } }));
  });

  it('returns empty immediately when no user has ever logged in, without querying anything else', async () => {
    const { service, prisma } = runQuery({ grouped: [] });

    const result = await service.listRecentLogins({ limit: 25 } as Parameters<typeof service.listRecentLogins>[0]);

    expect(result).toEqual({ items: [], total: 0 });
    expect(prisma.loginEvent.findMany).not.toHaveBeenCalled();
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it('filters on hasPostedAd and isNewUser as boolean-string query params, and sorts by userName', async () => {
    const { service } = runQuery({
      grouped: [
        { userId: 'u1', _min: { createdAt: new Date('2026-01-01T00:00:00Z') }, _max: { createdAt: new Date('2026-02-01T00:00:00Z') } },
        { userId: 'u2', _min: { createdAt: new Date('2026-02-05T00:00:00Z') }, _max: { createdAt: new Date('2026-02-05T00:00:00Z') } },
        { userId: 'u3', _min: { createdAt: new Date('2026-02-01T00:00:00Z') }, _max: { createdAt: new Date('2026-02-01T00:00:00Z') } },
      ],
      lastEvents: [
        { userId: 'u1', method: 'otp', sessionId: null },
        { userId: 'u2', method: 'otp', sessionId: null },
        { userId: 'u3', method: 'otp', sessionId: null },
      ],
      listingOwners: [{ ownerId: 'u1' }, { ownerId: 'u3' }],
      users: [
        { id: 'u1', name: 'Zed', phone: null, email: null },
        { id: 'u2', name: 'Amy', phone: null, email: null },
        { id: 'u3', name: 'Mo', phone: null, email: null },
      ],
    });

    const result = await service.listRecentLogins({
      hasPostedAd: 'true',
      isNewUser: 'false',
      sort: 'userName_asc',
      limit: 25,
    } as Parameters<typeof service.listRecentLogins>[0]);

    // u2 (no ad) and u3 (a new user, first login === last login) are both filtered out — only
    // u1 (has an ad, and a real returning user) survives.
    expect(result.items.map((i) => i.userId)).toEqual(['u1']);
  });

  /** The correctness fix `from`/`to` being pushed into the groupBy's own `where` required: once
   * a date range narrows which LoginEvent rows the aggregate even sees, a returning user's
   * windowed first and last can coincide (only their one recent login is visible to the
   * windowed query) even though they are not new at all — a second `groupBy` scoped to just the
   * users in the windowed result, unrestricted by date, is what tells the two cases apart. */
  it('does not call a returning user "new" just because a date window hid their earlier login', async () => {
    let call = 0;
    const groupBy = jest.fn().mockImplementation(() => {
      call += 1;
      // Call 1: the windowed groupBy — u1's older login (months ago) falls outside the
      // window, so only yesterday's is visible, making windowed first === windowed last.
      if (call === 1) {
        return Promise.resolve([
          { userId: 'u1', _min: { createdAt: new Date('2026-02-20T00:00:00Z') }, _max: { createdAt: new Date('2026-02-20T00:00:00Z') } },
          { userId: 'u2', _min: { createdAt: new Date('2026-02-20T00:00:00Z') }, _max: { createdAt: new Date('2026-02-20T00:00:00Z') } },
        ]);
      }
      // Call 2: the true-all-time-first lookup — u1's real first login was months earlier;
      // u2 really did only ever log in once, so their true first matches the windowed one.
      return Promise.resolve([
        { userId: 'u1', _min: { createdAt: new Date('2025-11-01T00:00:00Z') } },
        { userId: 'u2', _min: { createdAt: new Date('2026-02-20T00:00:00Z') } },
      ]);
    });

    const { service } = makeService({
      loginEvent: { groupBy, findMany: jest.fn().mockResolvedValue([]) },
      visit: { findMany: jest.fn().mockResolvedValue([]) },
      listing: { findMany: jest.fn().mockResolvedValue([]) },
      user: { findMany: jest.fn().mockResolvedValue([]) },
    });

    const result = await service.listRecentLogins({
      from: '2026-02-19T00:00:00.000Z',
      to: '2026-02-21T00:00:00.000Z',
      limit: 25,
    } as Parameters<typeof service.listRecentLogins>[0]);

    const u1 = result.items.find((i) => i.userId === 'u1');
    const u2 = result.items.find((i) => i.userId === 'u2');
    expect(u1?.isNewUser).toBe(false); // returning user, older login just outside the window
    expect(u2?.isNewUser).toBe(true); // genuinely only ever logged in once, within the window
    expect(groupBy).toHaveBeenCalledTimes(2);
  });
});

describe('AdminService.mergeUsers', () => {
  it('delegates to AccountMergeService.mergeAsAdmin with the acting admin, both ids, and the reason', async () => {
    const { service, accountMergeService } = makeService();

    await service.mergeUsers({ winnerId: 'u1', loserId: 'u2', reason: 'Same person, confirmed by phone' }, 'admin1');

    expect(accountMergeService.mergeAsAdmin).toHaveBeenCalledWith('admin1', 'u1', 'u2', 'Same person, confirmed by phone');
  });

  it('passes undefined through when no reason was given', async () => {
    const { service, accountMergeService } = makeService();

    await service.mergeUsers({ winnerId: 'u1', loserId: 'u2' }, 'admin1');

    expect(accountMergeService.mergeAsAdmin).toHaveBeenCalledWith('admin1', 'u1', 'u2', undefined);
  });
});

describe('AdminService.getPostFunnel', () => {
  function pageView(sessionId: string, path: string) {
    return { sessionId, path };
  }

  it('counts each step as the distinct sessions that reached it, in order', async () => {
    const { service, prisma } = makeService({
      pageView: {
        findMany: jest.fn().mockResolvedValue([
          pageView('s1', '/post'),
          pageView('s1', '/post/category?from=header_desktop&loggedIn=0'),
          pageView('s1', '/post/transaction-type?from=header_desktop&loggedIn=0'),
          pageView('s2', '/post'),
          pageView('s2', '/post/category?from=footer&loggedIn=1'),
        ]),
      },
    });
    const result = await service.getPostFunnel({});
    expect(result.steps).toEqual([
      { path: '/post', label: 'Arrived at /post', sessions: 2, pctOfPrevious: null },
      { path: '/post/category', label: 'Category', sessions: 2, pctOfPrevious: 100 },
      { path: '/post/transaction-type', label: 'Transaction type', sessions: 1, pctOfPrevious: 50 },
      { path: '/post/details', label: 'Details', sessions: 0, pctOfPrevious: 0 },
      { path: '/post/preview', label: 'Preview', sessions: 0, pctOfPrevious: null },
      { path: '/post/success', label: 'Success', sessions: 0, pctOfPrevious: null },
      { path: '/post/offer', label: 'Featured offer screen', sessions: 0, pctOfPrevious: null },
    ]);
    expect(prisma.visit.findMany).not.toHaveBeenCalled();
  });

  it('filters by entry, read from the first `from` query param seen for each session', async () => {
    const { service } = makeService({
      pageView: {
        findMany: jest.fn().mockResolvedValue([
          pageView('s1', '/post/category?from=header_desktop&loggedIn=0'),
          pageView('s2', '/post/category?from=footer&loggedIn=0'),
        ]),
      },
    });
    const result = await service.getPostFunnel({ entry: 'footer' });
    const category = result.steps.find((s) => s.path === '/post/category');
    expect(category?.sessions).toBe(1);
  });

  it('filters by logged-in state at the step', async () => {
    const { service } = makeService({
      pageView: {
        findMany: jest.fn().mockResolvedValue([
          pageView('s1', '/post/category?from=header_desktop&loggedIn=1'),
          pageView('s2', '/post/category?from=header_desktop&loggedIn=0'),
        ]),
      },
    });
    const result = await service.getPostFunnel({ loggedIn: 'yes' });
    const category = result.steps.find((s) => s.path === '/post/category');
    expect(category?.sessions).toBe(1);
  });

  it('filters by platform, joining Visit.deviceType only when a platform filter is given', async () => {
    const { service, prisma } = makeService({
      pageView: {
        findMany: jest.fn().mockResolvedValue([
          pageView('s1', '/post/category?from=header_desktop&loggedIn=0'),
          pageView('s2', '/post/category?from=header_desktop&loggedIn=0'),
        ]),
      },
      visit: {
        findMany: jest.fn().mockResolvedValue([
          { sessionId: 's1', deviceType: 'mobile_app' },
          { sessionId: 's2', deviceType: 'desktop' },
        ]),
      },
    });
    const result = await service.getPostFunnel({ platform: 'app' });
    const category = result.steps.find((s) => s.path === '/post/category');
    expect(category?.sessions).toBe(1);
    expect(prisma.visit.findMany).toHaveBeenCalledWith({
      where: { sessionId: { in: ['s1', 's2'] } },
      select: { sessionId: true, deviceType: true, ipCountry: true },
    });
  });

  it('filters by country: india keeps India, other keeps everything else including unknown and no Visit row', async () => {
    const pageViews = [
      pageView('s1', '/post/category?from=header_desktop&loggedIn=0'),
      pageView('s2', '/post/category?from=header_desktop&loggedIn=0'),
      pageView('s3', '/post/category?from=header_desktop&loggedIn=0'),
      pageView('s4', '/post/category?from=header_desktop&loggedIn=0'),
    ];
    const visits = [
      { sessionId: 's1', deviceType: 'desktop', ipCountry: 'India' },
      { sessionId: 's2', deviceType: 'desktop', ipCountry: 'Singapore' },
      { sessionId: 's3', deviceType: 'desktop', ipCountry: null },
      // s4 has no Visit row at all.
    ];
    const categorySessions = async (country: 'india' | 'other') => {
      const { service } = makeService({
        pageView: { findMany: jest.fn().mockResolvedValue(pageViews) },
        visit: { findMany: jest.fn().mockResolvedValue(visits) },
      });
      const result = await service.getPostFunnel({ country });
      return result.steps.find((s) => s.path === '/post/category')?.sessions;
    };
    expect(await categorySessions('india')).toBe(1);
    expect(await categorySessions('other')).toBe(3);
  });

  it('filters by Details form version, read from `form=` on the step events, and leaves out sessions that never recorded one', async () => {
    const pageViews = [
      pageView('s1', '/post/category?from=header_desktop&loggedIn=0&form=v2'),
      pageView('s1', '/post/details?from=header_desktop&loggedIn=0&form=v2'),
      pageView('s2', '/post/category?from=header_desktop&loggedIn=0&form=v1'),
      pageView('s2', '/post/details?from=header_desktop&loggedIn=0&form=v1'),
      // From before the form version was recorded: counted with no filter, but in neither version.
      pageView('s3', '/post/category?from=header_desktop&loggedIn=0'),
    ];
    const count = async (variant?: 'v1' | 'v2') => {
      const { service } = makeService({ pageView: { findMany: jest.fn().mockResolvedValue(pageViews) } });
      const result = await service.getPostFunnel({ variant });
      return result.steps.find((s) => s.path === '/post/category')?.sessions;
    };
    expect(await count()).toBe(3);
    expect(await count('v2')).toBe(1);
    expect(await count('v1')).toBe(1);
  });

  it('combines the country and platform filters', async () => {
    const { service } = makeService({
      pageView: {
        findMany: jest.fn().mockResolvedValue([
          pageView('s1', '/post/category?from=header_desktop&loggedIn=0'),
          pageView('s2', '/post/category?from=header_desktop&loggedIn=0'),
        ]),
      },
      visit: {
        findMany: jest.fn().mockResolvedValue([
          { sessionId: 's1', deviceType: 'mobile_app', ipCountry: 'India' },
          { sessionId: 's2', deviceType: 'desktop', ipCountry: 'India' },
        ]),
      },
    });
    const result = await service.getPostFunnel({ country: 'india', platform: 'app' });
    expect(result.steps.find((s) => s.path === '/post/category')?.sessions).toBe(1);
  });
});

describe('AdminService.getPostDetailsBlockers', () => {
  // The three reads (field events, Details views, Preview views) are told apart by the path they ask for.
  function makeWithViews(details: { sessionId: string; path: string }[], previews: { sessionId: string }[]) {
    return makeService({
      pageView: {
        findMany: jest.fn().mockImplementation(({ where }: { where: { path: { startsWith: string } } }) => {
          const prefix = where.path.startsWith;
          if (prefix === '/post/details') return Promise.resolve(details);
          if (prefix === '/post/preview') return Promise.resolve(previews);
          return Promise.resolve([]);
        }),
      },
    });
  }

  it('counts every session at Details and Preview with no filter', async () => {
    const { service } = makeWithViews(
      [
        { sessionId: 's1', path: '/post/details?from=direct&loggedIn=0&form=v2' },
        { sessionId: 's2', path: '/post/details?from=direct&loggedIn=0&form=v1' },
        { sessionId: 's3', path: '/post/details?from=direct&loggedIn=0' },
      ],
      [{ sessionId: 's1' }, { sessionId: 's2' }],
    );
    const result = await service.getPostDetailsBlockers({});
    expect(result.sessionsAtDetails).toBe(3);
    expect(result.sessionsAtPreview).toBe(2);
  });

  it('filters by Details form version, leaving out sessions that never recorded one', async () => {
    const details = [
      { sessionId: 's1', path: '/post/details?from=direct&loggedIn=0&form=v2' },
      { sessionId: 's2', path: '/post/details?from=direct&loggedIn=0&form=v1' },
      { sessionId: 's3', path: '/post/details?from=direct&loggedIn=0' },
    ];
    const previews = [{ sessionId: 's1' }, { sessionId: 's2' }, { sessionId: 's3' }];
    const v2 = await makeWithViews(details, previews).service.getPostDetailsBlockers({ variant: 'v2' });
    expect([v2.sessionsAtDetails, v2.sessionsAtPreview]).toEqual([1, 1]);
    const v1 = await makeWithViews(details, previews).service.getPostDetailsBlockers({ variant: 'v1' });
    expect([v1.sessionsAtDetails, v1.sessionsAtPreview]).toEqual([1, 1]);
  });

  describe('first screen', () => {
    const NOW = new Date('2026-12-28T12:00:00Z');
    beforeEach(() => jest.useFakeTimers({ now: NOW }));
    afterEach(() => jest.useRealTimers());

    function makeFirstScreen() {
      const view = (sessionId: string, form = 'v2') => ({ sessionId, path: `/post/category?from=direct&loggedIn=0&form=${form}` });
      const rows: Record<string, { sessionId: string; path: string }[]> = {
        '/post/category': [view('tapped'), view('left'), view('left-guided', 'guided'), view('no-tap-on'), view('app')],
        '/post/details': [{ sessionId: 'no-tap-on', path: '/post/details?form=v2' }],
        '/post/preview': [],
        '/post/field': [
          { sessionId: 'tapped', path: '/post/field?event=start_tap&field=intent%3Arent&ms=10' },
          { sessionId: 'left', path: '/post/field?event=start_exit&ms=10' },
        ],
      };
      const findMany = jest.fn().mockImplementation(({ where }: { where: { path: { startsWith: string } } }) =>
        Promise.resolve(rows[where.path.startsWith] ?? []),
      );
      const { service } = makeService({
        pageView: { findMany },
        visit: { findMany: jest.fn().mockResolvedValue([{ sessionId: 'app', deviceType: 'mobile_app', ipCountry: 'India' }]) },
      });
      const seenWhere = () =>
        (findMany.mock.calls as [{ where: { path: { startsWith: string }; createdAt: { gte: Date; lte: Date } } }][])
          .map(([arg]) => arg.where)
          .find((w) => w.path.startsWith === '/post/category');
      return { service, seenWhere };
    }

    it('splits website visits by tapped, went on, and tapped nothing, leaving out the app', async () => {
      const { service } = makeFirstScreen();
      const { startSeen } = await service.getPostDetailsBlockers({});
      expect(startSeen).toEqual({ sessions: 4, tapped: 1, wentOnWithoutTap: 1, nothingTapped: 2 });
    });

    it('reads the form version from the first screen itself', async () => {
      const { startSeen } = await makeFirstScreen().service.getPostDetailsBlockers({ variant: 'guided' });
      expect(startSeen).toEqual({ sessions: 1, tapped: 0, wentOnWithoutTap: 0, nothingTapped: 1 });
    });

    it('starts when taps were first recorded and stops half an hour ago', async () => {
      const { service, seenWhere } = makeFirstScreen();
      await service.getPostDetailsBlockers({ from: '2026-12-01T00:00:00Z', to: '2026-12-31T00:00:00Z' });
      expect(seenWhere()?.createdAt).toEqual({ gte: new Date('2026-12-23T02:19:00Z'), lte: new Date('2026-12-28T11:30:00Z') });
    });

    it('gives no count for the app, which records no taps', async () => {
      const { service, seenWhere } = makeFirstScreen();
      expect((await service.getPostDetailsBlockers({ platform: 'app' })).startSeen).toBeNull();
      expect(seenWhere()).toBeUndefined();
    });
  });
});

describe('AdminService.getListingNotificationHistory', () => {
  it('returns the listing notification rows with their actual recipient and delivery status', async () => {
    const deliveryStatusAt = new Date('2026-10-11T06:30:00Z');
    const { service, prisma } = makeService({
      listingNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            kind: 'pending_checkout_reminder',
            channel: 'whatsapp',
            sentAt: new Date('2026-10-11T06:00:00Z'),
            deliveryStatus: 'delivered',
            deliveryStatusAt,
            listing: {
              id: 'listing1',
              title: 'Nice flat',
              owner: {
                id: 'owner1',
                name: 'Ravi',
                phone: '+919876543210',
                email: 'ravi@example.com',
              },
            },
            user: null,
          },
          {
            kind: 'saved_search_match',
            channel: 'email',
            sentAt: new Date('2026-10-11T05:00:00Z'),
            deliveryStatus: null,
            deliveryStatusAt: null,
            listing: {
              id: 'listing1',
              title: 'Nice flat',
              owner: {
                id: 'owner1',
                name: 'Ravi',
                phone: '+919876543210',
                email: 'ravi@example.com',
              },
            },
            user: {
              id: 'seeker1',
              name: 'Seeker',
              phone: null,
              email: 'seeker@example.com',
            },
          },
        ]),
      },
    });

    const result = await service.getListingNotificationHistory('listing1');

    expect(result).toEqual([
      {
        kind: 'pending_checkout_reminder',
        channel: 'whatsapp',
        sentAt: new Date('2026-10-11T06:00:00Z').toISOString(),
        userId: 'owner1',
        userName: 'Ravi',
        userPhone: '+919876543210',
        userEmail: 'ravi@example.com',
        listingId: 'listing1',
        listingTitle: 'Nice flat',
        deliveryStatus: 'delivered',
        deliveryStatusAt: deliveryStatusAt.toISOString(),
      },
      {
        kind: 'saved_search_match',
        channel: 'email',
        sentAt: new Date('2026-10-11T05:00:00Z').toISOString(),
        userId: 'seeker1',
        userName: 'Seeker',
        userPhone: null,
        userEmail: 'seeker@example.com',
        listingId: 'listing1',
        listingTitle: 'Nice flat',
        deliveryStatus: null,
        deliveryStatusAt: null,
      },
    ]);
    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(prisma.listingNotificationLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { listingId: 'listing1' },
        orderBy: { sentAt: 'desc' },
      }),
    );
  });
});

describe('AdminService.getNotificationOverview', () => {
  const listingRow = (over: Record<string, unknown>) => ({
    kind: 'boost_promo',
    channel: 'email',
    sentAt: new Date('2026-10-10T04:00:00Z'),
    userId: null,
    providerMessageId: null,
    deliveryStatus: null,
    deliveryStatusAt: null,
    listing: { ownerId: 'owner1' },
    ...over,
  });

  it('buckets both tables by the market calendar day and channel, newest day first', async () => {
    const { service } = makeService({
      listingNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          // 2026-10-09T19:00Z + 5:30 = 2026-10-10 local
          listingRow({ sentAt: new Date('2026-10-09T19:00:00Z') }),
          listingRow({ sentAt: new Date('2026-10-09T20:00:00Z'), channel: 'whatsapp', deliveryStatus: 'read' }),
        ]),
      },
      userNotificationLog: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ kind: 'welcome', channel: 'email', sentAt: new Date('2026-10-08T10:00:00Z'), userId: 'u2' }]),
      },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'owner1', name: 'Ravi', phone: null, email: 'ravi@example.com' }]) },
    });

    const result = await service.getNotificationOverview({});

    expect(result.days.map((d) => [d.date, d.total, d.email, d.whatsapp, d.read])).toEqual([
      ['2026-10-10', 2, 1, 1, 1],
      ['2026-10-08', 1, 1, 0, 0],
    ]);
    expect(result.topRecipients[0]).toEqual({
      userId: 'owner1',
      total: 2,
      promotions: 2,
      userName: 'Ravi',
      userPhone: null,
      userEmail: 'ravi@example.com',
    });
    expect(result.people).toBe(2);
  });

  it('counts an opened in-app message as read', async () => {
    const { service } = makeService({
      listingNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          listingRow({ channel: 'in_app', providerMessageId: 'm1' }),
          listingRow({ channel: 'in_app', providerMessageId: 'm2' }),
        ]),
      },
      userNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
      message: { findMany: jest.fn().mockResolvedValue([{ id: 'm1', readAt: new Date(), deletedAt: null }]) },
      user: { findMany: jest.fn().mockResolvedValue([]) },
    });
    const { totals } = await service.getNotificationOverview({});
    expect(totals).toMatchObject({ total: 2, inApp: 2, trackable: 2, read: 1 });
  });

  it('never credits the listing owner with a saved-search alert whose seeker was not recorded', async () => {
    const { service } = makeService({
      listingNotificationLog: { findMany: jest.fn().mockResolvedValue([listingRow({ kind: 'saved_search_match' })]) },
      userNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
    });
    const result = await service.getNotificationOverview({});
    expect(result.totals.total).toBe(1);
    expect(result.people).toBe(0);
  });

  it('filters by date, channel and recipient in the query, matching a direct userId or the listing owner', async () => {
    const listingFind = jest.fn().mockResolvedValue([]);
    const userFind = jest.fn().mockResolvedValue([]);
    const { service } = makeService({
      listingNotificationLog: { findMany: listingFind },
      userNotificationLog: { findMany: userFind },
    });

    await service.getNotificationOverview({
      from: '2026-10-01T00:00:00+05:30',
      to: '2026-10-02T00:00:00+05:30',
      channel: 'whatsapp',
      userId: 'user1',
    });

    const where = {
      sentAt: { gte: new Date('2026-10-01T00:00:00+05:30'), lte: new Date('2026-10-02T00:00:00+05:30') },
      channel: 'whatsapp',
    };
    expect(listingFind).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ...where, OR: [{ userId: 'user1' }, { listing: { ownerId: 'user1' } }] } }),
    );
    expect(userFind).toHaveBeenCalledWith(expect.objectContaining({ where: { ...where, userId: 'user1' } }));
  });
});

describe('AdminService.getNotificationDayDetail', () => {
  it('resolves owner identity through Listing for ListingNotificationLog rows', async () => {
    const { service, prisma } = makeService({
      listingNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            kind: 'listing_posted_reminder',
            channel: 'email',
            sentAt: new Date('2026-10-10T04:00:00Z'),
            listing: {
              id: 'listing1',
              title: 'Nice flat',
              owner: {
                id: 'owner1',
                name: 'Ravi',
                phone: null,
                email: 'ravi@example.com',
              },
            },
          },
        ]),
      },
      userNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
    });

    const result = await service.getNotificationDayDetail('2026-10-10');

    expect(result).toEqual([
      {
        kind: 'listing_posted_reminder',
        channel: 'email',
        sentAt: new Date('2026-10-10T04:00:00Z').toISOString(),
        userId: 'owner1',
        userName: 'Ravi',
        userPhone: null,
        userEmail: 'ravi@example.com',
        listingId: 'listing1',
        listingTitle: 'Nice flat',
        deliveryStatus: null,
        deliveryStatusAt: null,
      },
    ]);
    // See the disable-comment note above for why this is a false positive on this model.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(prisma.listingNotificationLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          sentAt: {
            gte: new Date('2026-10-10T00:00:00+05:30'),
            lt: new Date('2026-10-11T00:00:00+05:30'),
          },
        },
      }),
    );
  });

  it('resolves saved_search_match rows through the matched seeker, not the listing owner', async () => {
    const { service } = makeService({
      listingNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            kind: 'saved_search_match',
            channel: 'email',
            sentAt: new Date('2026-10-10T04:00:00Z'),
            listing: {
              id: 'listing1',
              title: 'Nice flat',
              owner: {
                id: 'owner1',
                name: 'Owner',
                phone: null,
                email: 'owner@example.com',
              },
            },
            user: {
              id: 'seeker1',
              name: 'Seeker',
              phone: null,
              email: 'seeker@example.com',
            },
          },
        ]),
      },
      userNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
    });

    const result = await service.getNotificationDayDetail('2026-10-10');

    expect(result).toEqual([
      {
        kind: 'saved_search_match',
        channel: 'email',
        sentAt: new Date('2026-10-10T04:00:00Z').toISOString(),
        userId: 'seeker1',
        userName: 'Seeker',
        userPhone: null,
        userEmail: 'seeker@example.com',
        listingId: 'listing1',
        listingTitle: 'Nice flat',
        deliveryStatus: null,
        deliveryStatusAt: null,
      },
    ]);
  });

  it('shows no recipient (not the listing owner) for a saved_search_match row logged before userId existed', async () => {
    const { service } = makeService({
      listingNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            kind: 'saved_search_match',
            channel: 'email',
            sentAt: new Date('2026-10-10T04:00:00Z'),
            listing: {
              id: 'listing1',
              title: 'Nice flat',
              owner: {
                id: 'owner1',
                name: 'Owner',
                phone: null,
                email: 'owner@example.com',
              },
            },
            user: null,
          },
        ]),
      },
      userNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
    });

    const result = await service.getNotificationDayDetail('2026-10-10');

    expect(result).toEqual([
      {
        kind: 'saved_search_match',
        channel: 'email',
        sentAt: new Date('2026-10-10T04:00:00Z').toISOString(),
        userId: null,
        userName: null,
        userPhone: null,
        userEmail: null,
        listingId: 'listing1',
        listingTitle: 'Nice flat',
        deliveryStatus: null,
        deliveryStatusAt: null,
      },
    ]);
  });

  it('carries no listingId/listingTitle for UserNotificationLog rows', async () => {
    const { service } = makeService({
      listingNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
      userNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            kind: 'daily_activity_digest',
            channel: 'push',
            sentAt: new Date('2026-10-10T03:00:00Z'),
            user: {
              id: 'owner2',
              name: 'Priya',
              phone: '+919876543210',
              email: null,
            },
          },
        ]),
      },
    });

    const result = await service.getNotificationDayDetail('2026-10-10');

    expect(result).toEqual([
      {
        kind: 'daily_activity_digest',
        channel: 'push',
        sentAt: new Date('2026-10-10T03:00:00Z').toISOString(),
        userId: 'owner2',
        userName: 'Priya',
        userPhone: '+919876543210',
        userEmail: null,
      },
    ]);
  });

  it('sorts combined results newest first', async () => {
    const { service } = makeService({
      listingNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            kind: 'listing_posted_reminder',
            channel: 'email',
            sentAt: new Date('2026-10-10T03:00:00Z'),
            listing: {
              id: 'l1',
              title: 'A',
              owner: { id: 'o1', name: null, phone: null, email: null },
            },
          },
        ]),
      },
      userNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            kind: 'daily_activity_digest',
            channel: 'push',
            sentAt: new Date('2026-10-10T05:00:00Z'),
            user: { id: 'o2', name: null, phone: null, email: null },
          },
        ]),
      },
    });

    const result = await service.getNotificationDayDetail('2026-10-10');
    expect(result.map((r) => r.userId)).toEqual(['o2', 'o1']);
  });

  it('adds channel/kind to the day window, and an OR of direct userId/listing owner for ListingNotificationLog', async () => {
    const { service, prisma } = makeService({
      listingNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
      userNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
    });

    await service.getNotificationDayDetail('2026-10-10', {
      channel: 'email',
      kind: 'listing_posted_reminder',
      userId: 'user1',
    });

    const dayWindow = {
      sentAt: {
        gte: new Date('2026-10-10T00:00:00+05:30'),
        lt: new Date('2026-10-11T00:00:00+05:30'),
      },
      channel: 'email',
      kind: 'listing_posted_reminder',
    };
    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(prisma.listingNotificationLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ...dayWindow,
          OR: [{ userId: 'user1' }, { listing: { ownerId: 'user1' } }],
        },
      }),
    );
    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(prisma.userNotificationLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ...dayWindow, userId: 'user1' } }),
    );
  });
});

describe('AdminService.getNotificationKinds', () => {
  it('merges distinct kinds from both tables into one sorted, deduplicated list', async () => {
    const { service } = makeService({
      listingNotificationLog: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { kind: 'posted' },
            { kind: 'listing_posted_reminder' },
          ]),
      },
      userNotificationLog: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ kind: 'welcome' }, { kind: 'posted' }]),
      },
    });

    const result = await service.getNotificationKinds();

    expect(result).toEqual(['listing_posted_reminder', 'posted', 'welcome']);
  });
});

describe('AdminService in-app message logging', () => {
  const owner = { id: 'owner1', name: 'Ravi', phone: null, email: null };
  const row = (messageId: string, sentAt: string) => ({
    kind: 'boost_promo',
    channel: 'in_app',
    sentAt: new Date(sentAt),
    providerMessageId: messageId,
    deliveryStatus: null,
    deliveryStatusAt: null,
    listing: { id: 'listing1', title: 'Nice flat', owner },
    user: null,
  });

  it('filters a day by category, drops the follow-up marker rows and shows the opening of an in-app message', async () => {
    const { service } = makeService({
      listingNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          row('m1', '2026-10-10T04:00:00Z'),
          { ...row('', '2026-10-10T04:00:01Z'), kind: 'boost_followup_1d', providerMessageId: null },
          { ...row('', '2026-10-10T05:00:00Z'), kind: 'posted', channel: 'email', providerMessageId: null },
        ]),
      },
      userNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
      message: {
        findMany: jest.fn().mockResolvedValue([{ id: 'm1', readAt: null, deletedAt: null, body: 'Get more calls\n\non your ad' }]),
      },
    });
    const entries = await service.getNotificationDayDetail('2026-10-10', { category: 'promotion' });
    expect(entries.map((e) => [e.kind, e.messagePreview])).toEqual([['boost_promo', 'Get more calls on your ad']]);
  });

  it('reports each in-app message as read (with the time), delivered or deleted', async () => {
    const readAt = new Date('2026-10-10T09:15:00Z');
    const deletedAt = new Date('2026-10-10T10:00:00Z');
    const { service } = makeService({
      listingNotificationLog: {
        findMany: jest.fn().mockResolvedValue([
          row('m-read', '2026-10-10T04:00:00Z'),
          row('m-unread', '2026-10-10T05:00:00Z'),
          row('m-deleted', '2026-10-10T06:00:00Z'),
        ]),
      },
      userNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
      message: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'm-read', readAt, deletedAt: null },
          { id: 'm-unread', readAt: null, deletedAt: null },
          { id: 'm-deleted', readAt: null, deletedAt },
        ]),
      },
    });

    const result = await service.getNotificationDayDetail('2026-10-10');
    const byStatus = Object.fromEntries(result.map((e) => [e.deliveryStatus, e.deliveryStatusAt]));
    expect(byStatus).toEqual({
      read: readAt.toISOString(),
      delivered: null,
      deleted: deletedAt.toISOString(),
    });
  });

  it('does not touch the messages table when the day has no in-app sends', async () => {
    const findMany = jest.fn();
    const { service } = makeService({
      listingNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
      userNotificationLog: { findMany: jest.fn().mockResolvedValue([]) },
      message: { findMany },
    });
    await service.getNotificationDayDetail('2026-10-10');
    expect(findMany).not.toHaveBeenCalled();
  });
});

describe('AdminService.listPayments provider', () => {
  const row = (provider: 'razorpay' | 'apple') => ({
    id: `p-${provider}`,
    purpose: 'listing_boost',
    amount: 19900,
    currency: 'INR',
    status: 'paid',
    provider,
    createdAt: new Date('2026-11-24T06:13:00Z'),
    paidAt: new Date('2026-11-24T06:13:00Z'),
    userId: 'u1',
    user: { name: 'Test User', phone: '+919876543210', email: null },
    listingId: null,
    listing: null,
    boostDays: 7,
    boostIncludesInstantAlerts: false,
    subscriptionMonths: null,
    agentProUnits: null,
    creditPackSize: null,
    discountCode: null,
    source: null,
    listingBoost: null,
    listingInstantAlert: null,
    subscription: null,
    contactRevealCreditBatch: null,
  });

  it('returns each payment with the provider that took the money', async () => {
    const findMany = jest.fn().mockResolvedValue([row('apple'), row('razorpay')]);
    const { service } = makeService({ payment: { findMany, count: jest.fn().mockResolvedValue(2), groupBy: jest.fn().mockResolvedValue([]) } });

    const page = await service.listPayments({ limit: 25 } as never);

    expect(page.items.map((p) => p.provider)).toEqual(['apple', 'razorpay']);
  });

  it('filters by provider only when one is asked for', async () => {
    const findMany = jest.fn().mockResolvedValue([row('apple')]);
    const count = jest.fn().mockResolvedValue(1);
    const { service } = makeService({ payment: { findMany, count, groupBy: jest.fn().mockResolvedValue([]) } });

    await service.listPayments({ provider: 'apple', limit: 25 } as never);
    expect(findMany.mock.calls[0][0].where).toMatchObject({ provider: 'apple' });
    expect(count.mock.calls[0][0].where).toMatchObject({ provider: 'apple' });

    await service.listPayments({ limit: 25 } as never);
    expect(findMany.mock.calls[1][0].where).not.toHaveProperty('provider');
  });

  it('totals paid sales over everything matching the filters, not just the page', async () => {
    const groupBy = jest.fn().mockResolvedValue([{ currency: 'INR', _count: { _all: 40 }, _sum: { amount: 796000 } }]);
    const { service } = makeService({
      payment: { findMany: jest.fn().mockResolvedValue([row('razorpay')]), count: jest.fn().mockResolvedValue(55), groupBy },
    });

    const page = await service.listPayments({ status: 'failed', provider: 'razorpay', limit: 25 } as never);

    expect(page.sales).toEqual([{ currency: 'INR', count: 40, amount: 796000 }]);
    // The status filter is kept alongside `paid`, so filtering to Failed can't report paid sales.
    expect(groupBy.mock.calls[0][0].where).toEqual({
      AND: [{ status: 'failed', provider: 'razorpay' }, { status: 'paid', amount: { gt: 0 } }],
    });
    expect(groupBy.mock.calls[0][0]).not.toHaveProperty('take');
  });
});
