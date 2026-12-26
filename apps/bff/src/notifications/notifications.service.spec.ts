import { NotificationsService } from './notifications.service';
import type { ConfigService } from '@nestjs/config';
import type { EmailProvider } from './providers/email.provider';
import type { WhatsappProvider } from './providers/whatsapp.provider';
import type { Msg91Provider } from './providers/msg91.provider';
import type { FacebookProvider } from './providers/facebook.provider';
import type { PrismaService } from '../prisma/prisma.service';
import type { PushService } from '../push/push.service';

/**
 * Which channel the Boost promotion goes out on, and what the WhatsApp half is handed.
 *
 * The rule worth pinning is that WhatsApp here goes through MSG91's `ad_boost_instant_alert` and
 * not the Meta-direct provider every other fallback in this file uses — that template has two
 * dynamic URL buttons and `WhatsappProvider.sendTemplate` speaks only one, so picking the wrong
 * provider would silently drop the second button.
 */
function make() {
  const emailSend = jest.fn().mockResolvedValue(true);
  const sendBoostPromotion = jest.fn().mockResolvedValue({ sent: true, messageId: 'req-1' });
  const sendAdPostedConfirmation = jest.fn().mockResolvedValue({ sent: true, messageId: 'req-2' });
  const sendPendingCheckoutReminder = jest.fn().mockResolvedValue({ sent: true, messageId: 'req-3' });
  const sendPreviewSavedReminder = jest.fn().mockResolvedValue({ sent: true, messageId: 'req-4' });
  const sendTemplate = jest.fn().mockResolvedValue(true);
  const publishListing = jest.fn().mockResolvedValue('page123_post456');
  const pushTokenFindFirst = jest.fn().mockResolvedValue(null);
  const notifyListingPostedReminderPush = jest.fn().mockResolvedValue(undefined);
  const notifyDailyActivityDigestPush = jest.fn().mockResolvedValue(undefined);
  const notifySavedSearchMatchPush = jest.fn().mockResolvedValue(false);
  const notifyPendingCheckoutReminderPush = jest.fn().mockResolvedValue(undefined);
  // No row = nothing switched off.
  const offChannelsFind = jest.fn().mockResolvedValue(null);

  const service = new NotificationsService(
    { send: emailSend } as unknown as EmailProvider,
    { sendTemplate } as unknown as WhatsappProvider,
    {
      sendBoostPromotion,
      sendAdPostedConfirmation,
      sendPendingCheckoutReminder,
      sendPreviewSavedReminder,
    } as unknown as Msg91Provider,
    { configured: true, publishListing } as unknown as FacebookProvider,
    { get: jest.fn().mockReturnValue('https://www.bhavano.com') } as unknown as ConfigService,
    { pushToken: { findFirst: pushTokenFindFirst }, ownerAlertPreference: { findUnique: offChannelsFind } } as unknown as PrismaService,
    {
      notifyListingPostedReminder: notifyListingPostedReminderPush,
      notifyDailyActivityDigest: notifyDailyActivityDigestPush,
      notifyPendingCheckoutReminder: notifyPendingCheckoutReminderPush,
      notifySavedSearchMatch: notifySavedSearchMatchPush,
    } as unknown as PushService,
  );
  return {
    service,
    emailSend,
    sendBoostPromotion,
    sendAdPostedConfirmation,
    sendPendingCheckoutReminder,
    sendPreviewSavedReminder,
    sendTemplate,
    publishListing,
    pushTokenFindFirst,
    notifyListingPostedReminderPush,
    notifyDailyActivityDigestPush,
    notifyPendingCheckoutReminderPush,
    notifySavedSearchMatchPush,
    offChannelsFind,
  };
}

const LISTING = {
  id: 'abc123',
  slug: '2-bhk-for-rent-in-koramangala',
  category: 'apartment',
  transactionType: 'rent',
  title: '2 BHK for rent in Koramangala',
  cityName: 'Bengaluru',
  area: 'Koramangala',
} as const;
const PRICES = { boostPrice: 100, bundlePrice: 112, boostDays: 7, alertsPrice: 25 };
const OFFER = { discountPercent: 50, boostBasePrice: 199, bundleBasePrice: 224, endsOn: '30 September' };

