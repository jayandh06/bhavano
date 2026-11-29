import {
  AMENITY_KEYS,
  amenityBadgeLabel,
  amenityFieldsFor,
  categoryFieldsFor,
  listingAttributeIssues,
  listingCompleteness,
  pruneHiddenAttributes,
} from '@bhavano/types/categoryFields';
import { MARKETS } from '@bhavano/types/market';

/** Private or community pool on a US house or townhouse (docs/plans/us-listing-model.md, "Pool type"). */

const keys = (category: Parameters<typeof categoryFieldsFor>[0], market: 'in' | 'us') => categoryFieldsFor(category, market).map((f) => f.key);

describe('pool type', () => {
  it('is asked on US houses and townhouses only', () => {
    for (const category of ['house', 'townhouse'] as const) expect(keys(category, 'us')).toContain('poolType');
    for (const category of MARKETS.us.categories.filter((c) => c !== 'house' && c !== 'townhouse')) {
      expect(keys(category, 'us')).not.toContain('poolType');
    }
    for (const category of MARKETS.in.categories) expect(keys(category, 'in')).not.toContain('poolType');
  });

  it('comes after every amenity, so the switches stay together', () => {
    for (const category of ['house', 'townhouse'] as const) {
      const section = categoryFieldsFor(category, 'us').filter((f) => f.section === 'amenities').map((f) => f.key);
      expect(section[section.length - 1]).toBe('poolType');
    }
  });

  it('is kept only while Pool is ticked, and never required', () => {
    const prune = (attributes: Record<string, string>) => pruneHiddenAttributes('house', 'sell', attributes, 'us');
    expect(prune({ swimmingPool: 'yes', poolType: 'private' })).toEqual({ swimmingPool: 'yes', poolType: 'private' });
    expect(prune({ swimmingPool: 'no', poolType: 'private' })).toEqual({ swimmingPool: 'no' });
    const issues = listingAttributeIssues('house', 'sell', { swimmingPool: 'yes' }, undefined, 'us');
    expect(issues.filter((issue) => issue.key === 'poolType')).toEqual([]);
    expect(listingCompleteness('house', 'sell', { swimmingPool: 'yes' }, 'us').missing).not.toContain('Pool type');
  });

  it('refuses a type that is not offered', () => {
    const issues = listingAttributeIssues('house', 'sell', { swimmingPool: 'yes', poolType: 'indoor' }, undefined, 'us');
    expect(issues.map((issue) => issue.key)).toContain('poolType');
  });

  it('is not an amenity to search or ask for, while Pool still is', () => {
    const amenities = amenityFieldsFor('house', 'us').map((f) => f.key);
    expect(amenities).toContain('swimmingPool');
    expect(amenities).not.toContain('poolType');
    expect(AMENITY_KEYS).not.toContain('poolType');
    expect(amenityFieldsFor('house', 'in').map((f) => f.key)).toContain('swimmingPool');
  });

  it('is said on the listing’s pool badge', () => {
    const pool = categoryFieldsFor('house', 'us').find((f) => f.key === 'swimmingPool')!;
    expect(amenityBadgeLabel(pool, { poolType: 'private' })).toBe('Private pool');
    expect(amenityBadgeLabel(pool, { poolType: 'community' })).toBe('Community pool');
    expect(amenityBadgeLabel(pool, {})).toBe('Pool');
    expect(amenityBadgeLabel({ key: 'gym', label: 'Fitness center' }, { poolType: 'private' })).toBe('Fitness center');
  });
});
