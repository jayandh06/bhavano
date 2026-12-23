import { Injectable, Logger } from '@nestjs/common';
import type { ApplePriceRow, ApplePrices } from '@bhavano/types/applePrices';
import {
  APPLE_BOOST_DAYS,
  appleBoostProductId,
  appleFeeAndBoostProductId,
  appleListingFeeProductId,
  type AppleBoostTier,
} from '@bhavano/types/appleProducts';
import type { PlatformFeeSettings } from '@bhavano/types/platformFeePricing';
import { MARKET } from '../../market/market-config';
import { AppStoreConnectClient, AppStoreConnectError, type AscResource } from './app-store-connect.client';

const APP_ID = '6811878602';
const TIERS: AppleBoostTier[] = ['property', 'other'];

export type AppleFees = Record<AppleBoostTier, number>;
interface PricePoint {
  id: string;
  price: number;
}
/** One price of one country, as Apple keeps it. */
interface ScheduledPrice {
  territory: string;
  point: PricePoint;
  startDate: string | null;
  endDate: string | null;
}
/** What Apple needs for one change, worked out together with the row shown in admin. */
interface Plan {
  row: ApplePriceRow;
  change?: { iapId: string; baseTerritory: string; manual: ScheduledPrice[]; point: PricePoint };
}

/** The two fees the iPhone sells; it has no product for furniture and interiors. */
export function appleFeesOf(settings: PlatformFeeSettings): AppleFees {
  return { property: settings.propertyListingFee, other: settings.coworkingPgStorageListingFee };
}

/** Apple allows only certain prices. The nearest one, and the lower of two equally near. */
export function nearestPoint(points: PricePoint[], wanted: number): PricePoint | null {
  return points.reduce<PricePoint | null>((best, point) => {
    if (point.price <= 0) return best;
    const difference = best ? Math.abs(point.price - wanted) - Math.abs(best.price - wanted) : -1;
    return difference < -1e-9 || (Math.abs(difference) <= 1e-9 && point.price < best!.price) ? point : best;
  }, null);
}

const today = () => new Date().toISOString().slice(0, 10);
const isNow = (p: ScheduledPrice) => (!p.startDate || p.startDate <= today()) && (!p.endDate || p.endDate > today());
const isOver = (p: ScheduledPrice) => !!p.endDate && p.endDate <= today();

/** Sets the iPhone's platform fee prices from the admin's fee: the fee alone, and the products that sell it together with Featured. Each country's
 * server sets its own country's price only. See docs/plans/iphone-prices-follow-admin.md. */
@Injectable()
export class ApplePricesService {
  private readonly logger = new Logger(ApplePricesService.name);
  private readonly territory = MARKET.countryCode === 'US' ? 'USA' : 'IND';
  private readonly otherMarket = MARKET.countryCode === 'US' ? 'IND' : 'USA';

  constructor(private readonly client: AppStoreConnectClient) {}

  async compare(fees: AppleFees): Promise<ApplePrices> {
    if (!this.client.isConfigured()) return { configured: false, rows: [] };
    return { configured: true, rows: (await this.plan(fees)).map((p) => p.row) };
  }

  /** Sends every price that differs, or only one product's, and answers with what stands afterwards. One product failing does not stop the rest. */
  async update(fees: AppleFees, onlyProductId?: string): Promise<ApplePrices> {
    if (!this.client.isConfigured()) return { configured: false, rows: [] };
    const plans = await this.plan(fees);
    const rows = await Promise.all(
      plans.map(async ({ row, change }): Promise<ApplePriceRow> => {
        if (row.state !== 'different' || !change || (onlyProductId && row.productId !== onlyProductId)) return row;
        try {
          await this.client.post('/v1/inAppPurchasePriceSchedules', this.scheduleRequest(change));
          this.logger.log(`iPhone price of ${row.productId} in ${this.territory}: ${row.current ?? 'none'} to ${change.point.price}`);
          return { ...row, current: change.point.price, state: 'same', note: 'Sent to Apple' };
        } catch (error) {
          this.logger.warn(`iPhone price of ${row.productId} in ${this.territory} not changed: ${this.describe(error)}`);
          return { ...row, note: this.describe(error) };
        }
      }),
    );
    return { configured: true, rows };
  }

