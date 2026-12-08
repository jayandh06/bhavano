import type { PageVisitDto } from '@bhavano/types';
import { AdminService } from './admin.service';
import { PAGE_VISIT_EXPORT_CAP, PAGE_VISIT_EXPORT_CHUNK } from './page-visit-csv';

/** The Page visits CSV export (B7): read in chunks, capped, named for its range, nothing personal in it. The database and
 * the row builder are stubbed: what's tested is the paging and the file, not the queries (those are the list's). */
function makeService(total: number) {
  const prisma = {
    visit: {
      count: jest.fn().mockResolvedValue(total),
      findMany: jest.fn().mockImplementation(({ skip, take }: { skip: number; take: number }) =>
        Promise.resolve(Array.from({ length: Math.max(0, Math.min(take, total - skip)) }, (_, i) => ({ sessionId: `s${skip + i}` }))),
      ),
    },
  };
  const none = {} as never;
  const service = new AdminService(prisma as never, none, none, none, none, none, none, none, none, none, none, none, none, none, none);
  const internals = service as unknown as {
    pageVisitWhere: () => Promise<unknown>;
    buildPageVisitItems: (rows: { sessionId: string }[]) => Promise<PageVisitDto[]>;
  };
  internals.pageVisitWhere = jest.fn().mockResolvedValue({});
  internals.buildPageVisitItems = jest.fn().mockImplementation((rows: { sessionId: string }[]) =>
    Promise.resolve(
      rows.map(
        (r) =>
          ({
            sessionId: r.sessionId,
            createdAt: '2026-12-05T12:00:00.000Z',
            userId: null,
            userEmail: 'secret@example.com',
            userPhone: '+919800000000',
            ip: '203.0.113.9',
            sessionLogins: [],
            pageViewCount: 1,
            jsConfirmedAt: null,
          }) as unknown as PageVisitDto,
      ),
    ),
  );
  return { service, prisma };
}

async function collect(lines: AsyncGenerator<string>): Promise<string> {
  let out = '';
  for await (const chunk of lines) out += chunk;
  return out;
}

describe('pageVisitExport', () => {
  it('writes a header and one line per session, a chunk at a time', async () => {
    const { service, prisma } = makeService(2_500);
    const { filename, lines } = await service.pageVisitExport({ from: '2026-12-01T00:00:00+05:30', to: '2026-12-05T23:59:59.999+05:30' } as never);
    const text = await collect(lines);
    expect(text.startsWith('﻿session_id,')).toBe(true);
    expect(text.trimEnd().split('\r\n')).toHaveLength(1 + 2_500);
    expect(prisma.visit.findMany).toHaveBeenCalledTimes(Math.ceil(2_500 / PAGE_VISIT_EXPORT_CHUNK));
    expect(filename).toMatch(/^page-visits-\w+-2026-12-01-to-2026-12-05\.csv$/);
    expect(text).not.toMatch(/secret@example\.com|\+919800000000|203\.0\.113\.9/);
  });

  it('stops at the cap and says so in the file name', async () => {
    const { service } = makeService(PAGE_VISIT_EXPORT_CAP + 5_000);
    const { filename, lines } = await service.pageVisitExport({} as never);
    const text = await collect(lines);
    expect(text.trimEnd().split('\r\n')).toHaveLength(1 + PAGE_VISIT_EXPORT_CAP);
    expect(filename).toContain(`-newest-${PAGE_VISIT_EXPORT_CAP}`);
    expect(filename).toContain('-all-to-all');
  });
});
