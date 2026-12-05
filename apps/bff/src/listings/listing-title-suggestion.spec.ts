import { suggestListingTitle } from '@bhavano/types/listingTitleSuggestion';
import { TITLE_MAX_LENGTH } from '@bhavano/types/listingLimits';

const base = { attributes: {}, area: 'Whitefield', city: 'Bengaluru', marketId: 'in' as const };

describe('suggestListingTitle', () => {
  it('writes type, bedrooms, furnishing, deal and place for a home', () => {
    expect(
      suggestListingTitle({ ...base, category: 'apartment', transactionType: 'rent', attributes: { bedrooms: 2, furnished: 'semi' } }),
    ).toBe('Semi-Furnished 2 BHK Apartment for Rent in Whitefield, Bengaluru');
    expect(suggestListingTitle({ ...base, category: 'house', transactionType: 'sell', attributes: { bedrooms: '7' } })).toBe(
      '5+ BHK House for Sale in Whitefield, Bengaluru',
    );
  });

  it('leaves out what is not answered yet', () => {
    expect(suggestListingTitle({ ...base, category: 'apartment', transactionType: 'rent', area: '' })).toBe('Apartment for Rent in Bengaluru');
  });

  it('says who a PG is for, and names other categories plainly', () => {
    expect(suggestListingTitle({ ...base, category: 'pg', transactionType: 'rent', attributes: { gender: 'women' } })).toBe(
      'PG for Women in Whitefield, Bengaluru',
    );
    expect(suggestListingTitle({ ...base, category: 'plot', transactionType: 'sell' })).toBe('Plot for Sale in Whitefield, Bengaluru');
    expect(suggestListingTitle({ ...base, category: 'commercial', transactionType: 'lease' })).toBe(
      'Commercial Space for Lease in Whitefield, Bengaluru',
    );
  });

  it('uses US words in the US', () => {
    expect(
      suggestListingTitle({ category: 'condo', transactionType: 'rent', attributes: { bedrooms: 1 }, area: 'Midtown', city: 'Atlanta', marketId: 'us' }),
    ).toBe('1 Bed Condo for Rent in Midtown, Atlanta');
    expect(suggestListingTitle({ category: 'plot', transactionType: 'sell', attributes: {}, area: '', city: 'Austin', marketId: 'us' })).toBe(
      'Land for Sale in Austin',
    );
  });

  it('does not repeat the city when the area is the city', () => {
    expect(suggestListingTitle({ ...base, category: 'apartment', transactionType: 'rent', area: 'bengaluru' })).toBe(
      'Apartment for Rent in bengaluru',
    );
  });

  it('suggests nothing without a category, for a requirement, or when it would be too short', () => {
    expect(suggestListingTitle({ ...base, category: null, transactionType: 'rent' })).toBeNull();
    expect(suggestListingTitle({ ...base, category: 'apartment', transactionType: 'buy' })).toBeNull();
    expect(suggestListingTitle({ ...base, category: 'interiors', transactionType: 'sell' })).toBeNull();
    expect(suggestListingTitle({ ...base, category: 'pg', transactionType: 'rent', area: '', city: '' })).toBeNull();
  });

  it('drops the city, then the place, rather than go over the limit', () => {
    const area = 'A'.repeat(TITLE_MAX_LENGTH - 30);
    const title = suggestListingTitle({ ...base, category: 'apartment', transactionType: 'rent', area, city: 'Bengaluru' });
    expect(title).toBe(`Apartment for Rent in ${area}`);
    expect(title!.length).toBeLessThanOrEqual(TITLE_MAX_LENGTH);
  });
});
