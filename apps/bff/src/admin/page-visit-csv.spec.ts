import type { PageVisitDto } from '@bhavano/types';
import { csvCell, marketDateTime, PAGE_VISIT_CSV_HEADER, pageVisitCsvRow } from './page-visit-csv';

function visit(over: Partial<PageVisitDto> = {}): PageVisitDto {
  return {
    id: 'v1',
    sessionId: 's1',
    createdAt: '2026-12-05T12:00:00.000Z',
    lastActivityAt: '2026-12-05T12:45:02.000Z',
    userId: 'u1',
    userName: 'Asha Rao',
    userPhone: '+919800000000',
    userEmail: 'asha@example.com',
    userDeleted: false,
    source: 'google',
    medium: 'cpc',
    campaign: 'diwali',
    campaignId: '111',
    campaignName: 'Sell Villa',
    landingPath: '/bengaluru/buy',
    ip: '203.0.113.9',
    ipCity: 'Bengaluru',
    ipRegion: 'Karnataka',
    ipCountry: 'IN',
    deviceType: 'mobile',
    os: 'android',
    jsConfirmedAt: '2026-12-05T12:00:01.000Z',
    pageViewCount: 7,
    sessionLogins: [{ userId: 'u2', name: 'Other', phone: '+919811111111', email: 'other@example.com', deleted: false, method: 'otp', createdAt: '2026-12-05T12:01:00.000Z' } as unknown as PageVisitDto['sessionLogins'][number]],
    highlights: { ad: 'live', featured: null, requirement: null, purchased: true, purchasedInSession: true, activePurchase: false },
    ...over,
  };
}

describe('csvCell', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell(null)).toBe('');
    expect(csvCell(true)).toBe('yes');
  });

  it('defuses values a spreadsheet would run as a formula', () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('@sum')).toBe("'@sum");
    expect(csvCell('/post')).toBe('/post');
  });
});

describe('pageVisitCsvRow', () => {
  it('never writes email, phone, IP or a name', () => {
    const line = pageVisitCsvRow(visit(), 'Asia/Kolkata');
    for (const secret of ['asha@example.com', '+919800000000', '203.0.113.9', 'Asha Rao', 'other@example.com', '+919811111111', 'Other']) {
      expect(line).not.toContain(secret);
    }
    expect(PAGE_VISIT_CSV_HEADER.join(',')).not.toMatch(/email|phone|ip\b|name/);
  });

  it('writes the columns in header order, in market time', () => {
    const cells = pageVisitCsvRow(visit(), 'Asia/Kolkata').trimEnd().split(',');
    expect(cells).toHaveLength(PAGE_VISIT_CSV_HEADER.length);
    const row = Object.fromEntries(PAGE_VISIT_CSV_HEADER.map((h, i) => [h, cells[i]]));
    expect(row).toMatchObject({
      session_id: 's1',
      started: '2026-12-05 17:30:00',
      last_active: '2026-12-05 18:15:02',
      logged_in: 'yes',
      account_id: 'u1',
      accounts_in_session: '2',
      pages: '7',
      campaign: 'Sell Villa',
      city: 'Bengaluru',
      js_confirmed: 'yes',
      highlights: 'paid in this visit; ad live',
    });
  });
});

describe('marketDateTime', () => {
  it('uses the market time zone', () => {
    expect(marketDateTime('2026-12-05T12:00:00.000Z', 'America/New_York')).toBe('2026-12-05 07:00:00');
  });
});
