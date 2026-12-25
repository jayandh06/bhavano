import type { AdminListingRowDto } from '@bhavano/types';
import { csvLine, marketDateTime } from './page-visit-csv';

/** The most rows one Listings export writes. Past it the file holds the first rows in the chosen sort and its name says so. */
export const LISTING_EXPORT_CAP = 50_000;

/** Rows read and written per round trip while exporting. */
export const LISTING_EXPORT_CHUNK = 500;

/** The export's columns. **No owner name, email or phone**, as decided for the Page visits export: the file leaves the system, so it
 * carries only the opaque account id. Add a column here and in `listingCsvRow` together. */
export const LISTING_CSV_HEADER = [
  'listing_id',
  'title',
  'category',
  'transaction',
  'city',
  'area',
  'price',
  'price_qualifier',
  'listing_status',
  'publish_state',
  'going_live_at',
  'moderation',
  'reviewed',
  'created',
  'modified',
  'expires',
  'source',
  'claimed_via',
  'featured_now',
  'ever_featured',
  'featured_until',
  'posted_notification_sent',
  'views',
  'unique_signed_in_views',
  'anonymous_views',
  'likes',
  'messages',
  'account_id',
  'fee_owed',
  'waiting_hours',
  'payment_windows_opened',
  'payment_reminders_sent',
  'owner_live_ads',
] as const;

const PUBLISH_STATE_WORDS: Record<AdminListingRowDto['publishState'], string> = {
  live: 'live',
  pending_checkout: 'payment pending',
  awaiting_claim: 'awaiting claim',
  scheduled: 'scheduled',
};

/** Sellers sometimes type a phone number or email into the title. */
export function withoutContacts(text: string): string {
  return text
    .replace(/[^\s@,;:()]+@[^\s@,;:()]+\.[a-z]{2,}/gi, '[email]')
    .replace(/\+?\d(?:[\s.()-]{0,2}\d){9,}/g, '[phone]');
}

/** One ad as a CSV line, in `LISTING_CSV_HEADER` order. */
export function listingCsvRow(ad: AdminListingRowDto, timeZone: string): string {
  const when = (iso: string | null | undefined) => (iso ? marketDateTime(iso, timeZone) : null);
  const unpaid = ad.awaitingPayment;
  return csvLine([
    ad.id,
    withoutContacts(ad.title),
    ad.category,
    ad.transactionType,
    ad.cityName,
    ad.area,
    ad.price,
    ad.priceQualifier,
    ad.status,
    ad.photosPending ? 'waiting for photos' : ad.publishState === 'pending_checkout' && ad.previewOnly ? 'saved at Preview' : PUBLISH_STATE_WORDS[ad.publishState],
    when(ad.publishAt),
    ad.moderationState,
    ad.adminReviewed,
    when(ad.createdAt),
    when(ad.updatedAt),
    when(ad.expiresAt),
    ad.source,
    ad.claimSource,
    ad.isBoosted,
    ad.everFeatured ?? false,
    when(ad.boostedUntil),
    ad.postedNotificationSent ?? false,
    ad.viewCount,
    ad.organicViewCount,
    ad.anonymousViewCount,
    ad.likeCount,
    ad.messageCount ?? 0,
    ad.owner.id,
    unpaid?.fee,
    unpaid && Math.floor(unpaid.waitingMinutes / 60),
    unpaid?.checkoutsOpened,
    unpaid?.remindersSent,
    unpaid?.ownerLiveAds,
  ]);
}
