import { dailyVisitCounts, dayIn } from './page-visit-daily';

const IST = 'Asia/Kolkata';

describe('dayIn', () => {
  it('uses the market day, not UTC', () => {
    // 20:00 UTC on the 1st is 01:30 IST on the 2nd, and still the 1st in New York.
    const at = new Date('2026-12-01T20:00:00Z');
    expect(dayIn(at, IST)).toBe('2026-12-02');
    expect(dayIn(at, 'America/New_York')).toBe('2026-12-01');
  });
});

describe('dailyVisitCounts', () => {
  const at = (iso: string) => new Date(iso);

  it('counts sessions and logged-in sessions per day, filling quiet days with zero', () => {
    const points = dailyVisitCounts(
      [
        { at: at('2026-12-03T06:00:00Z'), userId: 'u1' },
        { at: at('2026-12-03T05:00:00Z'), userId: null },
        { at: at('2026-12-01T06:00:00Z'), userId: null },
      ],
      { from: '2026-12-01T00:00:00+05:30', to: '2026-12-04T23:59:59+05:30', timeZone: IST, capped: false },
    );
    expect(points).toEqual([
      { day: '2026-12-01', sessions: 1, loggedIn: 0 },
      { day: '2026-12-02', sessions: 0, loggedIn: 0 },
      { day: '2026-12-03', sessions: 2, loggedIn: 1 },
      { day: '2026-12-04', sessions: 0, loggedIn: 0 },
    ]);
  });

  it('without a date range, spans the days it saw', () => {
    const points = dailyVisitCounts(
      [
        { at: at('2026-12-02T06:00:00Z'), userId: null },
        { at: at('2026-12-01T06:00:00Z'), userId: null },
      ],
      { timeZone: IST, capped: false },
    );
    expect(points.map((p) => p.day)).toEqual(['2026-12-01', '2026-12-02']);
  });

  it('when capped, drops the partial oldest day and everything before it', () => {
    const points = dailyVisitCounts(
      [
        { at: at('2026-12-03T06:00:00Z'), userId: null },
        { at: at('2026-12-02T06:00:00Z'), userId: null },
      ],
      { from: '2026-11-25T00:00:00+05:30', to: '2026-12-03T23:59:59+05:30', timeZone: IST, capped: true },
    );
    expect(points.map((p) => p.day)).toEqual(['2026-12-03']);
  });

  it('returns nothing for an empty result with no range', () => {
    expect(dailyVisitCounts([], { timeZone: IST, capped: false })).toEqual([]);
  });
});
