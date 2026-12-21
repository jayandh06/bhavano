import { BadRequestException } from '@nestjs/common';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import {
  OutreachService,
  renderTemplate,
  guessGender,
  findLocalPhotos,
  buildContactOrderBy,
} from './outreach.service';
import { PrismaService } from '../prisma/prisma.service';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY_MS);

function makeService() {
  const prisma = {
    outreachContact: { findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    user: { findUniqueOrThrow: jest.fn() },
    outreachCampaign: { findUnique: jest.fn(), update: jest.fn() },
    campaignSend: { groupBy: jest.fn().mockResolvedValue([]), findMany: jest.fn().mockResolvedValue([]), updateMany: jest.fn() },
    suppressionEntry: { findMany: jest.fn().mockResolvedValue([]), createMany: jest.fn().mockResolvedValue({ count: 0 }) },
    listingNotificationLog: { create: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    placesFetchLog: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    $transaction: jest.fn(),
  } as unknown as PrismaService;

  const config = { get: jest.fn() } as unknown as import('@nestjs/config').ConfigService;
  const msg91 = {
    sendListingVerificationRequest: jest.fn(),
  } as unknown as import('../notifications/providers/msg91.provider').Msg91Provider;
  const emailProvider = {
    send: jest.fn(),
    outreachConfigured: true,
  } as unknown as import('../notifications/providers/email.provider').EmailProvider;
  const listingsService = {
    create: jest.fn(),
  } as unknown as import('../listings/listings.service').ListingsService;
  const storage = {
    putObject: jest.fn(),
  } as unknown as import('../storage/r2-storage.service').R2StorageService;

  return {
    service: new OutreachService(prisma, config, msg91, emailProvider, listingsService, storage),
    prisma,
    config,
    msg91,
    emailProvider,
    listingsService,
    storage,
  };
}

function contact(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c1',
    name: 'Acme Realty',
    phoneE164: '+919876543210',
    email: null,
    consentState: 'none',
    lastContactedAt: null,
    status: 'new',
    businessCategory: 'real_estate_agency',
    ...overrides,
  };
}

const campaign = {
  audienceFilter: {},
  channel: 'sms' as const,
  minDaysBetweenSends: 14,
  maxSendsPerRun: 200,
};

describe('OutreachService.resolveEligible — who actually gets messaged', () => {
  it('includes a fresh, consenting, reachable contact', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue([contact()]);

    const result = await service.resolveEligible(campaign);

    expect(result.contacts).toHaveLength(1);
    expect(result.audienceSize).toBe(1);
  });

  it('excludes an opted-out contact even when nothing is on the suppression list', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue([
      contact({ consentState: 'opted_out' }),
    ]);

    const result = await service.resolveEligible(campaign);

    expect(result.contacts).toHaveLength(0);
    expect(result.suppressedCount).toBe(1);
  });

  it('excludes a contact whose number is on the suppression list, even if the row itself looks fine', async () => {
    // This is the re-import case: the contact row was recreated by a later scrape with a clean
    // consentState, but the suppression entry outlived it.
    const { service, prisma } = makeService();
    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue([contact()]);
    (prisma.suppressionEntry.findMany as jest.Mock).mockResolvedValue([{ value: '+919876543210' }]);

    const result = await service.resolveEligible(campaign);

    expect(result.contacts).toHaveLength(0);
    expect(result.suppressedCount).toBe(1);
  });

  it('excludes someone contacted inside the campaign cadence, and includes them once it has passed', async () => {
    const { service, prisma } = makeService();

    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue([
      contact({ lastContactedAt: daysAgo(3) }),
    ]);
    const recent = await service.resolveEligible(campaign);
    expect(recent.contacts).toHaveLength(0);
    expect(recent.recentlyContactedCount).toBe(1);

    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue([
      contact({ lastContactedAt: daysAgo(30) }),
    ]);
    const stale = await service.resolveEligible(campaign);
    expect(stale.contacts).toHaveLength(1);
  });

  it('skips contacts with no address for the campaign channel', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue([
      contact({ phoneE164: null, email: 'a@b.com' }),
    ]);

    const sms = await service.resolveEligible({ ...campaign, channel: 'sms' });
    expect(sms.contacts).toHaveLength(0);

    const email = await service.resolveEligible({ ...campaign, channel: 'email' });
    expect(email.contacts).toHaveLength(1);
  });

  it('caps a run at maxSendsPerRun', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => contact({ id: `c${i}`, phoneE164: `+91987654321${i}` })),
    );

    const result = await service.resolveEligible({ ...campaign, maxSendsPerRun: 3 });

    expect(result.contacts).toHaveLength(3);
    expect(result.audienceSize).toBe(10);
  });
});

