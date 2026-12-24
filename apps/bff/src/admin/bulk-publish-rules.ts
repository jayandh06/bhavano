import type { BulkPublishKind } from '@bhavano/types/bulkPublish';

export interface BulkPublishFacts {
  publishState: 'live' | 'pending_checkout' | 'awaiting_claim' | 'scheduled';
  previewOnly: boolean;
  photosPending: boolean;
  status: string;
  moderationState: string;
  ownerDeleted: boolean;
}

/** Whether staff may put this ad live as part of a batch, and which kind of unpublished ad it is. Stricter than the single-ad
 * screen, where staff have the whole ad in front of them. */
export function bulkPublishEligibility(
  ad: BulkPublishFacts,
): { kind: BulkPublishKind; skipReason: null } | { kind: null; skipReason: string } {
  const skip = (skipReason: string) => ({ kind: null, skipReason });
  if (ad.publishState === 'live') return skip('Already live');
  if (ad.publishState === 'awaiting_claim') return skip('Waiting for the seller to claim it');
  if (ad.ownerDeleted) return skip("The owner's account is deleted");
  if (ad.moderationState === 'flagged') return skip('Flagged');
  if (ad.status !== 'active') return skip(`Marked ${ad.status}`);
  if (ad.photosPending) return skip('Waiting for photos');
  if (ad.publishState === 'scheduled') return { kind: 'scheduled', skipReason: null };
  return { kind: ad.previewOnly ? 'preview' : 'payment', skipReason: null };
}
