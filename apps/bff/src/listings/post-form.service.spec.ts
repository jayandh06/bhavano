import { DEFAULT_POST_FORM_SETTINGS, POST_FORM_SETTINGS_ID, PostFormService } from './post-form.service';
import type { PrismaService } from '../prisma/prisma.service';

function makeService(postFormSetting: Record<string, jest.Mock>) {
  return new PostFormService({ postFormSetting } as unknown as PrismaService);
}

describe('PostFormService.getSettings', () => {
  it('returns the stored shares', async () => {
    const findUnique = jest.fn().mockResolvedValue({ id: POST_FORM_SETTINGS_ID, v2Percent: 50, guidedPercent: 10, appGuidedPercent: 20, mapMovePercent: 50 });
    const create = jest.fn();
    expect(await makeService({ findUnique, create }).getSettings()).toEqual({ v2Percent: 50, guidedPercent: 10, appGuidedPercent: 20, mapMovePercent: 50 });
    expect(create).not.toHaveBeenCalled();
  });

  it('creates the row with nobody on the new forms the first time, so deploying never changes what visitors see', async () => {
    const findUnique = jest.fn().mockResolvedValue(null);
    const create = jest.fn(({ data }: { data: object }) => Promise.resolve(data));
    expect(await makeService({ findUnique, create }).getSettings()).toEqual({ v2Percent: 0, guidedPercent: 0, appGuidedPercent: 0, mapMovePercent: 0 });
    expect(create).toHaveBeenCalledWith({ data: { id: POST_FORM_SETTINGS_ID, ...DEFAULT_POST_FORM_SETTINGS } });
  });

  it('never reports a share outside 0 to 100, even from a bad row', async () => {
    for (const [stored, expected] of [
      [250, 100],
      [-5, 0],
      [12.5, 0],
    ] as const) {
      const findUnique = jest.fn().mockResolvedValue({ id: POST_FORM_SETTINGS_ID, v2Percent: stored, guidedPercent: stored, appGuidedPercent: stored, mapMovePercent: stored });
      expect(await makeService({ findUnique, create: jest.fn() }).getSettings()).toEqual({ v2Percent: expected, guidedPercent: expected, appGuidedPercent: expected, mapMovePercent: expected });
    }
  });
});

describe('PostFormService.updateSettings', () => {
  it('upserts the single row with the new shares', async () => {
    const upsert = jest.fn(({ update }: { update: object }) => Promise.resolve({ id: POST_FORM_SETTINGS_ID, ...update }));
    const result = await makeService({ upsert }).updateSettings({ v2Percent: 25, guidedPercent: 5, appGuidedPercent: 60, mapMovePercent: 50 });
    expect(result).toEqual({ v2Percent: 25, guidedPercent: 5, appGuidedPercent: 60, mapMovePercent: 50 });
    expect(upsert).toHaveBeenCalledWith({
      where: { id: POST_FORM_SETTINGS_ID },
      update: { v2Percent: 25, guidedPercent: 5, appGuidedPercent: 60, mapMovePercent: 50 },
      create: { id: POST_FORM_SETTINGS_ID, v2Percent: 25, guidedPercent: 5, appGuidedPercent: 60, mapMovePercent: 50 },
    });
  });

  it('leaves the guided shares alone when an older admin page does not send them', async () => {
    const upsert = jest.fn(() => Promise.resolve({ id: POST_FORM_SETTINGS_ID, v2Percent: 25, guidedPercent: 40, appGuidedPercent: 70, mapMovePercent: 30 }));
    const result = await makeService({ upsert }).updateSettings({ v2Percent: 25 });
    expect(result.guidedPercent).toBe(40);
    expect(result.appGuidedPercent).toBe(70);
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ update: { v2Percent: 25 } }));
  });
});
