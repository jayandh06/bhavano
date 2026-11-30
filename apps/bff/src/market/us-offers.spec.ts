import { featuredBenefits } from '@bhavano/types/featuredBenefits';
import { MARKETS, appMarket, entitlementFor, getMarket } from '@bhavano/types/market';

/** The US sells on its website and not in its apps. Where a market sells nothing, the server offers nothing
 * (docs/plans/us-market-expansion.md, "Paid offers hidden"). */

const settings = { enabled: true, listingCardEnabled: true, minAgeDays: 3 };

/** The market is read once at import time, so each market loads its own copy of the modules. `selling: false` switches its payments
 * off in that copy. */
async function inMarket<T>(market: 'in' | 'us', run: (load: (path: string) => any) => Promise<T>, selling?: boolean): Promise<T> {
  const previous = process.env.MARKET;
  process.env.MARKET = market;
  try {
    let result: Promise<T> | undefined;
    jest.isolateModules(() => {
      jest.doMock('../featured-upsell/featured-upsell-settings', () => ({ getFeaturedUpsellSettings: async () => settings }));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      if (selling === false) require('@bhavano/types/market').MARKETS[market].paymentsEnabled = false;
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      result = run((path) => require(path));
    });
    return await result!;
  } finally {
    if (previous === undefined) delete process.env.MARKET;
    else process.env.MARKET = previous;
  }
}

describe('upload limits', () => {
  const limit = { maxPhotos: 6, canUpgradeByBoosting: true };

  it('keep offering the Featured upgrade in India', () => {
    expect(entitlementFor(MARKETS.in.paymentsEnabled, limit)).toBe(limit);
  });

  it('offer the upgrade in the US, whose website sells', () => {
    expect(entitlementFor(MARKETS.us.paymentsEnabled, limit)).toBe(limit);
  });

  it('offer no upgrade where nothing is sold, with the limit itself unchanged', () => {
    expect(entitlementFor(false, limit)).toEqual({ maxPhotos: 6, canUpgradeByBoosting: false });
  });
});

describe('the Featured prompt settings', () => {
  const read = (market: 'in' | 'us', selling?: boolean) =>
    inMarket(
      market,
      (load) => {
        const { FeaturedUpsellController } = load('../featured-upsell/featured-upsell.controller');
        return new FeaturedUpsellController({}).settings();
      },
      selling,
    );

  it('follow the admin switches in India', async () => {
    await expect(read('in')).resolves.toEqual(settings);
  });

  it('follow the admin switches in the US too, now that its website sells', async () => {
    await expect(read('us')).resolves.toEqual(settings);
  });

  it('are off where nothing is sold, whatever the switches say', async () => {
    await expect(read('us', false)).resolves.toEqual({ ...settings, enabled: false, listingCardEnabled: false });
  });
});

describe('what the apps sell', () => {
  const wasEnabled = MARKETS.us.paymentsEnabled;
  afterEach(() => {
    MARKETS.us.paymentsEnabled = wasEnabled;
  });

  it('is everything in India', () => {
    expect(appMarket('in')).toBe(MARKETS.in);
  });

  it('is the iPhone app alone in the US', () => {
    expect(MARKETS.us.paymentsEnabled).toBe(true);
    expect(appMarket('us', 'ios').paymentsEnabled).toBe(true);
    expect(appMarket('us', 'android').paymentsEnabled).toBe(false);
    expect(appMarket('us')).toBe(appMarket('us'));
    expect(appMarket('us').currency).toBe('USD');
  });
});

describe('the currency charged', () => {
  /** A contact-credit order with the market's payments switched on, whatever the shipped setting is. */
  const order = (market: 'in' | 'us') => {
    const create = jest.fn().mockResolvedValue({ id: 'order_1' });
    const payment = jest.fn().mockResolvedValue({ id: 'pay_1' });
    let result: Promise<unknown> | undefined;
    jest.isolateModules(() => {
      const config = { ...getMarket(market), paymentsEnabled: true };
      jest.doMock('./market-config', () => ({ MARKET: config, MARKET_TIME_ZONE: config.timeZone }));
      jest.doMock('razorpay', () => {
        class FakeRazorpay {
          orders = { create };
        }
        return { __esModule: true, default: FakeRazorpay };
      });
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { PaymentsService } = require('../payments/payments.service');
      result = PaymentsService.prototype.createContactRevealCreditsOrder.call(
        Object.assign(Object.create(PaymentsService.prototype), {
          prisma: { contactRevealSetting: { findUnique: jest.fn().mockResolvedValue(null) }, payment: { create: payment } },
          config: { get: () => 'key' },
          razorpay: null,
        }),
        'u1',
      );
    });
    return result!.then((response) => ({ response, create, payment }));
  };

  afterEach(() => {
    jest.dontMock('./market-config');
    jest.dontMock('razorpay');
  });

  it.each([
    ['in', 'INR', 12_500],
    ['us', 'USD', 500],
  ] as const)('is the market’s own (%s)', async (market, currency, amount) => {
    const { response, create, payment } = await order(market);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ amount, currency }));
    expect(payment).toHaveBeenCalledWith({ data: expect.objectContaining({ amount, currency }) });
    expect(response).toMatchObject({ amount, currency });
  });
});

describe('referral rewards', () => {
  it('are not granted where nothing is sold, since the reward is a free Featured ad', async () => {
    const findUnique = jest.fn();
    await inMarket(
      'us',
      (load) => {
        const { ReferralsService } = load('../referrals/referrals.service');
        return ReferralsService.prototype.grantReward.call({ prisma: { referralCreditBatch: { findUnique } } }, 'r1', 'u1');
      },
      false,
    );
    expect(findUnique).not.toHaveBeenCalled();
  });
});

describe('what Featured promises', () => {
  it('names no WhatsApp or SMS where the market sends neither', () => {
    expect(MARKETS.us.phoneAlerts).toBe(false);
    for (const leadContact of [true, false]) expect(featuredBenefits(leadContact, 'us').join(' ')).not.toMatch(/WhatsApp|SMS/);
  });

  it('is worded as before in India', () => {
    expect(featuredBenefits(false, 'in')).toBe(featuredBenefits(false));
    expect(featuredBenefits(false).join(' ')).toContain('Instant alerts by email and WhatsApp');
  });
});