describe('NotificationsService.notifyBoostPromotion', () => {
  it('sends on BOTH channels when the owner has an email and a phone', async () => {
    const { service, emailSend, sendBoostPromotion } = make();

    const channels = await service.notifyBoostPromotion(
      { name: 'Ravi', email: 'ravi@example.com', phone: '9876543210' },
      LISTING,
      { ...PRICES, offer: OFFER },
    );

    // An offer, not a receipt: an owner who reads only one of the two would otherwise never see
    // it. Every other notification in the service stays email-else-WhatsApp.
    expect(channels).toEqual([{ channel: 'email' }, { channel: 'whatsapp', messageId: 'req-1' }]);
    expect(sendBoostPromotion).toHaveBeenCalledTimes(1);
    const [, subject, text] = emailSend.mock.calls[0];
    expect(subject).toContain('50% off');
    // Both destinations reach the plain-text part, which is the only place a URL belongs.
    expect(text).toContain('my-listings?openBoost=abc123');
    // One boost, alerts included: there is no second "Boost + Instant Alerts" destination any more.
    expect(text).not.toContain('withAlerts=1');
  });

  it('skips WhatsApp entirely with no offer running, since the template names an end date', async () => {
    const { service, sendBoostPromotion, emailSend } = make();

    const channels = await service.notifyBoostPromotion(
      { name: 'Ravi', email: 'ravi@example.com', phone: '9876543210' },
      LISTING,
      PRICES,
    );

    // An empty body parameter is an error from MSG91, not a gap in a sentence — so the email goes
    // (it has a no-offer wording of its own) and WhatsApp waits for the next offer.
    expect(sendBoostPromotion).not.toHaveBeenCalled();
    expect(emailSend).toHaveBeenCalled();
    expect(channels).toEqual([{ channel: 'email' }]);
  });

  it('sends the offer wording only while a promo is live', async () => {
    const { service, emailSend } = make();

    await service.notifyBoostPromotion({ name: 'Ravi', email: 'ravi@example.com', phone: null }, LISTING, PRICES);

    expect(emailSend.mock.calls[0][1]).not.toContain('% off');
  });

  it('falls back to MSG91 for a phone-only owner, with both button suffixes', async () => {
    const { service, sendBoostPromotion, sendTemplate } = make();

    const channels = await service.notifyBoostPromotion(
      { name: 'Ravi', email: null, phone: '9876543210' },
      LISTING,
      { ...PRICES, offer: OFFER },
    );

    // The MSG91 id comes back with it, so the log row can carry it for delivery webhooks.
    expect(channels).toEqual([{ channel: 'whatsapp', messageId: 'req-1' }]);
    // Not the Meta-direct provider — see this file's own note on why.
    expect(sendTemplate).not.toHaveBeenCalled();
    expect(sendBoostPromotion).toHaveBeenCalledWith(
      '9876543210',
      // Slots 3 and 4 are the locality and the offer's end date — the approved copy's order, and
      // the thing the first version got wrong by sending prices.
      { name: 'Ravi', title: LISTING.title, location: 'Koramangala, Bengaluru', offerEnds: '30 September' },
      // Whole path: ad_boost_instant_alert_1 was recreated with a base that resolves these
      // directly, so the message's link is /my-listings?openBoost=<id> with no redirect hop.
      {
        boostSuffix: 'my-listings?openBoost=abc123',
        bundleSuffix: 'my-listings?openBoost=abc123&withAlerts=1',
      },
    );
  });

  it('reports nothing sent when the owner has neither, and when MSG91 skips', async () => {
    const { service } = make();
    expect(await service.notifyBoostPromotion({ name: null, email: null, phone: null }, LISTING, PRICES)).toEqual([]);

    const failing = make();
    (failing.sendBoostPromotion as jest.Mock).mockResolvedValueOnce({ sent: false, messageId: null });
    expect(
      await failing.service.notifyBoostPromotion({ name: 'Ravi', email: null, phone: '9876543210' }, LISTING, {
        ...PRICES,
        offer: OFFER,
      }),
    ).toEqual([]);
  });

  it('still records the email when only the WhatsApp half fails', async () => {
    const { service, sendBoostPromotion } = make();
    (sendBoostPromotion as jest.Mock).mockResolvedValueOnce({ sent: false, messageId: null });

    const channels = await service.notifyBoostPromotion(
      { name: 'Ravi', email: 'ravi@example.com', phone: '9876543210' },
      LISTING,
      { ...PRICES, offer: OFFER },
    );

    // A failed template send must not lose the email that did go out — the admin summary and the
    // notification log both read this list.
    expect(channels).toEqual([{ channel: 'email' }]);
  });
});