  private describe(error: unknown): string {
    return error instanceof AppStoreConnectError ? error.message : 'Apple could not be reached';
  }

  /** Apple replaces a product's whole price list on every change, so every other country's own price, and any change it has planned, is sent back
   * as it was. Leaving one out would hand that country to Apple's automatic conversion. */
  private scheduleRequest({ iapId, baseTerritory, manual, point }: NonNullable<Plan['change']>) {
    const prices: ScheduledPrice[] = [
      ...manual
        .filter((p) => p.territory !== this.territory && !isOver(p))
        .map((p) => ({ ...p, startDate: isNow(p) ? null : p.startDate })),
      { territory: this.territory, point, startDate: null, endDate: null },
    ];
    const ref = (type: string, id: string) => ({ data: { type, id } });
    return {
      data: {
        type: 'inAppPurchasePriceSchedules',
        relationships: {
          inAppPurchase: ref('inAppPurchases', iapId),
          baseTerritory: ref('territories', baseTerritory),
          manualPrices: { data: prices.map((_, i) => ({ type: 'inAppPurchasePrices', id: `\${price${i}}` })) },
        },
      },
      included: prices.map((p, i) => ({
        type: 'inAppPurchasePrices',
        id: `\${price${i}}`,
        attributes: { startDate: p.startDate, endDate: p.endDate },
        relationships: {
          inAppPurchaseV2: ref('inAppPurchases', iapId),
          inAppPurchasePricePoint: ref('inAppPurchasePricePoints', p.point.id),
        },
      })),
    };
  }

  private async plan(fees: AppleFees): Promise<Plan[]> {
    const { data } = await this.client.list(`/v1/apps/${APP_ID}/inAppPurchasesV2?limit=200`);
    const idOf = new Map(data.map((iap) => [String(iap.attributes?.productId), iap.id]));
    const plans = await Promise.all(
      TIERS.flatMap((tier) => [
        this.planOne(idOf, fees[tier], tier, null),
        ...APPLE_BOOST_DAYS.map((days) => this.planOne(idOf, fees[tier], tier, days)),
      ]),
    );
    return plans;
  }

  private async planOne(idOf: Map<string, string>, fee: number, tier: AppleBoostTier, boostDays: 7 | 15 | 30 | null): Promise<Plan> {
    const productId = boostDays ? appleFeeAndBoostProductId(tier, boostDays) : appleListingFeeProductId(tier);
    const row: ApplePriceRow = { productId, tier, boostDays, current: null, wanted: null, target: null, state: 'unavailable', onSale: null };
    const iapId = idOf.get(productId);
    if (!iapId) return { row: { ...row, note: 'Not found in App Store Connect' } };
    try {
      const [prices, points, onSale, boostPrice] = await Promise.all([
        this.prices(iapId),
        this.points(iapId),
        this.isOnSale(iapId),
        boostDays ? this.currentPrice(idOf.get(appleBoostProductId(tier, boostDays))) : 0,
      ]);
      row.current = prices.current;
      row.onSale = onSale;
      if (fee <= 0) return { row: { ...row, state: 'no_fee' } };
      const feePoint = boostDays ? await this.feePrice(idOf.get(appleListingFeeProductId(tier)), fee) : fee;
      if (boostPrice === null || feePoint === null) return { row: { ...row, note: 'Apple has no price for Featured on its own' } };
      row.wanted = Math.round((feePoint + boostPrice) * 100) / 100;
      const point = nearestPoint(points, row.wanted);
      if (!point || !prices.baseTerritory) return { row: { ...row, note: 'Set a first price in App Store Connect' } };
      row.target = point.price;
      // A change already planned for later at Apple would undo this one, so it counts as different.
      const planned = prices.manual.some((p) => p.territory === this.territory && !isNow(p) && !isOver(p));
      row.state = row.current === point.price && !planned ? 'same' : 'different';
      return { row, change: { iapId, baseTerritory: prices.baseTerritory, manual: prices.manual, point } };
    } catch (error) {
      return { row: { ...row, note: this.describe(error) } };
    }
  }

