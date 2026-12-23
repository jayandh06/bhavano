import { MARKET } from '../../market/market-config';
import { appSale, assertBothAppsSell, assertIosPaymentsEnabled } from '../../market/payments-available';
import { GooglePlayReportingService, type PlayRequest } from './google-play-reporting.service';

const was = { ...MARKET };
const usWithAndroid = () =>
  Object.assign(MARKET, {
    countryCode: 'US',
    paymentsEnabled: true,
    iosPaymentsEnabled: false,
    androidPaymentsEnabled: true,
    androidReportsToGoogle: true,
  });
afterEach(() => Object.assign(MARKET, was));

describe("an app's order", () => {
  const refused = (run: () => unknown, code: string) => {
    try {
      run();
    } catch (error) {
      expect(error).toMatchObject({ response: { code } });
      return;
    }
    throw new Error('was not refused');
  };

  it('is not judged for the website, or for a credit being spent', () => {
    usWithAndroid();
    expect(appSale('web')).toEqual({});
    expect(appSale(undefined)).toEqual({});
    expect(appSale('app', 'android', undefined, true)).toEqual({});
  });

  it("is taken in India as before, from any build and without Google's token", () => {
    for (const platform of [undefined, 'android', 'ios']) expect(appSale('app', platform)).toEqual({});
  });

  it("keeps Google's token from a US Android app that sells", () => {
    usWithAndroid();
    expect(appSale('app', 'android', ' tok ')).toEqual({ googleBillingToken: 'tok' });
  });

  it('is refused without the token, or with an impossible one', () => {
    usWithAndroid();
    refused(() => appSale('app', 'android'), 'GOOGLE_BILLING_REQUIRED');
    refused(() => appSale('app', 'android', 'x'.repeat(4097)), 'GOOGLE_BILLING_REQUIRED');
  });

  it('is refused from the US iPhone app and from a build that does not say which phone it is', () => {
    usWithAndroid();
    refused(() => appSale('app', 'ios', 'tok'), 'PAYMENTS_UNAVAILABLE');
    refused(() => appSale('app', undefined, 'tok'), 'PAYMENTS_UNAVAILABLE');
    MARKET.iosPaymentsEnabled = true;
    refused(() => appSale('app'), 'GOOGLE_BILLING_REQUIRED');
  });

  it('is taken from the US iPhone app once it sells, whatever Android does', () => {
    usWithAndroid();
    Object.assign(MARKET, { iosPaymentsEnabled: true, androidPaymentsEnabled: false });
    expect(appSale('app', 'ios')).toEqual({});
    refused(() => appSale('app', 'android', 'tok'), 'PAYMENTS_UNAVAILABLE');
    // An old build might be either phone.
    refused(() => appSale('app'), 'PAYMENTS_UNAVAILABLE');
    refused(assertBothAppsSell, 'PAYMENTS_UNAVAILABLE');
    expect(assertIosPaymentsEnabled).not.toThrow();
  });

  it('is refused from every app where neither sells', () => {
    usWithAndroid();
    MARKET.androidPaymentsEnabled = false;
    refused(() => appSale('app', 'android', 'tok'), 'PAYMENTS_UNAVAILABLE');
  });
});