describe('NotificationsService — no support copies of notifications', () => {
  it('notifyWelcome sends WhatsApp without emailing a support copy', async () => {
    const { service, emailSend, sendTemplate } = make();

    const channel = await service.notifyWelcome({ name: 'Ravi', email: null, phone: '9876543210' });

    expect(channel).toBe('whatsapp');
    expect(sendTemplate).toHaveBeenCalledTimes(1);
    expect(emailSend).not.toHaveBeenCalled();
  });

  it('notifyWelcome sends to the owner without BCCing support', async () => {
    const { service, emailSend, sendTemplate } = make();

    const channel = await service.notifyWelcome({ name: 'Ravi', email: 'ravi@example.com', phone: '9876543210' });

    expect(channel).toBe('email');
    expect(sendTemplate).not.toHaveBeenCalled();
    expect(emailSend).toHaveBeenCalledTimes(1);
    const [ownerTo, , , ownerOptions] = emailSend.mock.calls[0];
    expect(ownerTo).toBe('ravi@example.com');
    expect(ownerOptions).not.toHaveProperty('bcc');
  });

  it('notifyListingPosted sends WhatsApp without emailing a support copy', async () => {
    const { service, emailSend, sendAdPostedConfirmation } = make();

    const result = await service.notifyListingPosted(
      { name: 'Ravi', email: null, phone: '9876543210' },
      LISTING,
    );

    expect(result).toEqual({ channel: 'whatsapp', messageId: 'req-2' });
    expect(sendAdPostedConfirmation).toHaveBeenCalledTimes(1);
    expect(emailSend).not.toHaveBeenCalled();
  });

  it('notifyListingPosted email carries a pre-written, owner_share-tagged WhatsApp share link', async () => {
    const { service, emailSend } = make();

    await service.notifyListingPosted({ name: 'Ravi', email: 'ravi@example.com', phone: null }, LISTING);

    const [, , text, options] = emailSend.mock.calls[0];
    const shareLine = (text as string).split('\n').find((l) => l.startsWith('Share on WhatsApp: '));
    expect(shareLine).toBeDefined();
    const shared = decodeURIComponent(shareLine!.replace('Share on WhatsApp: https://wa.me/?text=', ''));
    expect(shared).toContain('2 BHK for rent in Koramangala\nKoramangala, Bengaluru');
    expect(shared).toContain('utm_source=whatsapp&utm_medium=share&utm_campaign=owner_share');
    expect((options as { html: string }).html).toContain('https://wa.me/?text=');
  });

  it('does not send a support email when the WhatsApp send fails', async () => {
    const { service, emailSend, sendAdPostedConfirmation } = make();
    (sendAdPostedConfirmation as jest.Mock).mockResolvedValueOnce({ sent: false, messageId: null });

    const result = await service.notifyListingPosted(
      { name: 'Ravi', email: null, phone: '9876543210' },
      LISTING,
    );

    expect(result).toBeNull();
    expect(emailSend).not.toHaveBeenCalled();
  });
});

describe('NotificationsService.publishToFacebookPage', () => {
  it('builds the message and absolute link, then returns the facebook channel result', async () => {
    const { service, publishListing } = make();

    const result = await service.publishToFacebookPage({ ...LISTING, priceText: '₹25,000' });

    expect(publishListing).toHaveBeenCalledWith(
      '2 BHK for rent in Koramangala\n₹25,000 · Koramangala, Bengaluru',
      'https://www.bhavano.com/bengaluru/koramangala/rent-lease/apartment/2-bhk-for-rent-in-koramangala-abc123',
    );
    expect(result).toEqual({ channel: 'facebook', messageId: 'page123_post456' });
  });

  it('skips without calling publishListing when Facebook is not configured', async () => {
    const { service, publishListing } = make();
    (service as unknown as { facebook: { configured: boolean } }).facebook.configured = false;

    const result = await service.publishToFacebookPage({ ...LISTING, priceText: '₹25,000' });

    expect(publishListing).not.toHaveBeenCalled();
    expect(result).toBeNull();
  });

  it('returns null when the post itself fails', async () => {
    const { service, publishListing } = make();
    publishListing.mockResolvedValueOnce(false);

    const result = await service.publishToFacebookPage({ ...LISTING, priceText: '₹25,000' });

    expect(result).toBeNull();
  });
});

const OWNER = { id: 'owner1', name: 'Ravi', email: 'ravi@example.com', phone: null };
const PHONE_OWNER = { id: 'owner2', name: 'Priya', email: null, phone: '+919876543210' };

