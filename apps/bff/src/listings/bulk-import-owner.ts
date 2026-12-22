import type { Prisma } from '@prisma/client';
import type { MarketId } from '@bhavano/types/market';

/** Phone of the system account that bulk_upload_listings.py, OutreachService.createListingFromContact
 * and admin-assisted posting create listings under, until the real owner claims them. Same value as
 * apps/bff/prisma/seedBulkImportOwner.ts. Nobody answers this number. */
export const BULK_IMPORT_OWNER_PHONE = '9000000002';

/** Shown instead of a contact reveal or a first message on a listing still owned by the Bulk Import
 * account: the business hasn't claimed it, so nobody would receive either. */
export const OWNER_UNVERIFIED_MESSAGE =
  "The owner hasn't verified this listing yet, so they can't be contacted through Bhavano.";

export function isBulkImportOwner(
  owner: { phone: string | null } | null | undefined,
): boolean {
  return owner?.phone === BULK_IMPORT_OWNER_PHONE;
}

/** US: leaves out listings nobody can contact (an unclaimed import with no phone or email on file), to be ANDed into every
 * public query that offers listings to browse. The listing's own address keeps working, and it comes back by itself once a
 * contact is added or the owner claims it. Empty for India, where such listings stay visible.
 * Written as "one of these is true" on purpose: a NOT over the owner's phone is NULL in SQL for an owner without a phone,
 * which is every US owner, and would hide their ads too. See docs/plans/us-fix-first.md. */
export function contactableListingFilters(
  marketId: MarketId,
): Prisma.ListingWhereInput[] {
  if (marketId !== 'us') return [];
  return [
    {
      OR: [
        { owner: { phone: null } },
        { owner: { phone: { not: BULK_IMPORT_OWNER_PHONE } } },
        { claimContact: { phone: { gt: '' } } },
        { claimContact: { email: { gt: '' } } },
      ],
    },
  ];
}

/** The same test on a loaded row. */
export function isUncontactable(listing: {
  owner?: { phone: string | null } | null;
  claimContact?: { phone: string | null; email: string | null } | null;
}): boolean {
  return (
    isBulkImportOwner(listing.owner) &&
    !listing.claimContact?.phone &&
    !listing.claimContact?.email
  );
}
