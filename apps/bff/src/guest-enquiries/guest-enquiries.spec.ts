import { createHash } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { moveInDateProblem } from '@bhavano/types/guestEnquiry';
import { BULK_IMPORT_OWNER_PHONE } from '../listings/bulk-import-owner';
import { CreateGuestEnquiryDto } from './dto';
import { GuestEnquiriesController } from './guest-enquiries.controller';
import { GuestEnquiriesService } from './guest-enquiries.service';

jest.mock('../market/market-config', () => {
  const { MARKETS } = jest.requireActual('@bhavano/types/market');
  return { MARKET: MARKETS.us, MARKET_TIME_ZONE: MARKETS.us.timeZone };
});

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const LISTING = {
  id: 'l1',
  slug: 'sunny-flat',
  category: 'apartment',
  title: 'Sunny flat',
  transactionType: 'rent',
  status: 'active',
  publishState: 'live',
  moderationState: 'approved',
  city: { name: 'Chicago' },
  area: { name: 'Pilsen' },
  owner: { phone: null, email: 'owner@example.com', deletedAt: null } as Record<string, unknown>,
};
const DTO = { listingId: 'l1', name: 'Rae', email: 'rae@example.com', moveInDate: inDays(30), message: 'Is it free?' };
const hash = (email: string, code: string) => createHash('sha256').update(`${email}:${code}`).digest('hex');

function make(opts: { listing?: object | null; row?: object; counts?: number[]; already?: object | null; attempts?: number; claimed?: number; sent?: boolean } = {}) {
  const counts = [...(opts.counts ?? [0, 0])];
  const prisma = {
    listing: { findUnique: jest.fn().mockResolvedValue(opts.listing === undefined ? LISTING : opts.listing) },
    suppressionEntry: { findUnique: jest.fn().mockResolvedValue(null), deleteMany: jest.fn() },
    guestEnquiry: {
      count: jest.fn().mockImplementation(() => Promise.resolve(counts.shift())),
      findFirst: jest.fn().mockResolvedValue(opts.already ?? null),
      create: jest.fn().mockResolvedValue({ id: 'e1' }),
      findUnique: jest.fn().mockResolvedValue({
        id: 'e1', listingId: 'l1', name: 'Rae', email: 'rae@example.com', message: 'Is it free?', moveInDate: new Date('2027-02-01T00:00:00Z'),
        codeHash: hash('rae@example.com', '123456'), codeExpires: new Date(Date.now() + 60_000), deliveredAt: null, ...opts.row,
      }),
      updateMany: jest.fn().mockResolvedValueOnce({ count: opts.attempts ?? 1 }).mockResolvedValueOnce({ count: opts.claimed ?? 1 }),
      update: jest.fn(),
    },
  };
  const email = { send: jest.fn().mockResolvedValue(opts.sent ?? true) };
  return { service: new GuestEnquiriesService(prisma as never, email as never), prisma, email };
}