describe('NotificationsService.notifyListingPostedReminder', () => {
  it('sends the push and the email, and no WhatsApp, when the user has a push token', async () => {
    const { service, pushTokenFindFirst, notifyListingPostedReminderPush, emailSend } = make();
    pushTokenFindFirst.mockResolvedValue({ id: 'token1' });

    const channel = await service.notifyListingPostedReminder('owner1', OWNER, 'Nice flat', false);

    expect(channel).toEqual(['push', 'email']);
    expect(notifyListingPostedReminderPush).toHaveBeenCalledWith('owner1', 'Nice flat', false);
    expect(emailSend).toHaveBeenCalledTimes(1);
  });

  it('never uses WhatsApp for an app user, and still reports the push when the email throws', async () => {
    const { service, pushTokenFindFirst, emailSend, sendTemplate } = make();
    pushTokenFindFirst.mockResolvedValue({ id: 'token1' });
    await expect(service.notifyListingPostedReminder('owner2', PHONE_OWNER, 'Nice flat', false)).resolves.toEqual(['push']);
    expect(sendTemplate).not.toHaveBeenCalled();
    emailSend.mockRejectedValue(new Error('smtp'));
    await expect(service.notifyListingPostedReminder('owner1', OWNER, 'Nice flat', false)).resolves.toEqual(['push']);
  });

  it('falls back to email when there is no push token and the user has an email', async () => {
    const { service, pushTokenFindFirst, emailSend } = make();
    pushTokenFindFirst.mockResolvedValue(null);

    const channel = await service.notifyListingPostedReminder('owner1', OWNER, 'Nice flat', false);

    expect(channel).toEqual(['email']);
    expect(emailSend).toHaveBeenCalledWith(
      'ravi@example.com',
      expect.stringContaining('Nice flat'),
      expect.any(String),
      expect.anything(),
    );
  });

  it('loads the not-boosted (push-Featured) template when isBoosted is false', async () => {
    const { service, emailSend } = make();
    await service.notifyListingPostedReminder('owner1', OWNER, 'Nice flat', false);
    const [, , text] = emailSend.mock.calls[0];
    expect(text).toMatch(/feature/i);
  });

  it('loads the already-boosted (plain) template when isBoosted is true, with no Featured push', async () => {
    const { service, emailSend } = make();
    await service.notifyListingPostedReminder('owner1', OWNER, 'Nice flat', true);
    const [, , text] = emailSend.mock.calls[0];
    expect(text.toLowerCase()).not.toContain('feature your ad');
  });

  it('skips WhatsApp cleanly (reports nothing) for a phone-only user when no template env var is set', async () => {
    const { service, sendTemplate } = make();
    (service as unknown as { config: { get: jest.Mock } }).config.get = jest.fn((key: string) =>
      key === 'PUBLIC_SITE_URL' ? 'https://www.bhavano.com' : undefined,
    );
    const channel = await service.notifyListingPostedReminder('owner2', PHONE_OWNER, 'Nice flat', false);
    expect(channel).toEqual([]);
    expect(sendTemplate).not.toHaveBeenCalled();
  });

  it('sends WhatsApp for a phone-only user once the template env var is set', async () => {
    const { service, sendTemplate } = make();
    (service as unknown as { config: { get: jest.Mock } }).config.get = jest.fn((key: string) =>
      key === 'WHATSAPP_LISTING_POSTED_REMINDER_TEMPLATE' ? 'listing_posted_reminder_v1' : 'https://www.bhavano.com',
    );
    const channel = await service.notifyListingPostedReminder('owner2', PHONE_OWNER, 'Nice flat', false);
    expect(channel).toEqual(['whatsapp']);
    expect(sendTemplate).toHaveBeenCalledWith(
      '+919876543210',
      'listing_posted_reminder_v1',
      { name: 'Priya', title: 'Nice flat' },
      undefined,
    );
  });
});

/**
 * Unlike every other reminder in this file (push-else-email-else-whatsapp), a pending payment is
 * money already left on the table — so this one fans out to every channel the owner has, the
 * same "send on both, don't pick one" rule `notifyBoostPromotion` uses for its own offer.
 */
