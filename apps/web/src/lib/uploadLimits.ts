import { MAX_VIDEO_BYTES } from "@bhavano/types/videoLimits";

const MB = 1024 * 1024;

/** What a seller may pick. Photos are prepared in the browser (lib/shrinkPhoto.ts) to fit the BFF's
 * 4 MB MAX_PHOTO_BYTES, so the figure shown is the camera-photo size that reliably resizes, not
 * the upload ceiling; a larger photo is still tried rather than refused. Videos aren't resized, so
 * theirs is the BFF's own ceiling. */
export const PHOTO_SIZE_LABEL = "10 MB";
/** What the photo pickers offer. AVIF and BMP are converted to JPEG before upload. HEIC is deliberately absent: iPhone Safari then
 * hands over a JPEG, and the other browsers cannot open HEIC. */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp";
export const VIDEO_SIZE_LABEL = `${Math.round(MAX_VIDEO_BYTES / MB)} MB`;

export function videoTooLargeMessage(fileName: string): string {
  return `"${fileName}" is over the ${VIDEO_SIZE_LABEL} limit for a video.`;
}
