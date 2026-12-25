import { BadRequestException } from '@nestjs/common';
import type { ListingCategory } from '@bhavano/types';
import { platformFeeApplies, platformFeeFor, type PlatformFeeSettings } from '@bhavano/types/platformFeePricing';
import { MIN_PHOTOS } from '@bhavano/types/photoLimits';
import { MARKET } from '../market/market-config';
import { PLATFORM_FEE_SETTINGS_ID } from '../plans/plans.constants';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Whether a new ad must wait in `pending_checkout` until something is paid: a listing fee for its category, or the boost the seller chose.
 * Never where nothing can be bought, whatever the settings say, or the ad would wait for a payment that cannot be made. The admin's
 * "publish with payment pending" switch lets it go live anyway.
 */
export function holdsForPayment(category: ListingCategory, settings: PlatformFeeSettings, wantsBoost: boolean): boolean {
  if (!MARKET.paymentsEnabled || settings.allowLivePublishWithPendingPayment) return false;
  return platformFeeApplies(category, settings) || wantsBoost;
}

/** The platform fee this ad owes as the settings stand now; 0 when it owes none. */
export function unpaidFeeFor(listing: { publishState: string; category: ListingCategory }, settings: PlatformFeeSettings): number {
  if (listing.publishState !== 'pending_checkout' || !holdsForPayment(listing.category, settings, false)) return 0;
  return platformFeeFor(listing.category, settings);
}

export const UNPAID_FEE_MESSAGE = "This ad's platform fee is not paid yet. Pay it to publish the ad first.";

export const PHOTOS_NEEDED_MESSAGE = `Add at least ${MIN_PHOTOS} photos first. Your ad is saved, and can go live once they are added.`;

/** Guards every purchase that would put a held ad live: no money is taken for one saved to add photos later until they are there. */
export function assertHasPhotos(listing: { photosPending?: boolean }): void {
  if (listing.photosPending) throw new BadRequestException(PHOTOS_NEEDED_MESSAGE);
}

/** Whether a held ad is waiting for its platform fee, as the settings stand now. A paid fee publishes the ad, so a held ad in a
 * category with a fee has not paid it. */
export async function owesPlatformFee(prisma: PrismaService, listing: { publishState: string; category: ListingCategory }): Promise<boolean> {
  if (listing.publishState !== 'pending_checkout') return false;
  const settings = await prisma.platformFeeSetting.findUnique({ where: { id: PLATFORM_FEE_SETTINGS_ID } });
  return !!settings && holdsForPayment(listing.category, settings, false);
}

/** Guards every way of putting a held ad live, or buying something that would, that does not itself collect the fee. */
export async function assertNoUnpaidFee(prisma: PrismaService, listing: { publishState: string; category: ListingCategory }): Promise<void> {
  if (await owesPlatformFee(prisma, listing)) throw new BadRequestException(UNPAID_FEE_MESSAGE);
}