describe('NotificationsService.notifyPendingCheckoutReminder', () => {
  const BOTH_OWNER = { id: 'owner3', name: 'Priya', email: 'priya@example.com', phone: '+919876543210' };

  it('sends push AND email together when the owner has a push token and an email', async () => {
    const { service, pushTokenFindFirst, notifyPendingCheckoutReminderPush, emailSend } = make();
    pushTokenFindFirst.mockResolvedValue({ id: 'token1' });

    const channels = await service.notifyPendingCheckoutReminder('owner1', OWNER, 'Nice flat', 'listing1');

    expect(channels).toEqual([{ channel: 'push' }, { channel: 'email' }]);
    expect(notifyPendingCheckoutReminderPush).toHaveBeenCalledWith('owner1', 'Nice flat', 'listing1', false, 1, null, false);
    expect(emailSend).toHaveBeenCalledTimes(1);
  });

  it('sends on email alone when there is no push token and no WhatsApp template, linking the specific listing', async () => {
    const { service, pushTokenFindFirst, emailSend } = make();
    pushTokenFindFirst.mockResolvedValue(null);

    const channels = await service.notifyPendingCheckoutReminder('owner1', OWNER, 'Nice flat', 'listing1');

    expect(channels).toEqual([{ channel: 'email' }]);
    const [, , text] = emailSend.mock.calls[0];
    expect(text).toContain('my-listings?openPublishCheckout=listing1');
  });

  it('does not report WhatsApp when MSG91 has no configured template', async () => {
    const { service, sendPendingCheckoutReminder } = make();
    sendPendingCheckoutReminder.mockResolvedValue({ sent: false, messageId: null });

    const channels = await service.notifyPendingCheckoutReminder('owner2', PHONE_OWNER, 'Nice flat', 'listing1');
    expect(channels).toEqual([]);
    expect(sendPendingCheckoutReminder).toHaveBeenCalledWith(
      '+919876543210',
      { name: 'Priya', title: 'Nice flat' },
      'listing1',
    );
  });

  it('sends WhatsApp alone for a phone-only user through MSG91 without emailing support', async () => {
    const { service, sendPendingCheckoutReminder, emailSend } = make();

    const channels = await service.notifyPendingCheckoutReminder('owner2', PHONE_OWNER, 'Nice flat', 'listing1');
    expect(channels).toEqual([{ channel: 'whatsapp', messageId: 'req-3' }]);
    expect(sendPendingCheckoutReminder).toHaveBeenCalledWith(
      '+919876543210',
      { name: 'Priya', title: 'Nice flat' },
      'listing1',
    );
    expect(emailSend).not.toHaveBeenCalled();
  });

  it('sends on all three channels without BCCing support', async () => {
    const { service, pushTokenFindFirst, sendPendingCheckoutReminder, emailSend } = make();
    pushTokenFindFirst.mockResolvedValue({ id: 'token1' });

    const channels = await service.notifyPendingCheckoutReminder('owner3', BOTH_OWNER, 'Nice flat', 'listing1');
    expect(channels).toEqual([
      { channel: 'push' },
      { channel: 'email' },
      { channel: 'whatsapp', messageId: 'req-3' },
    ]);
    expect(sendPendingCheckoutReminder).toHaveBeenCalledTimes(1);
    expect(emailSend).toHaveBeenCalledTimes(1);
    const [to, , , options] = emailSend.mock.calls[0];
    expect(to).toBe('priya@example.com');
    expect(options).not.toHaveProperty('bcc');
  });

  describe('an ad saved to add photos later (photosPending)', () => {
    it('sends the first one by WhatsApp as well as email, about photos and linking to them', async () => {
      const { service, emailSend, sendPreviewSavedReminder, sendPendingCheckoutReminder } = make();
      const channels = await service.notifyPendingCheckoutReminder('owner3', BOTH_OWNER, 'Nice flat', 'listing1', true, 1, null, true);
      expect(channels.map((c) => c.channel)).toEqual(['email', 'whatsapp']);
      const [, subject, text] = emailSend.mock.calls[0] as [string, string, string];
      expect(subject).toBe('Add photos to put "Nice flat" live');
      expect(text).toContain('at least 3 photos');
      expect(text).toContain('/my-listings/listing1/edit?add=photos');
      expect(sendPreviewSavedReminder).toHaveBeenCalledTimes(1);
      expect(sendPendingCheckoutReminder).not.toHaveBeenCalled();
    });

    it('sends later ones by WhatsApp only when nothing else got through', async () => {
      for (const stage of [2, 3] as const) {
        const { service, sendPreviewSavedReminder } = make();
        await service.notifyPendingCheckoutReminder('owner3', BOTH_OWNER, 'Nice flat', 'listing1', true, stage, null, true);
        expect(sendPreviewSavedReminder).not.toHaveBeenCalled();
        await service.notifyPendingCheckoutReminder('owner2', PHONE_OWNER, 'Nice flat', 'listing1', true, stage, null, true);
        expect(sendPreviewSavedReminder).toHaveBeenCalledTimes(1);
      }
    });
  });

  describe('a Preview-only save (previewOnly)', () => {
    it('sends the preview-saved WhatsApp to a phone-only seller, never the payment-reminder template', async () => {
      const { service, sendPendingCheckoutReminder, sendPreviewSavedReminder } = make();

      const channels = await service.notifyPendingCheckoutReminder(
        'owner2',
        PHONE_OWNER,
        'Nice flat',
        'listing1',
        true,
      );

      expect(channels).toEqual([{ channel: 'whatsapp', messageId: 'req-4' }]);
      expect(sendPreviewSavedReminder).toHaveBeenCalledWith(
        '+919876543210',
        { name: 'Priya', title: 'Nice flat' },
        'listing1',
      );
      expect(sendPendingCheckoutReminder).not.toHaveBeenCalled();
    });

    it('reports no channel when the preview-saved template is not configured, so the job retries', async () => {
      const { service, sendPreviewSavedReminder } = make();
      sendPreviewSavedReminder.mockResolvedValue({ sent: false, messageId: null });

      const channels = await service.notifyPendingCheckoutReminder(
        'owner2',
        PHONE_OWNER,
        'Nice flat',
        'listing1',
        true,
      );

      expect(channels).toEqual([]);
    });

    it('skips WhatsApp when the email already reached the seller', async () => {
      const { service, sendPendingCheckoutReminder, sendPreviewSavedReminder } = make();

      const channels = await service.notifyPendingCheckoutReminder(
        'owner3',
        BOTH_OWNER,
        'Nice flat',
        'listing1',
        true,
      );

      expect(channels).toEqual([{ channel: 'email' }]);
      expect(sendPreviewSavedReminder).not.toHaveBeenCalled();
      expect(sendPendingCheckoutReminder).not.toHaveBeenCalled();
    });

    it('skips WhatsApp when a push already went to the seller', async () => {
      const { service, pushTokenFindFirst, sendPreviewSavedReminder } = make();
      pushTokenFindFirst.mockResolvedValue({ id: 'token1' });

      const channels = await service.notifyPendingCheckoutReminder(
        'owner2',
        PHONE_OWNER,
        'Nice flat',
        'listing1',
        true,
      );

      expect(channels).toEqual([{ channel: 'push' }]);
      expect(sendPreviewSavedReminder).not.toHaveBeenCalled();
    });

    it('falls back to WhatsApp when the email send fails', async () => {
      const { service, emailSend, sendPreviewSavedReminder } = make();
      emailSend.mockResolvedValue(false);

      const channels = await service.notifyPendingCheckoutReminder(
        'owner3',
        BOTH_OWNER,
        'Nice flat',
        'listing1',
        true,
      );

      expect(channels).toEqual([{ channel: 'whatsapp', messageId: 'req-4' }]);
      expect(sendPreviewSavedReminder).toHaveBeenCalledTimes(1);
    });
  });
});