describe('OutreachService.updateCampaign — activation guards', () => {
  const existing = {
    id: 'k1',
    channel: 'sms',
    bodyTemplate: 'Hi {{name}}, list with Bhavano. Reply STOP to opt out.',
    dltTemplateId: 'DLT123',
    audienceFilter: { tags: ['portal-agent'] },
  };

  function setup(overrides: Record<string, unknown> = {}) {
    const ctx = makeService();
    (ctx.prisma.outreachCampaign.findUnique as jest.Mock).mockResolvedValue({ ...existing, ...overrides });
    (ctx.prisma.outreachCampaign.update as jest.Mock).mockResolvedValue({
      ...existing,
      ...overrides,
      audienceFilter: {},
      createdAt: new Date(),
      scheduledAt: null,
      lastRunAt: null,
      subject: null,
      status: 'scheduled',
      maxSendsPerRun: 200,
      minDaysBetweenSends: 14,
      dryRun: true,
      name: 'k',
    });
    return ctx;
  }

  it('refuses to activate an SMS campaign without a DLT template', async () => {
    const { service } = setup({ dltTemplateId: null });
    await expect(service.updateCampaign('k1', { status: 'scheduled' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuses to activate a body with no opt-out instruction', async () => {
    const { service } = setup({ bodyTemplate: 'Hi {{name}}, list with Bhavano today!' });
    await expect(service.updateCampaign('k1', { status: 'scheduled' })).rejects.toThrow(/opt out/i);
  });

  it('refuses to activate a campaign whose audience is empty (every contact)', async () => {
    const { service } = setup({ audienceFilter: {} });
    await expect(service.updateCampaign('k1', { status: 'scheduled' })).rejects.toThrow(/audience/i);
  });

  it('accepts an audience supplied in the same update', async () => {
    const { service } = setup({ audienceFilter: {} });
    await expect(
      service.updateCampaign('k1', { status: 'scheduled', audienceFilter: { cityIds: ['c1'] } }),
    ).resolves.toBeDefined();
  });

  it('allows a compliant campaign to activate', async () => {
    const { service } = setup();
    await expect(service.updateCampaign('k1', { status: 'scheduled' })).resolves.toBeDefined();
  });

  it('clears lastRunAt when a dry-run campaign is switched to live', async () => {
    const { service, prisma } = setup({ dryRun: true });
    await service.updateCampaign('k1', { dryRun: false });
    expect((prisma.outreachCampaign.update as jest.Mock).mock.calls[0][0].data.lastRunAt).toBeNull();
  });

  it('leaves lastRunAt alone for any other edit', async () => {
    const { service, prisma } = setup({ dryRun: true });
    await service.updateCampaign('k1', { name: 'renamed' });
    expect((prisma.outreachCampaign.update as jest.Mock).mock.calls[0][0].data).not.toHaveProperty('lastRunAt');
  });

  it('does not apply the guards to an ordinary draft edit', async () => {
    const { service } = setup({ dltTemplateId: null, bodyTemplate: 'no opt out here' });
    await expect(service.updateCampaign('k1', { name: 'renamed' })).resolves.toBeDefined();
  });
});

describe('OutreachService.applyDeliveryReport', () => {
  const sends = [
    { id: 's1', providerRef: 'r1', contact: { phoneE164: '+919000000001' } },
    { id: 's2', providerRef: 'r2', contact: { phoneE164: '+919000000002' } },
    { id: 's3', providerRef: 'r3', contact: { phoneE164: '+919000000003' } },
    { id: 's4', providerRef: 'r4', contact: { phoneE164: '+919000000004' } },
  ];
  const rows = [
    { requestId: 'r1', status: 'Delivered', deliveredAt: '2026-10-15T10:54:04+05:30' },
    { requestId: 'r2', status: 'Failed', failureReason: '' }, // instant, no reason: DND-like
    { requestId: 'r3', status: 'Failed', failureReason: 'Absent Subscriber' }, // temporary
    { requestId: 'nope', status: 'Delivered' },
    { requestId: 'r4', status: 'Submitted' },
  ];

  function setup() {
    const ctx = makeService();
    (ctx.prisma.campaignSend.findMany as jest.Mock).mockResolvedValue(sends);
    (ctx.prisma.campaignSend as unknown as Record<string, jest.Mock>).update = jest.fn((args) => args);
    (ctx.prisma.suppressionEntry.createMany as jest.Mock).mockResolvedValue({ count: 1 });
    return ctx;
  }

  it('marks delivered and failed sends and counts unmatched and still-pending rows', async () => {
    const { service, prisma } = setup();

    const result = await service.applyDeliveryReport(rows);

    expect(result).toEqual({ matched: 4, unmatched: 1, delivered: 1, failed: 2, pending: 1, blocked: 0 });
    const updates = (prisma.campaignSend.update as unknown as jest.Mock).mock.calls.map((c) => c[0]);
    expect(updates).toHaveLength(3);
    expect(updates[0]).toMatchObject({ where: { id: 's1' }, data: { status: 'delivered' } });
    expect(updates[0].data.deliveredAt.toISOString()).toBe('2026-10-15T05:24:04.000Z');
    expect(updates[1]).toMatchObject({ where: { id: 's2' }, data: { status: 'failed' } });
    expect(updates[2]).toMatchObject({ where: { id: 's3' }, data: { status: 'failed', failureReason: 'Absent Subscriber' } });
  });

  it('never blocks anyone unless asked to', async () => {
    const { service, prisma } = setup();
    await service.applyDeliveryReport(rows);
    expect(prisma.suppressionEntry.createMany).not.toHaveBeenCalled();
  });

  it('when asked, blocks only the numbers that failed with no reason, never temporary failures', async () => {
    const { service, prisma } = setup();

    const result = await service.applyDeliveryReport(rows, true);

    expect(result.blocked).toBe(1);
    const data = (prisma.suppressionEntry.createMany as jest.Mock).mock.calls[0][0].data;
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ value: '+919000000002', channel: 'sms' });
    expect(data[0].reason).toMatch(/likely DND/);
    expect((prisma.suppressionEntry.createMany as jest.Mock).mock.calls[0][0].skipDuplicates).toBe(true);
  });
});

describe('OutreachService.resetCampaignRun', () => {
  function setup(campaign: Record<string, unknown> = {}) {
    const ctx = makeService();
    (ctx.prisma.outreachCampaign.findUnique as jest.Mock).mockResolvedValue({ id: 'k1', cadenceCron: null, ...campaign });
    (ctx.prisma.campaignSend.findMany as jest.Mock).mockResolvedValue([
      { contactId: 'c1' },
      { contactId: 'c2' },
      { contactId: 'c1' },
    ]);
    return ctx;
  }

  it('frees the slots of a one-shot run without deleting any send record', async () => {
    const { service, prisma } = setup();

    const result = await service.resetCampaignRun('k1');

    expect(result).toEqual({ reset: 2 }); // distinct contacts
    const calls = (prisma.campaignSend.updateMany as jest.Mock).mock.calls.map((c) => c[0]);
    expect(calls[0]).toMatchObject({
      where: { campaignId: 'k1', runKey: 'once', status: 'sent' },
      data: { status: 'failed', failureReason: expect.stringMatching(/undelivered/) },
    });
    expect(calls[0].data.runKey).toMatch(/^reset-/);
    expect((prisma.campaignSend as unknown as Record<string, unknown>).deleteMany).toBeUndefined();
  });

  it('puts contacts back to not-contacted and pauses the campaign (never schedules it)', async () => {
    const { service, prisma } = setup();

    await service.resetCampaignRun('k1');

    const contactCalls = (prisma.outreachContact.updateMany as jest.Mock).mock.calls.map((c) => c[0]);
    expect(contactCalls[0]).toMatchObject({
      where: { id: { in: ['c1', 'c2'] }, contactedCount: { lte: 1 } },
      data: { lastContactedAt: null, contactedCount: 0 },
    });
    expect(contactCalls[1]).toMatchObject({ data: { contactedCount: { decrement: 1 } } });
    expect((prisma.outreachCampaign.update as jest.Mock).mock.calls[0][0]).toMatchObject({
      data: { status: 'paused', lastRunAt: null },
    });
  });

  it('uses today as the run key for a recurring campaign', async () => {
    const { service, prisma } = setup({ cadenceCron: '0 10 * * *' });

    await service.resetCampaignRun('k1');

    const today = new Date().toISOString().slice(0, 10);
    expect((prisma.campaignSend.updateMany as jest.Mock).mock.calls[0][0].where.runKey).toBe(today);
  });

  it('rejects an unknown campaign', async () => {
    const { service, prisma } = setup();
    (prisma.outreachCampaign.findUnique as jest.Mock).mockResolvedValue(null);
    await expect(service.resetCampaignRun('nope')).rejects.toThrow(/not found/i);
  });
});

describe('renderTemplate', () => {
  it('substitutes known placeholders', () => {
    const out = renderTemplate('Hi {{name}} in {{city}} ({{category}})', contact() as never, 'Pune');
    expect(out).toBe('Hi Acme Realty in Pune (real_estate_agency)');
  });

  it('leaves an unknown placeholder visible rather than blanking it', () => {
    // A typo should be obvious in the preview, not silently produce a sentence missing a word.
    expect(renderTemplate('Hi {{frist_name}}', contact() as never, null)).toBe('Hi {{frist_name}}');
  });

  it('renders an empty string for a contact with no city', () => {
    expect(renderTemplate('Hi {{name}} in {{city}}', contact() as never, null)).toBe('Hi Acme Realty in ');
  });
});

describe('guessGender', () => {
  // Same cases already verified against export_outreach_contacts_for_listings.py's Python
  // version this mirrors — kept identical here so a future edit to either side that breaks
  // parity gets caught by whichever test suite runs.
  it.each([
    ['Sunrise Gents PG', ['men']],
    ['Green Boys Hostel', ['men']],
    ['Elite Ladies PG', ['women']],
    ['Happy Girls Hostel', ['women']],
    ['Metro Gents and Ladies PG', ['men', 'women']],
    ['Urban CoLiving Spaces', ['coed', 'men', 'women']],
    ['Downtown Co-Living PG', ['coed', 'men', 'women']],
    ['Cozy Co living Hub', ['coed', 'men', 'women']],
    ['Nova Colive PG', ['coed', 'men', 'women']],
    ["Women's Paradise PG", ['women']], // and "women" must not trip the men-keyword regex via substring
    ['Raksha Womens PG', ['women']],
    ["Sri Sai Women's PG", ['women']],
    ['Nakshatra Ladies Residency', ['women']],
    ['Mens PG', ['men']],
    ["Men's PG", ['men']],
    ['Men and Women PG', ['men', 'women']],
    ['Kongu Paying Guest for Ladies', ['women']],
    ['Regular PG near station', []],
    ['Amenities PG', []], // must not match "men" inside "Amenities"
  ])('%s -> %j', (name, expected) => {
    expect(guessGender(name)).toEqual(expected);
  });
});

describe('findLocalPhotos', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'bhavano-photos-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('returns [] when there is no googlePlaceId at all', async () => {
    expect(await findLocalPhotos(dir, null)).toEqual([]);
  });

  it('returns [] when the directory does not exist rather than throwing', async () => {
    expect(await findLocalPhotos(join(dir, 'missing'), 'place1')).toEqual([]);
  });

  it('matches only this place\'s files, sorted, capped at 6, ignoring unrelated files', async () => {
    const names = [
      'place1_2.jpg',
      'place1_0.jpg',
      'place1_1.jpg',
      'place2_0.jpg', // a different place — must not be picked up
      'place1_readme.txt', // right prefix, wrong extension
      'place1_3.jpg',
      'place1_4.jpg',
      'place1_5.jpg',
      'place1_6.jpg', // 7th match for place1 — should be dropped by the cap
    ];
    await Promise.all(names.map((name) => writeFile(join(dir, name), 'x')));

    const found = await findLocalPhotos(dir, 'place1');
    expect(found).toEqual(
      ['place1_0.jpg', 'place1_1.jpg', 'place1_2.jpg', 'place1_3.jpg', 'place1_4.jpg', 'place1_5.jpg'].map((n) =>
        join(dir, n),
      ),
    );
  });
});

