import { NotFoundException } from '@nestjs/common';
import { PREVIEW_PROJECT } from '@bhavano/types/sponsored';
import { ProjectsService } from './projects.service';

describe('ProjectsService', () => {
  const createMany = jest.fn();
  const upsert = jest.fn();
  const send = jest.fn();
  const service = new ProjectsService(
    { projectEnquiry: { createMany }, sponsorStat: { upsert } } as never,
    { send } as never,
  );
  const slug = PREVIEW_PROJECT.slug;
  const args = { name: ' Asha ', phone: '9876543210' };
  const before = process.env.SPONSORED_PREVIEW;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SPONSORED_PREVIEW = '1';
    createMany.mockResolvedValue({ count: 1 });
  });
  afterAll(() => {
    process.env.SPONSORED_PREVIEW = before;
  });

  it('stores the enquiry with the consent sentence and emails the team', async () => {
    await service.enquire(slug, args);
    expect(createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          projectSlug: slug,
          name: 'Asha',
          phone: '9876543210',
          consentText: expect.stringContaining('Example Builders'),
        }),
      ],
      skipDuplicates: true,
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('does not email the same enquiry twice', async () => {
    createMany.mockResolvedValue({ count: 0 });
    await expect(service.enquire(slug, args)).resolves.toEqual({ ok: true });
    expect(send).not.toHaveBeenCalled();
  });

  it('refuses a project that is not running', async () => {
    await expect(service.enquire('no-such-project', args)).rejects.toThrow(NotFoundException);
    process.env.SPONSORED_PREVIEW = '';
    await expect(service.record(slug, 'browse', 'view')).rejects.toThrow(NotFoundException);
    expect(createMany).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });

  it('adds a click to the day', async () => {
    await service.record(slug, 'browse', 'click');
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ update: { clicks: { increment: 1 } } }));
  });
});