describe('NotificationsService.notifyPendingCheckoutReminder follow-ups (stage 2 and 3)', () => {
  const BOTH_OWNER = { id: 'owner3', name: 'Priya', email: 'priya@example.com', phone: '+919876543210' };

  it.each([
    [true, 2, 'Featured is optional'],
    [true, 3, 'last reminder'],
    [false, 2, 'UPI, card and net banking'],
    [false, 3, 'last reminder'],
  ])('previewOnly=%s stage %s uses that stage email copy', async (previewOnly, stage, phrase) => {
    const { service, emailSend } = make();
    await service.notifyPendingCheckoutReminder('owner1', OWNER, 'Nice flat', 'listing1', previewOnly, stage as 2 | 3);
    const [, , text] = emailSend.mock.calls[0];
    expect(text).toContain(phrase);
    expect(text).toContain('my-listings?openPublishCheckout=listing1');
  });

  it('the last reminder links to the post-it-for-you form', async () => {
    const { service, emailSend } = make();
    await service.notifyPendingCheckoutReminder('owner1', OWNER, 'Nice flat', 'listing1', true, 3);
    const [, , text] = emailSend.mock.calls[0];
    expect(text).toContain('/contact?topic=posting&help=post-for-me');
  });

  it('a payment-started follow-up skips WhatsApp when email reached the seller', async () => {
    const { service, sendPendingCheckoutReminder } = make();
    const channels = await service.notifyPendingCheckoutReminder('owner3', BOTH_OWNER, 'Nice flat', 'listing1', false, 2);
    expect(channels).toEqual([{ channel: 'email' }]);
    expect(sendPendingCheckoutReminder).not.toHaveBeenCalled();
  });

  it('a payment-started follow-up uses the approved WhatsApp template for a phone-only seller', async () => {
    const { service, sendPendingCheckoutReminder } = make();
    const channels = await service.notifyPendingCheckoutReminder('owner2', PHONE_OWNER, 'Nice flat', 'listing1', false, 3);
    expect(channels).toEqual([{ channel: 'whatsapp', messageId: 'req-3' }]);
    expect(sendPendingCheckoutReminder).toHaveBeenCalledTimes(1);
  });

  it('a preview follow-up reuses preview_saved_reminder for a phone-only seller', async () => {
    const { service, sendPreviewSavedReminder } = make();
    const channels = await service.notifyPendingCheckoutReminder('owner2', PHONE_OWNER, 'Nice flat', 'listing1', true, 2);
    expect(channels).toEqual([{ channel: 'whatsapp', messageId: 'req-4' }]);
    expect(sendPreviewSavedReminder).toHaveBeenCalledTimes(1);
  });
});