describe('OutreachService.sendClaimVerification — ListingNotificationLog write', () => {
  function setup(overrides: {
    emailSent?: boolean;
    whatsappSent?: boolean;
    whatsappMessageId?: string | null;
  } = {}) {
    const { service, prisma, config, msg91, emailProvider } = makeService();
    (config.get as jest.Mock).mockImplementation((key: string) =>
      key === 'MSG91_MARKETING_ENABLED' ? 'true' : key === 'PUBLIC_SITE_URL' ? 'https://bhavano.com' : undefined,
    );
    (prisma.outreachContact.findUnique as jest.Mock).mockResolvedValue(
      contact({
        email: 'owner@example.com',
        phoneE164: '+919876543210',
        city: { name: 'Bengaluru' },
        area: { name: 'Koramangala' },
        claimedListing: { id: 'listing1', claimedAt: null },
      }),
    );
    (emailProvider.send as jest.Mock).mockResolvedValue(overrides.emailSent ?? true);
    (msg91.sendListingVerificationRequest as jest.Mock).mockResolvedValue({
      sent: overrides.whatsappSent ?? true,
      messageId: 'whatsappMessageId' in overrides ? overrides.whatsappMessageId : 'msg-123',
    });
    return { service, prisma, msg91, emailProvider };
  }

  it('sends the email as outreach, and skips it without a failed row when no outreach account is set', async () => {
    const on = setup();
    await on.service.sendClaimVerification('c1');
    expect((on.emailProvider.send as jest.Mock).mock.calls[0][3]).toMatchObject({ outreach: true });

    const off = setup();
    Object.assign(off.emailProvider, { outreachConfigured: false });
    await expect(off.service.sendClaimVerification('c1')).resolves.toEqual({ sent: true, channels: ['whatsapp'] });
    expect(off.emailProvider.send).not.toHaveBeenCalled();
    expect(off.prisma.listingNotificationLog.create).toHaveBeenCalledTimes(1);
  });

  it('logs one row per channel, both successful', async () => {
    const { service, prisma } = setup();
    const result = await service.sendClaimVerification('c1');
    expect(result).toEqual({ sent: true, channels: ['email', 'whatsapp'] });

    const calls = (prisma.listingNotificationLog.create as jest.Mock).mock.calls.map((c) => c[0].data);
    expect(calls).toContainEqual(
      expect.objectContaining({
        listingId: 'listing1',
        kind: 'claim_verification',
        channel: 'email',
        providerMessageId: null,
        deliveryStatus: null,
        deliveryStatusAt: null,
      }),
    );
    expect(calls).toContainEqual(
      expect.objectContaining({
        listingId: 'listing1',
        kind: 'claim_verification',
        channel: 'whatsapp',
        providerMessageId: 'msg-123',
        deliveryStatus: null,
        deliveryStatusAt: null,
      }),
    );
  });

  // Regression test: MSG91's claim-listing template (claim_listing_1 as of 2026-09-18) has its
  // dynamic button's base URL
  // registered as the bare domain (confirmed live against a real delivered message), not
  // ".../claim/" — a bare `${listingId}?via=whatsapp` suffix landed on the domain root instead
  // of the claim page ("page not found"), while the body's own separately-built plain-text link
  // worked fine. The suffix has to carry the "claim/" path itself to compensate.
  it('sends the WhatsApp button suffix with a claim/ prefix, compensating for the bare-domain button base', async () => {
    const { service, msg91 } = setup();
    await service.sendClaimVerification('c1');

    expect(msg91.sendListingVerificationRequest).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Object),
      'claim/listing1?via=whatsapp',
    );
  });

  it('marks a failed WhatsApp attempt as failed immediately, with no message id to correlate', async () => {
    const { service, prisma } = setup({ whatsappSent: false, whatsappMessageId: null });
    await service.sendClaimVerification('c1');

    const whatsappCall = (prisma.listingNotificationLog.create as jest.Mock).mock.calls
      .map((c) => c[0].data)
      .find((d) => d.channel === 'whatsapp');
    expect(whatsappCall).toMatchObject({ providerMessageId: null, deliveryStatus: 'failed' });
    expect(whatsappCall.deliveryStatusAt).toBeInstanceOf(Date);
  });

  it('marks a failed email attempt as failed too, distinguishable from a silent one', async () => {
    const { service, prisma } = setup({ emailSent: false });
    await service.sendClaimVerification('c1');

    const emailCall = (prisma.listingNotificationLog.create as jest.Mock).mock.calls
      .map((c) => c[0].data)
      .find((d) => d.channel === 'email');
    expect(emailCall).toMatchObject({ deliveryStatus: 'failed' });
  });
});

