import { BULK_IMPORT_OWNER_PHONE, contactableListingFilters, isUncontactable } from './bulk-import-owner';

const BULK = { phone: BULK_IMPORT_OWNER_PHONE };

describe('listings nobody can contact', () => {
  it('are hidden from browsing in the US only', () => {
    expect(contactableListingFilters('in')).toEqual([]);
    expect(contactableListingFilters('us')).toHaveLength(1);
  });

  it('keeps an owner without a phone, which is every US owner: a NOT on the phone would drop them', () => {
    const [filter] = contactableListingFilters('us');
    expect(filter.NOT).toBeUndefined();
    expect(filter.OR).toContainEqual({ owner: { phone: null } });
  });

  it('are unclaimed imports with neither phone nor email', () => {
    expect(isUncontactable({ owner: BULK, claimContact: null })).toBe(true);
    expect(isUncontactable({ owner: BULK, claimContact: { phone: '', email: null } })).toBe(true);
    expect(isUncontactable({ owner: BULK, claimContact: { phone: null, email: 'a@example.com' } })).toBe(false);
    expect(isUncontactable({ owner: { phone: null }, claimContact: null })).toBe(false);
  });
});