  /** The fee as Apple will really charge it, so that the two together match the two apart. */
  private async feePrice(iapId: string | undefined, fee: number): Promise<number | null> {
    return iapId ? (nearestPoint(await this.points(iapId), fee)?.price ?? null) : null;
  }

  private async currentPrice(iapId: string | undefined): Promise<number | null> {
    return iapId ? (await this.prices(iapId)).current : null;
  }

  private async prices(iapId: string): Promise<{ current: number | null; manual: ScheduledPrice[]; baseTerritory: string | null }> {
    const schedule = `/v1/inAppPurchasePriceSchedules/${iapId}`;
    let base: { data: AscResource[] };
    try {
      base = await this.client.list(`${schedule}/baseTerritory`);
    } catch (error) {
      if (error instanceof AppStoreConnectError && error.status === 404) return { current: null, manual: [], baseTerritory: null };
      throw error;
    }
    const include = 'include=inAppPurchasePricePoint,territory&limit=200';
    const manual = this.read(await this.client.list(`${schedule}/manualPrices?${include}`));
    const own = manual.filter((p) => p.territory === this.territory);
    const automatic = async (territory: string) =>
      this.read(await this.client.list(`${schedule}/automaticPrices?filter[territory]=${territory}&${include}`));
    // No price of its own: Apple converts the base country's.
    const mine = own.length ? own : await automatic(this.territory);
    const baseTerritory = base.data[0]?.id ?? null;
    // Changing the base country's price changes every price Apple converts from it. Hold the other market's where it is.
    if (baseTerritory === this.territory && !manual.some((p) => p.territory === this.otherMarket)) {
      const held = (await automatic(this.otherMarket)).find(isNow);
      if (held) manual.push({ ...held, startDate: null, endDate: null });
    }
    return { current: mine.find(isNow)?.point.price ?? null, manual, baseTerritory };
  }

  private read({ data, included }: { data: AscResource[]; included: AscResource[] }): ScheduledPrice[] {
    const pointById = new Map(included.filter((r) => r.type === 'inAppPurchasePricePoints').map((r) => [r.id, r]));
    return data.map((price) => {
      const pointId = price.relationships?.inAppPurchasePricePoint?.data?.id;
      const territory = price.relationships?.territory?.data?.id;
      const customerPrice = pointId && pointById.get(pointId)?.attributes?.customerPrice;
      // Never guess here: a price that cannot be read could not be sent back, and would be lost.
      if (!pointId || !territory || !customerPrice) throw new AppStoreConnectError(0, 'Apple sent a price that could not be read');
      return {
        territory,
        point: { id: pointId, price: Number(customerPrice) },
        startDate: (price.attributes?.startDate as string | undefined) ?? null,
        endDate: (price.attributes?.endDate as string | undefined) ?? null,
      };
    });
  }

  private async points(iapId: string): Promise<PricePoint[]> {
    const { data } = await this.client.list(`/v2/inAppPurchases/${iapId}/pricePoints?filter[territory]=${this.territory}&limit=8000`);
    return data.map((p) => ({ id: p.id, price: Number(p.attributes?.customerPrice) })).filter((p) => Number.isFinite(p.price));
  }

  private async isOnSale(iapId: string): Promise<boolean | null> {
    try {
      const { data } = await this.client.list(`/v2/inAppPurchases/${iapId}/inAppPurchaseAvailability`);
      if (!data[0]) return null;
      const territories = await this.client.list(`/v1/inAppPurchaseAvailabilities/${data[0].id}/availableTerritories?limit=200`);
      return territories.data.some((t) => t.id === this.territory);
    } catch {
      // Only a note in admin: not a reason to refuse the price.
      return null;
    }
  }
}