describe('OutreachService.listClaimVerificationSends', () => {
  it('returns [] for a contact with no linked listing at all', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findUnique as jest.Mock).mockResolvedValue({ claimedListing: null });
    await expect(service.listClaimVerificationSends('c1')).resolves.toEqual([]);
    expect(prisma.listingNotificationLog.findMany).not.toHaveBeenCalled();
  });

  it('maps rows for a contact that does have one', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findUnique as jest.Mock).mockResolvedValue({ claimedListing: { id: 'listing1' } });
    (prisma.listingNotificationLog.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'log1',
        channel: 'whatsapp',
        sentAt: new Date('2026-09-01T00:00:00Z'),
        providerMessageId: 'msg-123',
        deliveryStatus: 'delivered',
        deliveryStatusAt: new Date('2026-09-01T00:05:00Z'),
      },
    ]);
    await expect(service.listClaimVerificationSends('c1')).resolves.toEqual([
      {
        id: 'log1',
        channel: 'whatsapp',
        sentAt: '2026-09-01T00:00:00.000Z',
        providerMessageId: 'msg-123',
        deliveryStatus: 'delivered',
        deliveryStatusAt: '2026-09-01T00:05:00.000Z',
      },
    ]);
    expect(prisma.listingNotificationLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { listingId: 'listing1', kind: 'claim_verification' } }),
    );
  });
});

