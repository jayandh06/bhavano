import { previousPeriod } from './page-visit-period';

describe('previousPeriod', () => {
  it('is the same number of whole IST days, ending just before the range starts', () => {
    const prev = previousPeriod('2026-11-29T00:00:00+05:30', '2026-12-05T23:59:59.999+05:30');
    expect(prev).toEqual({
      from: new Date('2026-11-22T00:00:00+05:30').toISOString(),
      to: new Date('2026-11-28T23:59:59.999+05:30').toISOString(),
    });
  });

  it('is null for an open-ended, invalid or reversed range', () => {
    expect(previousPeriod(undefined, '2026-12-05T23:59:59.999+05:30')).toBeNull();
    expect(previousPeriod('nonsense', '2026-12-05T23:59:59.999+05:30')).toBeNull();
    expect(previousPeriod('2026-12-05T00:00:00+05:30', '2026-12-01T00:00:00+05:30')).toBeNull();
  });
});
