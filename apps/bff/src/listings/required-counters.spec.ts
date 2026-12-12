import type { ListingCategory } from '@bhavano/types';
import { categoryFieldsFor, defaultAttributesFor, listingAttributeIssues, withoutSeededZeros } from '@bhavano/types/categoryFields';
import { MARKETS, type MarketId } from '@bhavano/types/market';
import { postableTransactionTypes } from '@bhavano/types/postingRules';

/** A required counter nobody touched must be asked for; a 0 the seller chose (studio, 1 RK) must pass. See
 * docs/plans/required-counters-start-blank.md. */
const CASES = (['in', 'us'] as MarketId[]).flatMap((marketId) =>
  MARKETS[marketId].categories.flatMap((category: ListingCategory) =>
    postableTransactionTypes(category, marketId).map((transactionType) => ({ marketId, category, transactionType })),
  ),
);
const requiredKeys = (category: ListingCategory, marketId: MarketId) =>
  categoryFieldsFor(category, marketId)
    .filter((f) => f.required && f.type === 'number' && !f.dependsOn)
    .map((f) => f.key);

describe('required counters', () => {
  it.each(CASES)('asks for every untouched required number: $marketId $category $transactionType', ({ marketId, category, transactionType }) => {
    const start = defaultAttributesFor(category, marketId);
    const asked = listingAttributeIssues(category, transactionType, start, null, marketId).map((i) => i.key);
    for (const key of requiredKeys(category, marketId)) {
      expect(start[key]).toBeUndefined();
      expect(asked).toContain(key);
    }
  });

  it.each(['in', 'us'] as MarketId[])('asks an apartment for bedrooms and bathrooms, and takes 0 as an answer: %s', (marketId) => {
    const start = defaultAttributesFor('apartment', marketId);
    const messages = (attributes: Record<string, string>) =>
      listingAttributeIssues('apartment', 'rent', attributes, null, marketId).filter((i) => i.key === 'bedrooms' || i.key === 'bathrooms');
    expect(messages(start)).toHaveLength(2);
    // What a studio's seller picks, and what apps already installed send untouched.
    expect(messages({ ...start, bedrooms: '0', bathrooms: '0' })).toEqual([]);
  });

  it.each(['in', 'us'] as MarketId[])('drops only the required zeros from a draft of the older form: %s', (marketId) => {
    const start = defaultAttributesFor('apartment', marketId);
    expect(withoutSeededZeros('apartment', { ...start, bedrooms: '0', bathrooms: '2' }, marketId)).toEqual({ ...start, bathrooms: '2' });
  });
});