describe('OutreachService.listFetchedPairs / createPlacesFetchLog / updatePlacesFetchLogCounts — PlacesFetchLog', () => {
  it('matches by cityId when one was resolved, keyed by (areaId, category, queryPrefix)', async () => {
    const { service, prisma } = makeService();
    (prisma.placesFetchLog.findMany as jest.Mock).mockResolvedValue([
      { areaId: 'area1', businessCategory: 'pg', queryPrefix: 'Gents PG' },
    ]);
    const result = await service.listFetchedPairs('Bengaluru', 'city1');
    expect(result).toEqual([{ areaId: 'area1', businessCategory: 'pg', queryPrefix: 'Gents PG' }]);
    expect(prisma.placesFetchLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { cityId: 'city1' },
        distinct: ['areaId', 'businessCategory', 'queryPrefix'],
      }),
    );
  });

  it('falls back to citySearched (case-insensitive) when no cityId — an unseeded city', async () => {
    const { service, prisma } = makeService();
    await service.listFetchedPairs('Newtown', undefined);
    expect(prisma.placesFetchLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { cityId: null, citySearched: { equals: 'Newtown', mode: 'insensitive' } },
      }),
    );
  });

  it('creates a fetch-log row (no counts yet) and returns its id', async () => {
    const { service, prisma } = makeService();
    (prisma.placesFetchLog.create as jest.Mock).mockResolvedValue({ id: 'log1' });
    const result = await service.createPlacesFetchLog({
      citySearched: 'Bengaluru',
      cityId: 'city1',
      areaSearched: 'Koramangala',
      areaId: 'area1',
      businessCategory: 'pg',
      queryPrefix: 'PG accommodation',
      query: 'PG accommodation in Koramangala, Bengaluru',
      minRatingFilter: 3.5,
    });
    expect(result).toEqual({ id: 'log1' });
    expect(prisma.placesFetchLog.create).toHaveBeenCalledWith({
      data: {
        citySearched: 'Bengaluru',
        cityId: 'city1',
        areaSearched: 'Koramangala',
        areaId: 'area1',
        businessCategory: 'pg',
        queryPrefix: 'PG accommodation',
        query: 'PG accommodation in Koramangala, Bengaluru',
        minRatingFilter: 3.5,
      },
      select: { id: true },
    });
  });

  it('defaults optional fields to null rather than undefined', async () => {
    const { service, prisma } = makeService();
    (prisma.placesFetchLog.create as jest.Mock).mockResolvedValue({ id: 'log1' });
    await service.createPlacesFetchLog({
      citySearched: 'Newtown',
      businessCategory: 'pg',
      queryPrefix: 'PG accommodation',
      query: 'PG accommodation in Newtown',
    });
    expect(prisma.placesFetchLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        cityId: null,
        areaSearched: null,
        areaId: null,
        minRatingFilter: null,
      }),
      select: { id: true },
    });
  });

  it('patches an existing row with the real counts once known', async () => {
    const { service, prisma } = makeService();
    await service.updatePlacesFetchLogCounts('log1', { resultsFound: 20, resultsImported: 15 });
    expect(prisma.placesFetchLog.update).toHaveBeenCalledWith({
      where: { id: 'log1' },
      data: { resultsFound: 20, resultsImported: 15 },
    });
  });

  it('lists paginated, newest first, filtered by city/category when given', async () => {
    const { service, prisma } = makeService();
    (prisma.placesFetchLog.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'log1',
        citySearched: 'Bengaluru',
        cityId: 'city1',
        areaSearched: 'Koramangala',
        areaId: 'area1',
        businessCategory: 'pg',
        queryPrefix: 'Gents PG',
        query: 'Gents PG in Koramangala, Bengaluru',
        resultsFound: 20,
        resultsImported: 15,
        minRatingFilter: 3.5,
        fetchedAt: new Date('2026-09-01T00:00:00Z'),
      },
    ]);
    (prisma.placesFetchLog.count as jest.Mock).mockResolvedValue(1);

    const result = await service.listPlacesFetchLog({ limit: 25, cityId: 'city1', businessCategory: 'pg' });

    expect(result.total).toBe(1);
    expect(result.items).toEqual([
      {
        id: 'log1',
        citySearched: 'Bengaluru',
        cityId: 'city1',
        areaSearched: 'Koramangala',
        areaId: 'area1',
        businessCategory: 'pg',
        queryPrefix: 'Gents PG',
        query: 'Gents PG in Koramangala, Bengaluru',
        resultsFound: 20,
        resultsImported: 15,
        minRatingFilter: 3.5,
        fetchedAt: '2026-09-01T00:00:00.000Z',
      },
    ]);
    expect(prisma.placesFetchLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { cityId: 'city1', businessCategory: 'pg' },
        orderBy: [{ fetchedAt: 'desc' }, { id: 'asc' }],
      }),
    );
  });
});