describe('NotificationsService owner on/off switches', () => {
  const BOTH_OWNER = { id: 'owner3', name: 'Priya', email: 'priya@example.com', phone: '+919876543210' };

  it('withChannelSwitches blanks the email and phone of switched-off channels only', async () => {
    const { service, offChannelsFind } = make();
    offChannelsFind.mockResolvedValue({ offChannels: ['email'] });
    await expect(service.withChannelSwitches('owner3', BOTH_OWNER)).resolves.toEqual({ ...BOTH_OWNER, email: null });
    offChannelsFind.mockResolvedValue({ offChannels: ['whatsapp'] });
    await expect(service.withChannelSwitches('owner3', BOTH_OWNER)).resolves.toEqual({ ...BOTH_OWNER, phone: null });
  });

  it('withChannelSwitches sends as before when the lookup fails', async () => {
    const { service, offChannelsFind } = make();
    offChannelsFind.mockRejectedValue(new Error('db down'));
    await expect(service.withChannelSwitches('owner3', BOTH_OWNER)).resolves.toBe(BOTH_OWNER);
  });

  it('a preview reminder skips switched-off email and falls back to WhatsApp', async () => {
    const { service, offChannelsFind, emailSend, sendPreviewSavedReminder } = make();
    offChannelsFind.mockResolvedValue({ offChannels: ['email'] });
    const channels = await service.notifyPendingCheckoutReminder('owner3', BOTH_OWNER, 'Nice flat', 'listing1', true);
    expect(emailSend).not.toHaveBeenCalled();
    expect(channels).toEqual([{ channel: 'whatsapp', messageId: 'req-4' }]);
    expect(sendPreviewSavedReminder).toHaveBeenCalledTimes(1);
  });

  it('a reminder sends nothing when email and WhatsApp are both off and there is no app', async () => {
    const { service, offChannelsFind, emailSend, sendPendingCheckoutReminder } = make();
    offChannelsFind.mockResolvedValue({ offChannels: ['email', 'whatsapp'] });
    const channels = await service.notifyPendingCheckoutReminder('owner3', BOTH_OWNER, 'Nice flat', 'listing1', false, 2);
    expect(channels).toEqual([]);
    expect(emailSend).not.toHaveBeenCalled();
    expect(sendPendingCheckoutReminder).not.toHaveBeenCalled();
  });
});

describe('NotificationsService.notifyDailyActivityDigest', () => {
  it('sends the push and the email when the user has a token', async () => {
    const { service, pushTokenFindFirst, notifyDailyActivityDigestPush } = make();
    pushTokenFindFirst.mockResolvedValue({ id: 'token1' });

    const channel = await service.notifyDailyActivityDigest('owner1', OWNER, {
      views: 12,
      favourites: 3,
      messages: 2,
    });

    expect(channel).toEqual(['push', 'email']);
    expect(notifyDailyActivityDigestPush).toHaveBeenCalledWith('owner1', { views: 12, favourites: 3, messages: 2 });
  });

  it('falls back to email with the counts rendered into the copy', async () => {
    const { service, emailSend } = make();
    await service.notifyDailyActivityDigest('owner1', OWNER, { views: 12, favourites: 3, messages: 2 });
    const [, subject, text] = emailSend.mock.calls[0];
    expect(subject).toContain('12');
    expect(text).toContain('3');
    expect(text).toContain('2 new messages');
  });
});

/**
 * These notices used to send a plain-text paragraph instead of the branded `renderEmail` layout
 * every purchase/signup/reminder email in this file uses — see each method's own comment. Each
 * now goes through `renderPurchaseEmail` (or, for notifyRequirementsToOwner, `renderEmail`
 * directly), so the fix worth pinning is: an `html` part is present, and no internal support
 * copy is attached to owner-facing email.
 */
