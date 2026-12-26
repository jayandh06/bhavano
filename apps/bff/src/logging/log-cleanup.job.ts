import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { readdir, stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';

/** Where logging.module.ts writes in production. */
export const LOG_DIR = '/app/apps/bff/logs';
/** About a week of files at December 2026 traffic. Grafana searches Loki's own copy, kept for 30 days (observability/loki-config.yaml). */
export const MAX_LOG_BYTES = 2 * 1024 ** 3;

const LOG_FILE = /^bff\.\d+\.log$/;

/** Deletes the longest-unwritten log files until the rest fit in `maxBytes`. The most recently written file always stays.
 *
 * Not pino-roll's own `limit`: it takes the lowest file number as the oldest, and the numbers do not follow time. They start again
 * at 1 when the server program starts on a day with no log file yet, so the newest files would be the ones deleted. */
export async function removeOldLogs(dir: string, maxBytes: number): Promise<{ files: number; bytes: number }> {
  const names = (await readdir(dir)).filter((name) => LOG_FILE.test(name));
  const logs = await Promise.all(
    names.map(async (name) => {
      const { size, mtimeMs } = await stat(join(dir, name));
      return { path: join(dir, name), size, mtimeMs };
    }),
  );
  logs.sort((a, b) => b.mtimeMs - a.mtimeMs);

  let kept = 0;
  const removed = { files: 0, bytes: 0 };
  for (const [index, log] of logs.entries()) {
    kept += log.size;
    if (index === 0 || kept <= maxBytes) continue;
    await unlink(log.path);
    removed.files += 1;
    removed.bytes += log.size;
  }
  return removed;
}

/** Keeps the log files from filling the server's disk. See docs/plans/bff-loki-grafana-logging.md. */
@Injectable()
export class LogCleanupJob {
  private readonly logger = new Logger(LogCleanupJob.name);

  @Cron('50 * * * *')
  async run(): Promise<void> {
    if (process.env.NODE_ENV !== 'production') return;
    try {
      const { files, bytes } = await removeOldLogs(LOG_DIR, MAX_LOG_BYTES);
      if (files > 0) this.logger.log(`Deleted ${files} old log files (${Math.round(bytes / 1024 ** 2)} MB)`);
    } catch (error) {
      this.logger.error(`Could not delete old log files: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