describe('OutreachService.createListingFromContact — the businessStatus gate', () => {
  it('refuses a business Google reports as permanently closed', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findUnique as jest.Mock).mockResolvedValue(
      contact({ businessCategory: 'pg', cityId: 'city1', claimedListing: null, businessStatus: 'CLOSED_PERMANENTLY' }),
    );
    await expect(service.createListingFromContact('c1')).rejects.toThrow(/CLOSED_PERMANENTLY/);
  });

  it('refuses a business Google reports as temporarily closed', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findUnique as jest.Mock).mockResolvedValue(
      contact({ businessCategory: 'pg', cityId: 'city1', claimedListing: null, businessStatus: 'CLOSED_TEMPORARILY' }),
    );
    await expect(service.createListingFromContact('c1')).rejects.toThrow(/CLOSED_TEMPORARILY/);
  });

  it('does not block on a null businessStatus (unknown, not known-closed)', async () => {
    const { service, prisma, config } = makeService();
    (prisma.outreachContact.findUnique as jest.Mock).mockResolvedValue(
      contact({ businessCategory: 'pg', cityId: 'city1', claimedListing: null, businessStatus: null }),
    );
    (config.get as jest.Mock).mockReturnValue(undefined); // SCRAPED_PHOTOS_DIR unset
    // Gets past the businessStatus gate and fails at the next real check instead (not configured)
    // — proves null didn't trip the same refusal as an actual CLOSED_* status would.
    await expect(service.createListingFromContact('c1')).rejects.toThrow(/SCRAPED_PHOTOS_DIR/);
  });

  it('does not block an operational business either', async () => {
    const { service, prisma, config } = makeService();
    (prisma.outreachContact.findUnique as jest.Mock).mockResolvedValue(
      contact({ businessCategory: 'pg', cityId: 'city1', claimedListing: null, businessStatus: 'OPERATIONAL' }),
    );
    (config.get as jest.Mock).mockReturnValue(undefined);
    await expect(service.createListingFromContact('c1')).rejects.toThrow(/SCRAPED_PHOTOS_DIR/);
  });
});

