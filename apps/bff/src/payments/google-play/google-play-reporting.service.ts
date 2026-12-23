import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { GoogleAuth } from 'google-auth-library';
import { PrismaService } from '../../prisma/prisma.service';
import { MARKET } from '../../market/market-config';

const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3';
const SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
const DEFAULT_PACKAGE = 'com.finfolia.bhavano';
/** Google wants each sale and refund within 24 hours; anything still unsent after this long is logged as an error. */
const OVERDUE_MS = 12 * 60 * 60 * 1000;
const BATCH = 50;

/** One authorised call to the Google Play Developer API; swapped out in tests. */
export type PlayRequest = (options: { url: string; method: 'GET' | 'POST'; data?: unknown }) => Promise<unknown>;

/** Google's amounts are strings of millionths of the currency unit; ours are cents (paise). */
const price = (cents: number, currency: string) => ({ currency, priceMicros: String(cents * 10_000) });
const message = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 500);

/**
 * Tells Google about the sales the Android app made with our own payment processor under its alternative billing programme (US),
 * and about their refunds: https://developers.google.com/android-publisher/api-ref/rest/v3/externaltransactions
 * Only payments that carry Google's token are reported. Failures are retried every ten minutes. See
 * docs/plans/us-android-payments.md.
 */
@Injectable()
export class GooglePlayReportingService {
  private readonly logger = new Logger(GooglePlayReportingService.name);
  private running = false;
  private client: PlayRequest | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** Reports one paid sale. Safe to call again: a sale already known to Google is only marked as sent. */
  async reportSale(paymentId: string): Promise<boolean> {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment?.googleBillingToken || payment.status !== 'paid' || payment.amount <= 0 || !payment.paidAt) return false;
    if (payment.googleReportedAt) return true;
    try {
      const request = this.request();
      try {
        await request({
          url: `${this.transactions()}?externalTransactionId=${encodeURIComponent(payment.id)}`,
          method: 'POST',
          data: {
            // No tax is added on top of our prices, so the whole amount is the pre-tax amount (to confirm with the accountant).
            originalPreTaxAmount: price(payment.amount, payment.currency),
            originalTaxAmount: price(0, payment.currency),
            transactionTime: payment.paidAt.toISOString(),
            oneTimeTransaction: { externalTransactionToken: payment.googleBillingToken },
            userTaxAddress: { regionCode: MARKET.countryCode },
          },
        });
      } catch (error) {
        // Google does not say how it refuses a repeated id, so ask whether it already has this one.
        await request({ url: `${this.transactions()}/${encodeURIComponent(payment.id)}`, method: 'GET' }).catch(() => {
          throw error;
        });
      }
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { googleReportedAt: new Date(), googleReportError: null, googleReportAttempts: { increment: 1 } },
      });
      return true;
    } catch (error) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { googleReportError: message(error), googleReportAttempts: { increment: 1 } },
      });
      this.logger.warn(`Reporting sale ${payment.id} to Google Play failed: ${message(error)}`);
      return false;
    }
  }

  /** Remembers any refund, for net sales. One of a sale that carries Google's token is also sent to Google at once. A repeated webhook changes nothing. */
  async recordRefund(payment: { id: string; googleBillingToken: string | null }, refund: { id: string; amount: number; refundedAt: Date }): Promise<void> {
    await this.prisma.paymentRefund.upsert({
      where: { id: refund.id },
      create: { id: refund.id, paymentId: payment.id, amount: refund.amount, refundedAt: refund.refundedAt },
      update: {},
    });
    if (payment.googleBillingToken) await this.reportRefund(refund.id);
  }

  async reportRefund(refundId: string): Promise<boolean> {
    const refund = await this.prisma.paymentRefund.findUnique({
      where: { id: refundId },
      include: { payment: { include: { refunds: true } } },
    });
    if (!refund || refund.googleReportedAt) return !!refund;
    const { payment } = refund;
    // Google must know the sale before it can take a refund of it.
    if (!(await this.reportSale(payment.id))) return false;
    const earlier = payment.refunds.filter((other) => other.id !== refund.id && other.googleReportedAt);
    const returned = earlier.reduce((sum, other) => sum + other.amount, refund.amount);
    try {
      await this.request()({
        url: `${this.transactions()}/${encodeURIComponent(payment.id)}:refund`,
        method: 'POST',
        data: {
          refundTime: refund.refundedAt.toISOString(),
          ...(returned >= payment.amount
            ? { fullRefund: {} }
            : { partialRefund: { refundId: refund.id, refundPreTaxAmount: price(refund.amount, payment.currency) } }),
        },
      });
      await this.prisma.paymentRefund.update({
        where: { id: refund.id },
        data: { googleReportedAt: new Date(), googleReportError: null, googleReportAttempts: { increment: 1 } },
      });
      return true;
    } catch (error) {
      await this.prisma.paymentRefund.update({
        where: { id: refund.id },
        data: { googleReportError: message(error), googleReportAttempts: { increment: 1 } },
      });
      this.logger.warn(`Reporting refund ${refund.id} to Google Play failed: ${message(error)}`);
      return false;
    }
  }

  /** Sends whatever has not reached Google yet, oldest first, and raises an error for anything close to the 24-hour limit. */
  @Cron('*/10 * * * *')
  async reportPending(now = new Date()): Promise<void> {
    if (!MARKET.androidReportsToGoogle || this.running) return;
    this.running = true;
    try {
      const sales = await this.prisma.payment.findMany({
        where: { googleBillingToken: { not: null }, status: 'paid', amount: { gt: 0 }, googleReportedAt: null },
        select: { id: true, paidAt: true },
        orderBy: { paidAt: 'asc' },
        take: BATCH,
      });
      for (const sale of sales) {
        if (!(await this.reportSale(sale.id))) this.alertIfOverdue(`sale ${sale.id}`, sale.paidAt, now);
      }
      const refunds = await this.prisma.paymentRefund.findMany({
        // Every refund is in this table; only these are Google's business.
        where: { googleReportedAt: null, payment: { googleBillingToken: { not: null } } },
        select: { id: true, refundedAt: true },
        orderBy: { refundedAt: 'asc' },
        take: BATCH,
      });
      for (const refund of refunds) {
        if (!(await this.reportRefund(refund.id))) this.alertIfOverdue(`refund ${refund.id}`, refund.refundedAt, now);
      }
    } catch (error) {
      this.logger.error(`Google Play reporting run failed: ${message(error)}`);
    } finally {
      this.running = false;
    }
  }

  private alertIfOverdue(what: string, since: Date | null, now: Date): void {
    if (since && now.getTime() - since.getTime() >= OVERDUE_MS) {
      this.logger.error(`OVERDUE: ${what} has not reached Google Play; it must within 24 hours (since ${since.toISOString()})`);
    }
  }

  private transactions(): string {
    const packageName = this.config.get<string>('GOOGLE_PLAY_PACKAGE_NAME') || DEFAULT_PACKAGE;
    return `${API}/applications/${packageName}/externalTransactions`;
  }

  /** The service account's key: the JSON file's contents, as they are or in base64. */
  protected request(): PlayRequest {
    if (this.client) return this.client;
    const key = this.config.get<string>('GOOGLE_PLAY_SERVICE_ACCOUNT_KEY')?.trim();
    if (!key) throw new Error('GOOGLE_PLAY_SERVICE_ACCOUNT_KEY is not set on this server');
    let credentials: Record<string, string>;
    try {
      credentials = JSON.parse(key.startsWith('{') ? key : Buffer.from(key, 'base64').toString('utf8')) as Record<string, string>;
    } catch {
      // Never the parse error itself: it can quote the key.
      throw new Error('GOOGLE_PLAY_SERVICE_ACCOUNT_KEY is not a service account key file');
    }
    const auth = new GoogleAuth({ credentials, scopes: [SCOPE] });
    this.client = async (options) => (await auth.getClient()).request({ ...options, timeout: 20_000 });
    return this.client;
  }
}
