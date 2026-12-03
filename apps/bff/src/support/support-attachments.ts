import { randomBytes } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENTS_TOTAL_BYTES,
} from '@bhavano/types/support';
import {
  photoRejectMessage,
  sniffPhotoFormat,
} from '@bhavano/types/photoFormats';
import { logPhotoRejected } from '../uploads/photo-rejection';

export interface ProcessedAttachment {
  filename: string;
  mimeType: string;
  bytes: number;
  buffer: Buffer;
}

/** Validates and normalises one uploaded file.
 *
 * The re-encode is the security step, not an optimisation: it strips EXIF (screenshots and
 * camera photos routinely carry GPS the sender never intended to share) and makes polyglot
 * files — a valid image that is also a valid archive or script — structurally impossible,
 * because the output is bytes sharp produced rather than bytes the uploader supplied. Anything
 * sharp can't decode is rejected instead of stored.
 */
async function processOne(
  file: Express.Multer.File,
): Promise<ProcessedAttachment> {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new BadRequestException(`"${file.originalname}" is larger than 5 MB`);
  }
  // The real bytes, not the filename or the declared type (both trivially forged). SVG, TIFF and BMP are not taken.
  const format = sniffPhotoFormat(file.buffer);
  if (format === 'heic') {
    // The prebuilt sharp has no HEVC decoder, so say what to do instead of "could not be read".
    logPhotoRejected('heic', { declaredType: file.mimetype, bytes: file.size });
    throw new BadRequestException(
      photoRejectMessage('heic', `"${file.originalname}"`),
    );
  }
  if (!format || !['jpeg', 'png', 'webp', 'gif', 'avif'].includes(format)) {
    throw new BadRequestException(
      `"${file.originalname}" is not a supported image`,
    );
  }

  let buffer: Buffer;
  try {
    buffer = await sharp(file.buffer)
      .rotate() // bake in EXIF orientation before that metadata is discarded
      .resize({
        width: 2000,
        height: 2000,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new BadRequestException(
      `"${file.originalname}" could not be read as an image`,
    );
  }

  const base =
    file.originalname
      .replace(/\.[^.]+$/, '')
      .replace(/[^\w.-]+/g, '_')
      .slice(0, 60) || 'attachment';
  return {
    filename: `${base}.webp`,
    mimeType: 'image/webp',
    bytes: buffer.length,
    buffer,
  };
}

export async function processAttachments(
  files: Express.Multer.File[],
): Promise<ProcessedAttachment[]> {
  if (files.length > MAX_ATTACHMENTS) {
    throw new BadRequestException(`At most ${MAX_ATTACHMENTS} attachments`);
  }
  const total = files.reduce((sum, f) => sum + f.size, 0);
  if (total > MAX_ATTACHMENTS_TOTAL_BYTES) {
    throw new BadRequestException('Attachments total more than 10 MB');
  }
  const processed: ProcessedAttachment[] = [];
  for (const file of files) {
    processed.push(await processOne(file));
  }
  return processed;
}

/** R2 keys carry 16 random bytes that are never shown to anyone.
 *
 * The bucket is fronted by cdn.bhavano.com and objects under it are publicly readable, so a
 * predictable key would make this anonymous upload endpoint into public file hosting — and
 * `support/<ticketId>/1.webp` is entirely predictable to the uploader, who is handed their own
 * ticket id in the submission confirmation. The random segment means possessing the ticket id
 * is not enough to construct the URL.
 *
 * This is defence in depth, not the fix: the objects are still public to anyone holding the
 * full key. Blocking the `support/` prefix at the CDN is the actual remedy — see
 * docs/plans/contact-us-support-form.md. The stored r2Key is what the retention job and any
 * future retrieval use, so nothing depends on the key being derivable.
 */
export function attachmentKey(ticketId: string, index: number): string {
  return `support/${ticketId}-${randomBytes(16).toString('hex')}/${index + 1}.webp`;
}