describe('OutreachService.createListingFromContact — the full success path', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'bhavano-create-listing-'));
    // A real, tiny, decodable JPEG — uploadLocalPhotos calls computeDHash (sharp) on the actual
    // file bytes, so a dummy text file (fine for findLocalPhotos' own filename-only tests above)
    // would throw here. sharp can synthesize one directly, no fixture file needed.
    const jpeg = await sharp({ create: { width: 4, height: 4, channels: 3, background: 'red' } })
      .jpeg()
      .toBuffer();
    await writeFile(join(dir, 'place1_0.jpg'), jpeg);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('sends a price-on-request pg listing through with priceQualifier: onwards', async () => {
    const { service, prisma, config, storage, listingsService } = makeService();
    (prisma.outreachContact.findUnique as jest.Mock).mockResolvedValue(
      contact({
        businessCategory: 'pg',
        cityId: 'city1',
        areaId: 'area1',
        claimedListing: null,
        businessStatus: 'OPERATIONAL',
        googlePlaceId: 'place1',
        lat: 12.9,
        lng: 77.6,
      }),
    );
    (config.get as jest.Mock).mockReturnValue(dir);
    (prisma.user.findUniqueOrThrow as jest.Mock).mockResolvedValue({ id: 'owner1' });
    (storage.putObject as jest.Mock).mockResolvedValue(undefined);
    (listingsService.create as jest.Mock).mockResolvedValue({ id: 'listing1' });

    await service.createListingFromContact('c1');

    expect(listingsService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'pg',
        transactionType: 'rent',
        price: 0,
        priceQualifier: 'onwards',
      }),
      'owner1',
      undefined,
      undefined,
      true,
    );
  });

  it('defaults a coworking listing\'s basic amenities to available, not unknown', async () => {
    const { service, prisma, config, storage, listingsService } = makeService();
    (prisma.outreachContact.findUnique as jest.Mock).mockResolvedValue(
      contact({
        businessCategory: 'coworking',
        cityId: 'city1',
        areaId: 'area1',
        claimedListing: null,
        businessStatus: 'OPERATIONAL',
        googlePlaceId: 'place1',
        lat: 12.9,
        lng: 77.6,
      }),
    );
    (config.get as jest.Mock).mockReturnValue(dir);
    (prisma.user.findUniqueOrThrow as jest.Mock).mockResolvedValue({ id: 'owner1' });
    (storage.putObject as jest.Mock).mockResolvedValue(undefined);
    (listingsService.create as jest.Mock).mockResolvedValue({ id: 'listing1' });

    await service.createListingFromContact('c1');

    expect(listingsService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'coworking',
        attributes: {
          seatType: ['hot-desk', 'dedicated-desk'],
          twoWheelerParking: 'yes',
          fourWheelerParking: 'yes',
          internet: 'yes',
          printerAccess: 'yes',
          powerBackup: 'yes',
        },
      }),
      'owner1',
      undefined,
      undefined,
      true,
    );
  });
});

describe('buildContactOrderBy — the admin table\'s sortable Name/Rating/City/Listing/Notification/Consent headers', () => {
  it('defaults to newest-first when no sort is given', () => {
    expect(buildContactOrderBy(undefined)).toEqual([{ createdAt: 'desc' }, { id: 'asc' }]);
  });

  it('falls back to the default for an unrecognized field', () => {
    expect(buildContactOrderBy('notARealField')).toEqual([{ createdAt: 'desc' }, { id: 'asc' }]);
  });

  it('sorts by name ascending, and descending with a leading -', () => {
    expect(buildContactOrderBy('name')).toEqual([{ name: 'asc' }, { id: 'asc' }]);
    expect(buildContactOrderBy('-name')).toEqual([{ name: 'desc' }, { id: 'asc' }]);
  });

  it('sorts by rating ascending and descending', () => {
    expect(buildContactOrderBy('rating')).toEqual([{ googleRating: 'asc' }, { id: 'asc' }]);
    expect(buildContactOrderBy('-rating')).toEqual([{ googleRating: 'desc' }, { id: 'asc' }]);
  });

  it('sorts by the related City.name ascending and descending', () => {
    expect(buildContactOrderBy('city')).toEqual([{ city: { name: 'asc' } }, { id: 'asc' }]);
    expect(buildContactOrderBy('-city')).toEqual([{ city: { name: 'desc' } }, { id: 'asc' }]);
  });

  it('sorts by the claimed listing\'s claimedAt as the Listing-column proxy', () => {
    expect(buildContactOrderBy('listing')).toEqual([{ claimedListing: { claimedAt: 'asc' } }, { id: 'asc' }]);
    expect(buildContactOrderBy('-listing')).toEqual([{ claimedListing: { claimedAt: 'desc' } }, { id: 'asc' }]);
  });

  it('sorts by contactedCount as the Notification-column proxy', () => {
    expect(buildContactOrderBy('notification')).toEqual([{ contactedCount: 'asc' }, { id: 'asc' }]);
    expect(buildContactOrderBy('-notification')).toEqual([{ contactedCount: 'desc' }, { id: 'asc' }]);
  });

  it('sorts by consentState ascending and descending', () => {
    expect(buildContactOrderBy('consent')).toEqual([{ consentState: 'asc' }, { id: 'asc' }]);
    expect(buildContactOrderBy('-consent')).toEqual([{ consentState: 'desc' }, { id: 'asc' }]);
  });
});