describe('telling Google about a sale', () => {
  const paidAt = new Date('2026-12-01T10:00:00Z');
  const sale = (over: Record<string, unknown> = {}) => ({
    id: 'pay1',
    status: 'paid',
    amount: 500,
    currency: 'USD',
    paidAt,
    googleBillingToken: 'tok',
    googleReportedAt: null,
    ...over,
  });
  const setUp = (payment: Record<string, unknown> | null, request: jest.Mock = jest.fn().mockResolvedValue({})) => {
    const prisma = {
      payment: { findUnique: jest.fn().mockResolvedValue(payment), update: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
      paymentRefund: { findUnique: jest.fn(), update: jest.fn(), upsert: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    };
    class Service extends GooglePlayReportingService {
      protected request(): PlayRequest {
        return request;
      }
    }
    const service = new Service(prisma as never, { get: () => undefined } as never);
    return { service, prisma, request };
  };

  it('sends the amount in millionths with the token, under our own payment id', async () => {
    usWithAndroid();
    const { service, prisma, request } = setUp(sale());
    await expect(service.reportSale('pay1')).resolves.toBe(true);
    expect(request).toHaveBeenCalledWith({
      url: 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.finfolia.bhavano/externalTransactions?externalTransactionId=pay1',
      method: 'POST',
      data: {
        originalPreTaxAmount: { currency: 'USD', priceMicros: '5000000' },
        originalTaxAmount: { currency: 'USD', priceMicros: '0' },
        transactionTime: '2026-12-01T10:00:00.000Z',
        oneTimeTransaction: { externalTransactionToken: 'tok' },
        userTaxAddress: { regionCode: 'US' },
      },
    });
    expect(prisma.payment.update.mock.calls[0][0].data.googleReportedAt).toBeInstanceOf(Date);
  });

  it.each([
    ['made on the website', { googleBillingToken: null }],
    ['not paid', { status: 'created' }],
    ['free', { amount: 0 }],
  ])('sends nothing for a sale %s', async (_, over) => {
    const { service, request } = setUp(sale(over));
    await expect(service.reportSale('pay1')).resolves.toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('marks a sale Google already has as sent', async () => {
    const request = jest.fn().mockRejectedValueOnce(new Error('exists')).mockResolvedValueOnce({});
    const { service, prisma } = setUp(sale(), request);
    await expect(service.reportSale('pay1')).resolves.toBe(true);
    expect(request.mock.calls[1][0].method).toBe('GET');
    expect(prisma.payment.update.mock.calls[0][0].data.googleReportError).toBeNull();
  });

  it('keeps the reason and leaves it to be retried when Google refuses it', async () => {
    const request = jest.fn().mockRejectedValueOnce(new Error('bad token')).mockRejectedValueOnce(new Error('not found'));
    const { service, prisma } = setUp(sale(), request);
    jest.spyOn(service['logger'], 'warn').mockImplementation(() => {});
    await expect(service.reportSale('pay1')).resolves.toBe(false);
    expect(prisma.payment.update.mock.calls[0][0].data).toEqual({ googleReportError: 'bad token', googleReportAttempts: { increment: 1 } });
  });

  it('raises an error for a sale still unsent after half the time allowed', async () => {
    usWithAndroid();
    const request = jest.fn().mockRejectedValue(new Error('down'));
    const { service, prisma } = setUp(sale(), request);
    prisma.payment.findMany.mockResolvedValue([{ id: 'pay1', paidAt }]);
    const error = jest.spyOn(service['logger'], 'error').mockImplementation(() => {});
    jest.spyOn(service['logger'], 'warn').mockImplementation(() => {});
    await service.reportPending(new Date('2026-12-01T11:00:00Z'));
    expect(error).not.toHaveBeenCalled();
    await service.reportPending(new Date('2026-12-01T23:00:00Z'));
    expect(error).toHaveBeenCalledWith(expect.stringContaining('OVERDUE: sale pay1'));
  });

  it('does nothing where sales are not reported (India)', async () => {
    const { service, prisma } = setUp(sale());
    await service.reportPending();
    expect(prisma.payment.findMany).not.toHaveBeenCalled();
  });

  it.each([
    ['the whole amount', 500, { fullRefund: {} }],
    ['part of it', 200, { partialRefund: { refundId: 'rf1', refundPreTaxAmount: { currency: 'USD', priceMicros: '2000000' } } }],
  ])('reports a refund of %s', async (_, amount, body) => {
    const { service, prisma, request } = setUp(sale({ googleReportedAt: new Date() }));
    prisma.paymentRefund.findUnique.mockResolvedValue({
      id: 'rf1',
      amount,
      refundedAt: paidAt,
      googleReportedAt: null,
      payment: { ...sale(), refunds: [{ id: 'rf1', amount, googleReportedAt: null }] },
    });
    await expect(service.reportRefund('rf1')).resolves.toBe(true);
    expect(request).toHaveBeenCalledWith({
      url: expect.stringMatching(/externalTransactions\/pay1:refund$/),
      method: 'POST',
      data: { refundTime: paidAt.toISOString(), ...body },
    });
  });

  it('keeps every refund once, but tells Google only about its own sales', async () => {
    usWithAndroid();
    const { service, prisma, request } = setUp(sale());
    await service.recordRefund({ id: 'pay1', googleBillingToken: null }, { id: 'rf1', amount: 200, refundedAt: paidAt });
    expect(prisma.paymentRefund.upsert).toHaveBeenCalledWith({
      where: { id: 'rf1' },
      create: { id: 'rf1', paymentId: 'pay1', amount: 200, refundedAt: paidAt },
      update: {},
    });
    expect(prisma.paymentRefund.findUnique).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    await service.recordRefund({ id: 'pay1', googleBillingToken: 'tok' }, { id: 'rf2', amount: 200, refundedAt: paidAt });
    expect(prisma.paymentRefund.findUnique).toHaveBeenCalledTimes(1);

    await service.reportPending();
    expect(prisma.paymentRefund.findMany.mock.calls[0][0].where).toEqual({ googleReportedAt: null, payment: { googleBillingToken: { not: null } } });
  });

  it.each([
    [undefined, 'is not set'],
    ['not-a-key-secretvalue', 'is not a service account key file'],
  ])('says why when the key is %s, without quoting it', async (key, reason) => {
    const prisma = { payment: { findUnique: jest.fn().mockResolvedValue(sale()), update: jest.fn() } };
    const config = { get: (name: string) => (name === 'GOOGLE_PLAY_SERVICE_ACCOUNT_KEY' ? key : undefined) };
    const service = new GooglePlayReportingService(prisma as never, config as never);
    jest.spyOn(service['logger'], 'warn').mockImplementation(() => {});
    await service.reportSale('pay1');
    const saved = prisma.payment.update.mock.calls[0][0].data.googleReportError as string;
    expect(saved).toContain(reason);
    expect(saved).not.toContain('secretvalue');
  });
});
