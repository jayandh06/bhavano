import { toE164 as marketE164 } from '@bhavano/types/market';
import { MARKET } from '../market/market-config';
import { toE164 as indiaE164 } from '../outreach/phone';

/** India's Google Ads account. Its conversion action ids are the constants in google-ads-conversion.provider.ts. */
const INDIA_CUSTOMER_ID = '4214066478';

/** "Platform fee purchase": a posting fee paid with no Featured. Empty until ads_create_offline_conversion_actions.py has created
 * the action in the live account; a fee-only sale is reported as "Boost purchase" while it is. Here, not beside the other ids,
 * because the map below needs it and the provider imports this file. */
export const PLATFORM_FEE_CONVERSION_ACTION_ID: string = '';

/**
 * Callers name a conversion by India's action id. Any other market reads its own account's id for the same conversion from
 * these settings, so it can never report into India's account. See docs/plans/us-google-ads.md.
 */
const SETTING_BY_INDIA_ACTION_ID: Record<string, string> = {
  '7750776144': 'GOOGLE_ADS_SIGNUP_ACTION_ID',
  '7750575968': 'GOOGLE_ADS_POST_AD_ACTION_ID',
  '7912011079': 'GOOGLE_ADS_CONTACT_UNLOCK_ACTION_ID',
  '7781548730': 'GOOGLE_ADS_FEATURED_PURCHASE_ACTION_ID',
  '7781653126': 'GOOGLE_ADS_CREDITS_PURCHASE_ACTION_ID',
  '7781648601': 'GOOGLE_ADS_SUBSCRIPTION_PURCHASE_ACTION_ID',
  [PLATFORM_FEE_CONVERSION_ACTION_ID]: 'GOOGLE_ADS_PLATFORM_FEE_ACTION_ID',
};

export interface AdsDestination {
  customerId: string;
  conversionActionId: string;
}

/** The Google Ads account of this market, digits only; null where it has none. */
export function adsCustomerId(setting: (name: string) => string | undefined): string | null {
  if (MARKET.id === 'in') return INDIA_CUSTOMER_ID;
  return setting('GOOGLE_ADS_CUSTOMER_ID')?.replace(/-/g, '').trim() || null;
}

/** Where a conversion is reported, or null where this market has no account or no action for it: nothing is sent then. */
export function adsDestination(indiaActionId: string, setting: (name: string) => string | undefined): AdsDestination | null {
  if (MARKET.id === 'in') return { customerId: INDIA_CUSTOMER_ID, conversionActionId: indiaActionId };
  const name = SETTING_BY_INDIA_ACTION_ID[indiaActionId];
  const customerId = adsCustomerId(setting);
  const conversionActionId = name ? setting(name)?.trim() : undefined;
  return customerId && conversionActionId ? { customerId, conversionActionId } : null;
}

/** A stored phone number as E.164 in this deployment's market, for the ad platforms' hashed matching; null when it is not one. */
export function adsPhone(raw: string | null | undefined): string | null {
  return MARKET.id === 'in' ? indiaE164(raw) : marketE164(MARKET.id, raw);
}