describe('OutreachService.listContacts — admin filters', () => {
  async function whereUsedFor(overrides: Record<string, unknown>) {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue([contact({ createdAt: new Date() })]);
    (prisma.outreachContact.count as jest.Mock).mockResolvedValue(1);
    await service.listContacts({ limit: 25, ...overrides });
    return (prisma.outreachContact.findMany as jest.Mock).mock.calls[0][0].where;
  }

  it('filters by areaId', async () => {
    expect(await whereUsedFor({ areaId: 'area1' })).toMatchObject({ areaId: 'area1' });
  });

  it('filters by consentState', async () => {
    expect(await whereUsedFor({ consentState: 'explicit' })).toMatchObject({ consentState: 'explicit' });
  });

  it('hasListing=true means claimedListing is not null', async () => {
    expect(await whereUsedFor({ hasListing: 'true' })).toMatchObject({ claimedListing: { isNot: null } });
  });

  it('hasListing=false means no claimedListing at all', async () => {
    expect(await whereUsedFor({ hasListing: 'false' })).toMatchObject({ claimedListing: null });
  });

  it('notificationStatus=confirmed means claimedListing.claimSource is set', async () => {
    expect(await whereUsedFor({ notificationStatus: 'confirmed' })).toMatchObject({
      claimedListing: { claimSource: { not: null } },
    });
  });

  it('notificationStatus=sent means contacted but not yet confirmed via a claim', async () => {
    const where = await whereUsedFor({ notificationStatus: 'sent' });
    expect(where).toMatchObject({ contactedCount: { gt: 0 } });
    expect(where.NOT).toEqual({ claimedListing: { claimSource: { not: null } } });
  });

  it('notificationStatus=not_sent means contactedCount is exactly 0', async () => {
    expect(await whereUsedFor({ notificationStatus: 'not_sent' })).toMatchObject({ contactedCount: 0 });
  });

  it('passes sort through to orderBy via buildContactOrderBy', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue([contact({ createdAt: new Date() })]);
    (prisma.outreachContact.count as jest.Mock).mockResolvedValue(1);
    await service.listContacts({ limit: 25, sort: '-rating' });
    const orderBy = (prisma.outreachContact.findMany as jest.Mock).mock.calls[0][0].orderBy;
    expect(orderBy).toEqual([{ googleRating: 'desc' }, { id: 'asc' }]);
  });

  it('omits filters entirely when not provided, matching the pre-filter behavior', async () => {
    const where = await whereUsedFor({});
    expect(where).not.toHaveProperty('areaId');
    expect(where).not.toHaveProperty('consentState');
    expect(where).not.toHaveProperty('claimedListing');
    expect(where).not.toHaveProperty('contactedCount');
  });
});

describe('OutreachService.claimReminderAudience — who a second/third claim message goes to', () => {
  it('picks unclaimed, not-opted-out contacts messaged exactly reminderNumber - 1 times and quiet for N days', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue([{ id: 'c1', name: 'Sunrise PG' }]);
    (prisma.outreachContact.count as jest.Mock).mockResolvedValue(42);

    const result = await service.claimReminderAudience({
      cityId: 'blr',
      businessCategory: 'pg',
      reminderNumber: 3,
      minDaysSinceLast: 10,
      limit: 50,
    });

    expect(result).toEqual({ total: 42, items: [{ id: 'c1', name: 'Sunrise PG' }] });
    const call = (prisma.outreachContact.findMany as jest.Mock).mock.calls[0][0];
    expect(call.take).toBe(50);
    expect(call.where).toMatchObject({
      cityId: 'blr',
      businessCategory: 'pg',
      claimedListing: { is: { claimedAt: null } },
      contactedCount: 2,
    });
    expect(call.where.AND).toEqual(
      expect.arrayContaining([
        { consentState: { not: 'opted_out' } },
        { cityId: { not: null } },
        { areaId: { not: null } },
      ]),
    );
    // "Quiet for 10 days": never messaged, or last messaged at least 10 days ago.
    const quiet = call.where.AND.find((c: { OR?: unknown[] }) => c.OR?.some((o) => 'lastContactedAt' in (o as object)));
    const cutoff = (quiet.OR[1] as { lastContactedAt: { lte: Date } }).lastContactedAt.lte.getTime();
    expect(Math.abs(cutoff - (Date.now() - 10 * DAY_MS))).toBeLessThan(5_000);
    expect(quiet.OR[0]).toEqual({ lastContactedAt: null });
  });

  it('defaults to the second message, a week apart, 100 at a time', async () => {
    const { service, prisma } = makeService();
    (prisma.outreachContact.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.outreachContact.count as jest.Mock).mockResolvedValue(0);

    await service.claimReminderAudience({});

    const call = (prisma.outreachContact.findMany as jest.Mock).mock.calls[0][0];
    expect(call.take).toBe(100);
    expect(call.where.contactedCount).toBe(1);
  });
});
