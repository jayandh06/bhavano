import { memoryStorage } from 'multer';
import { MAX_PHOTO_BYTES } from '@bhavano/types/photoLimits';

/** Shared Multer config for every photo-file upload endpoint (the wizard's pre-creation
 * `/uploads` and the post-creation add-photo endpoint) — mirrors video-multer.config.ts's
 * videoMulterOptions() for the same reason (one config, so the two endpoints can't drift).
 * `memoryStorage`, not `diskStorage`: photos are capped at MAX_PHOTO_BYTES (4MB), small enough
 * to hold in a Buffer without the RSS concerns that make video use disk. No type filter here:
 * Multer only sees the declared type, so ListingPhotoPipe checks the bytes instead. */
export function imageFileInterceptorOptions() {
  return {
    storage: memoryStorage(),
    limits: { fileSize: MAX_PHOTO_BYTES },
  };
}