describe('NotificationsService — branded HTML + no support BCC for the former plain-text notices', () => {
  it('notifyListingFlagged sends branded HTML with the moderator message without BCCing support@', async () => {
    const { service, emailSend } = make();

    await service.notifyListingFlagged(OWNER, LISTING, 'Photos do not match the description');

    const [to, subject, , options] = emailSend.mock.calls[0];
    expect(to).toBe('ravi@example.com');
    expect(subject).toContain(LISTING.title);
    expect(options).not.toHaveProperty('bcc');
    expect(options.html).toContain('Photos do not match the description');
  });

  it('notifyListingApproved sends branded HTML without BCCing support@', async () => {
    const { service, emailSend } = make();

    await service.notifyListingApproved(OWNER, LISTING);

    const [, subject, , options] = emailSend.mock.calls[0];
    expect(subject).toContain(LISTING.title);
    expect(options).not.toHaveProperty('bcc');
    expect(options.html).toContain(LISTING.title);
  });

  it('notifyListingLiked sends branded HTML naming the liker without BCCing support@', async () => {
    const { service, emailSend } = make();

    await service.notifyListingLiked(OWNER, 'Nice flat', 'Priya');

    const [, subject, , options] = emailSend.mock.calls[0];
    expect(subject).toContain('Priya');
    expect(options).not.toHaveProperty('bcc');
    expect(options.html).toContain('Priya');
  });

  it('notifyListingLiked adds the call line only when given a number', async () => {
    const { service, emailSend } = make();

    await service.notifyListingLiked(OWNER, 'Nice flat', 'Priya', '9876543210');
    await service.notifyListingLiked(OWNER, 'Nice flat', 'Priya');

    expect(emailSend.mock.calls[0][2]).toContain('Call or WhatsApp them on 9876543210.');
    expect(emailSend.mock.calls[1][2]).not.toContain('Call or WhatsApp');
    expect(emailSend.mock.calls[1][2]).not.toContain('{{');
  });

  it('sendOwnerAlertEmail puts the number in an interest email, and keeps the old line without one', async () => {
    const { service, emailSend } = make();

    await service.sendOwnerAlertEmail(OWNER, 'interest', { title: 'Nice flat', name: 'Priya', phone: '9876543210' });
    await service.sendOwnerAlertEmail(OWNER, 'interest', { title: 'Nice flat', name: 'Priya' });

    expect(emailSend.mock.calls[0][2]).toContain('Call or WhatsApp them on 9876543210, or open My listings to message them.');
    expect(emailSend.mock.calls[1][2]).toContain('Open My listings to message them.');
    expect(emailSend.mock.calls[1][2]).not.toContain('Call or WhatsApp');
  });

  it('notifyListingInterest sends branded HTML naming the interested buyer without BCCing support@', async () => {
    const { service, emailSend } = make();

    await service.notifyListingInterest(OWNER, { interestedName: 'Priya', listingTitle: 'Nice flat' });

    const [, subject, , options] = emailSend.mock.calls[0];
    expect(subject).toContain('Priya');
    expect(options).not.toHaveProperty('bcc');
    expect(options.html).toContain('Priya');
  });

  it('notifyNewMessage links to the specific conversation without BCCing support@', async () => {
    const { service, emailSend } = make();

    await service.notifyNewMessage(OWNER, {
      senderName: 'Priya',
      listingTitle: 'Nice flat',
      conversationId: 'conv1',
    });

    const [, , text, options] = emailSend.mock.calls[0];
    expect(text).toContain('/messages/conv1');
    expect(options).not.toHaveProperty('bcc');
    expect(options.html).toContain('/messages/conv1');
  });

  it('notifyRequirementsToOwner pluralises for more than one match, lists each line, without BCCing support@', async () => {
    const { service, emailSend } = make();

    await service.notifyRequirementsToOwner(OWNER, ['3BHK in Koramangala', '2BHK in Indiranagar']);

    const [, subject, text, options] = emailSend.mock.calls[0];
    expect(subject).toContain('2 people');
    expect(text).toContain('3BHK in Koramangala');
    expect(text).toContain('2BHK in Indiranagar');
    expect(options).not.toHaveProperty('bcc');
    expect(options.html).toContain('3BHK in Koramangala');
  });

  it('notifyRequirementsToOwner uses singular wording for exactly one match', async () => {
    const { service, emailSend } = make();

    await service.notifyRequirementsToOwner(OWNER, ['3BHK in Koramangala']);

    const [, subject] = emailSend.mock.calls[0];
    expect(subject).toBe('Someone is looking for a property like yours');
  });
});

describe('NotificationsService.notifySavedSearchMatch', () => {
  const ad = { ...LISTING, category: 'apartment', transactionType: 'rent', cityName: 'Bengaluru', area: 'Koramangala', title: '2 BHK' } as never;

  it('sends a seeker with the app the push and the email', async () => {
    const { service, notifySavedSearchMatchPush, emailSend } = make();
    notifySavedSearchMatchPush.mockResolvedValue(true);
    await expect(service.notifySavedSearchMatch({ id: 's1', email: 's@b.com', phone: null }, ad, 'Flats')).resolves.toEqual(['push', 'email']);
    expect(notifySavedSearchMatchPush).toHaveBeenCalledWith('s1', { listingId: 'abc123', listingTitle: '2 BHK', savedSearchName: 'Flats' });
    expect(emailSend).toHaveBeenCalledTimes(1);
  });

  it('emails a seeker without the app, and reaches an app user who has no email by push', async () => {
    const web = make();
    await expect(web.service.notifySavedSearchMatch({ id: 's1', email: 's@b.com', phone: null }, ad, 'Flats')).resolves.toEqual(['email']);
    const app = make();
    app.notifySavedSearchMatchPush.mockResolvedValue(true);
    await expect(app.service.notifySavedSearchMatch({ id: 's1', email: null, phone: '9876543210' }, ad, 'Flats')).resolves.toEqual(['push']);
  });
});
