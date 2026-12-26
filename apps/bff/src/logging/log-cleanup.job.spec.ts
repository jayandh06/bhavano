import { mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { removeOldLogs } from './log-cleanup.job';

describe('removeOldLogs', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'bff-logs-'));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  /** `day` is when it was last written; higher is newer. */
  async function file(name: string, day: number, size = 100) {
    await writeFile(join(dir, name), 'x'.repeat(size));
    await utimes(join(dir, name), day * 86_400, day * 86_400);
  }
  const left = async () => (await readdir(dir)).sort();

  it('deletes the longest-unwritten files once the total is over the limit', async () => {
    await file('bff.1.log', 1);
    await file('bff.2.log', 2);
    await file('bff.3.log', 3);
    await file('bff.4.log', 4);
    expect(await removeOldLogs(dir, 250)).toEqual({ files: 2, bytes: 200 });
    expect(await left()).toEqual(['bff.3.log', 'bff.4.log']);
  });

  it('goes by when a file was written, not its number, which can start again at 1', async () => {
    await file('bff.900.log', 1);
    await file('bff.901.log', 2);
    await file('bff.1.log', 3);
    await removeOldLogs(dir, 200);
    expect(await left()).toEqual(['bff.1.log', 'bff.901.log']);
  });

  it('keeps everything under the limit, and the newest file even when it alone is over', async () => {
    await file('bff.1.log', 1);
    await file('bff.2.log', 2);
    expect(await removeOldLogs(dir, 200)).toEqual({ files: 0, bytes: 0 });
    await removeOldLogs(dir, 10);
    expect(await left()).toEqual(['bff.2.log']);
  });

  it('never touches anything that is not one of its log files', async () => {
    await file('bff.1.log', 1);
    await file('bff.2.log', 2);
    await file('notes.txt', 0);
    await file('bff.1.log.bak', 0);
    await removeOldLogs(dir, 0);
    expect(await left()).toEqual(['bff.1.log.bak', 'bff.2.log', 'notes.txt']);
  });
});