describe('guest enquiries', () => {
  it('sends a code to the visitor, never what they typed, and tells the owner nothing yet', async () => {
    const { service, email } = make();
    await expect(service.create(DTO)).resolves.toEqual({ id: 'e1' });
    expect(email.send).toHaveBeenCalledTimes(1);
    const [to, subject, text, options] = email.send.mock.calls[0] as [string, string, string, { html: string }];
    expect(to).toBe('rae@example.com');
    expect(`${subject}${text}${options.html}`).not.toMatch(/Is it free|Rae\b/);
  });

  it('refuses an unclaimed import: that agent never agreed to hear from us', async () => {
    const { service, email } = make({ listing: { ...LISTING, owner: { ...LISTING.owner, phone: BULK_IMPORT_OWNER_PHONE } } });
    await expect(service.create(DTO)).rejects.toThrow(/hasn't verified/);
    expect(email.send).not.toHaveBeenCalled();
  });

  it.each([
    ['a closed listing', { listing: { ...LISTING, status: 'rented' } }, /no longer available/],
    ['a missing listing', { listing: null }, /no longer available/],
    ['an owner without an email', { listing: { ...LISTING, owner: { ...LISTING.owner, email: null } } }, /signing in/],
    ['a second enquiry the same day', { already: { id: 'x' } }, /already sent/],
    ['too many codes in an hour', { counts: [5, 0] }, /Too many/],
  ])('refuses %s', async (_, opts, message) => {
    const { service, email } = make(opts);
    await expect(service.create(DTO)).rejects.toThrow(message);
    expect(email.send).not.toHaveBeenCalled();
  });

  it('asks for the move-in date on a rental only', async () => {
    await expect(make().service.create({ ...DTO, moveInDate: undefined })).rejects.toThrow(/move in/);
    await expect(make({ listing: { ...LISTING, transactionType: 'sell' } }).service.create({ ...DTO, moveInDate: undefined })).resolves.toEqual({ id: 'e1' });
  });

  it('delivers with the right code, replies going to the visitor', async () => {
    const { service, email } = make();
    await expect(service.confirm('e1', '123456')).resolves.toEqual({ delivered: true });
    const [to, , text, options] = email.send.mock.calls[0] as [string, string, string, { replyTo: string }];
    expect(to).toBe('owner@example.com');
    expect(options.replyTo).toBe('rae@example.com');
    expect(text).toContain('February 1, 2027');
    expect(text).toContain('/chicago/pilsen/rent-lease/apartment/sunny-flat-l1');
  });

  it.each([
    ['a wrong code', {}, '654321', /Incorrect/],
    ['an expired code', { row: { codeExpires: new Date(Date.now() - 1) } }, '123456', /expired/],
    ['a code tried too often', { attempts: 0 }, '123456', /Too many attempts/],
    ['a listing closed since', { listing: { ...LISTING, status: 'rented' } }, '123456', /no longer available/],
  ])('does not deliver on %s', async (_, opts, code, message) => {
    const { service, email } = make(opts);
    await expect(service.confirm('e1', code)).rejects.toThrow(message);
    expect(email.send).not.toHaveBeenCalled();
  });

  it('does not email the owner twice', async () => {
    const twice = make({ claimed: 0 });
    await twice.service.confirm('e1', '123456');
    expect(twice.email.send).not.toHaveBeenCalled();
    const done = make({ row: { deliveredAt: new Date() } });
    await done.service.confirm('e1', '123456');
    expect(done.email.send).not.toHaveBeenCalled();
  });

  it('says so when the owner could not be emailed, and lets the code be tried again', async () => {
    const { service, prisma } = make({ sent: false });
    await expect(service.confirm('e1', '123456')).rejects.toThrow(/couldn't reach/);
    expect(prisma.guestEnquiry.update).toHaveBeenCalledWith({ where: { id: 'e1' }, data: { deliveredAt: null } });
  });

  it('drops a filled honeypot without saving', async () => {
    const service = { create: jest.fn() };
    await expect(new GuestEnquiriesController(service as never).create({ ...DTO, fax: 'x' })).resolves.toEqual({ id: 'discarded' });
    expect(service.create).not.toHaveBeenCalled();
  });

  it('keeps a name to one line, since it goes into a subject', async () => {
    const dto = plainToInstance(CreateGuestEnquiryDto, { ...DTO, name: ' Rae\r\nBcc: x@example.com ', email: ' Rae@Example.com ' });
    expect(await validate(dto)).toEqual([]);
    expect(dto.name).toBe('Rae Bcc: x@example.com');
    expect(dto.email).toBe('rae@example.com');
  });

  it('checks the move-in date', () => {
    expect(moveInDateProblem('2027-01-10', '2027-01-10')).toBeNull();
    expect(moveInDateProblem('2027-01-09', '2027-01-10')).toMatch(/passed/);
    expect(moveInDateProblem('2027-02-31', '2027-01-10')).toMatch(/valid/);
    expect(moveInDateProblem('2030-01-01', '2027-01-10')).toMatch(/two years/);
  });
});
