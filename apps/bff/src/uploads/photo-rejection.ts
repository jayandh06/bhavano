import { Logger } from '@nestjs/common';
import type { PhotoRejectReason } from '@bhavano/types/photoFormats';

const logger = new Logger('PhotoUpload');

/** One line per photo the server turns away, so how often it happens can be counted
 * (`|= "photo_rejected"` in Loki). No file names. See docs/plans/photo-format-support.md. */
export function logPhotoRejected(
  reason: PhotoRejectReason,
  detail: { declaredType?: string; bytes?: number } = {},
): void {
  logger.warn({ msg: 'photo_rejected', reason, ...detail });
}
