import type { AdminListingRowDto } from '@bhavano/types';
import { AdminService } from './admin.service';
import { LISTING_CSV_HEADER, LISTING_EXPORT_CAP, LISTING_EXPORT_CHUNK, listingCsvRow, withoutContacts } from './listing-csv';

const ad = (over: Partial<AdminListingRowDto> = {}): AdminListingRowDto => ({
  id: 'l1', title: 'Nice flat', status: 'active', publishState: 'live', moderationState: 'approved', adminReviewed: true,
  category: 'apartment', transactionType: 'rent', cityName: 'Bengaluru', area: 'Indiranagar', viewCount: 5, organicViewCount: 2,
  anonymousViewCount: 3, likeCount: 1, owner: { id: 'u1', name: 'Asha Rao', phone: '+919800000000' }, isBoosted: false,
  boostedUntil: null, price: '25000', priceQualifier: '/month', createdAt: '2026-12-19T06:30:00.000Z',
  updatedAt: '2026-12-19T06:30:00.000Z', expiresAt: '2027-01-19T06:30:00.000Z', ...over,
});
const cells = (over: Partial<AdminListingRowDto>) =>
  Object.fromEntries(listingCsvRow(ad(over), 'Asia/Kolkata').trimEnd().split(',').map((v, i) => [LISTING_CSV_HEADER[i], v]));

describe('listingCsvRow', () => {
  it('has one cell per column and nothing that identifies the owner', () => {
    const line = listingCsvRow(ad(), 'Asia/Kolkata');
    expect(line.trimEnd().split(',')).toHaveLength(LISTING_CSV_HEADER.length);
    expect(line).not.toMatch(/Asha|9800000000/);
    expect(cells({})).toMatchObject({ account_id: 'u1', created: '2026-12-19 12:00:00', publish_state: 'live', fee_owed: '', reviewed: 'yes' });
  });

  it('writes what an unpaid ad owes', () => {
    const awaitingPayment = {
      fee: 50, waitingMinutes: 125, checkoutsOpened: 1, lastCheckoutAt: null, remindersSent: 2, lastReminderAt: null, ownerLiveAds: 0,
    };
    expect(cells({ publishState: 'pending_checkout', previewOnly: true, awaitingPayment })).toMatchObject({
      publish_state: 'saved at Preview', fee_owed: '50', waiting_hours: '2', payment_reminders_sent: '2', owner_live_ads: '0',
    });
  });

  it('takes phone numbers and emails out of titles, and leaves prices and sizes', () => {
    expect(withoutContacts('2BHK call 98000 00000 or a.b@x.co.in')).toBe('2BHK call [phone] or [email]');
    expect(withoutContacts('Flat +91-9800000000')).toBe('Flat [phone]');
    expect(withoutContacts('3BHK 1450 sqft for 85,00,000 in 560038')).toBe('3BHK 1450 sqft for 85,00,000 in 560038');
  });
});

describe('AdminService.listingsExport', () => {
  function setup(total: number) {
    const listForAdmin = jest.fn(({ offset, limit }: { offset: number; limit: number }) =>
      Promise.resolve({ items: Array.from({ length: Math.max(0, Math.min(limit, total - offset)) }, (_, i) => ad({ id: `l${offset + i}` })), total }),
    );
    const service = Object.create(AdminService.prototype) as AdminService;
    Object.assign(service, { listingsService: { listForAdmin, countForAdmin: jest.fn().mockResolvedValue(total) } });
    return { service, listForAdmin };
  }

  it('writes every ad a chunk at a time, with the filters and order of the list, ignoring its page', async () => {
    const { service, listForAdmin } = setup(1_200);
    const { filename, lines } = await service.listingsExport({ search: 'flat', sort: 'price_asc', offset: 25, limit: 25 });
    let text = '';
    for await (const chunk of lines) text += chunk;
    expect(text.startsWith('\uFEFFlisting_id,title,')).toBe(true);
    expect(text.trimEnd().split('\r\n')).toHaveLength(1 + 1_200);
    expect(listForAdmin.mock.calls.map(([q]) => [q.offset, q.limit])).toEqual([[0, LISTING_EXPORT_CHUNK], [500, 500], [1000, 200]]);
    expect(listForAdmin).toHaveBeenCalledWith(expect.objectContaining({ search: 'flat', sort: 'price_asc' }));
    expect(filename).toMatch(/^listings-\w+-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  it('says in the name when the file was cut short', async () => {
    const { service } = setup(LISTING_EXPORT_CAP + 1);
    expect((await service.listingsExport({ limit: 25 })).filename).toContain(`-first-${LISTING_EXPORT_CAP}.csv`);
  });
});
