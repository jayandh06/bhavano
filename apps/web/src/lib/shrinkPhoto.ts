import {
  PHOTO_SNIFF_BYTES,
  listingPhotoMimeType,
  photoFormatFromName,
  photoRejectMessage,
  photoRejectReason,
  sniffPhotoFormat,
  type PhotoFormat,
  type PhotoRejectReason,
} from "@bhavano/types/photoFormats";
import { MAX_PHOTO_BYTES } from "@bhavano/types/photoLimits";

/** Photos the server takes, at or under this, are uploaded untouched — already quick to send, nothing to gain. */
const SHRINK_ABOVE_BYTES = 1.5 * 1024 * 1024;

/** Tried in order until the JPEG fits MAX_PHOTO_BYTES. The first step already keeps more detail
 * than any variant the BFF stores (PHOTO_VARIANTS' largest is 1600px wide), so a seller never
 * sees a difference; the later steps only exist for pathological inputs. */
const ATTEMPTS: readonly (readonly [longEdge: number, quality: number])[] = [
  [2560, 0.85],
  [2048, 0.8],
  [1600, 0.75],
];

export type PreparedPhoto = { ok: true; file: File } | { ok: false; reason: PhotoRejectReason; cause?: string; message: string };
type RefusedPhoto = Extract<PreparedPhoto, { ok: false }>;

function refuse(reason: PhotoRejectReason, name: string, cause?: string): PreparedPhoto {
  return { ok: false, reason, cause, message: photoRejectMessage(reason, `"${name}"`) };
}

/** What the `photo_rejected` event records: the reason, and for an unreadable photo what went wrong. */
export function photoRejectField({ reason, cause }: RefusedPhoto): string {
  return cause ? `${reason}:${cause}` : reason;
}

/** Whether to offer the Files app: only Android's photo picker hands over files the browser cannot read. */
export function offersFilesFallback(refused: RefusedPhoto): boolean {
  return refused.reason === "unreadable" && /Android/i.test(navigator.userAgent);
}

const errorName = (error: unknown) => (error instanceof Error || error instanceof DOMException ? error.name : "unknown");

async function decode(file: File): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    try {
      return await createImageBitmap(file);
    } catch {
      return null;
    }
  }
}

/** Whether a JPEG stops before its end marker: the last scan is never closed. Image data escapes 0xFF, so an end marker after the last
 * scan header is the real one, not chance (and a thumbnail's own marker comes before it). */
function isCutOffJpeg(bytes: Uint8Array): boolean {
  let scan = -1;
  let end = -1;
  for (let i = bytes.indexOf(0xff); i !== -1; i = bytes.indexOf(0xff, i + 1)) {
    if (bytes[i + 1] === 0xda) scan = i;
    else if (bytes[i + 1] === 0xd9) end = i;
  }
  return end < scan;
}

/** Whether a photo the browser could not open is broken. A small one is: memory is no excuse. A larger one may only be too much for
 * the phone, so it still goes to the server, unless it is a JPEG that visibly stops short. */
function isDamaged(bytes: ArrayBuffer, format: PhotoFormat | null): boolean {
  return bytes.byteLength <= SHRINK_ABOVE_BYTES || (format === "jpeg" && isCutOffJpeg(new Uint8Array(bytes)));
}

/** Null when the browser can't produce a JPEG under the upload limit from this bitmap. */
async function toJpeg(bitmap: ImageBitmap, file: File): Promise<File | null> {
  for (const [longEdge, quality] of ATTEMPTS) {
    const scale = Math.min(1, longEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return null;
    // JPEG has no alpha — a transparent PNG would otherwise come out on black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size > MAX_PHOTO_BYTES) continue;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
  }
  return null;
}

/**
 * Turns whatever the seller picked into something the BFF takes, or says why it can't be used.
 *
 * The file's bytes decide what it is — `file.type` is empty or wrong often enough to refuse good photos. Anything the browser
 * can open is accepted: a JPEG/PNG/WebP over 1.5 MB is resized and re-encoded, and a format the server doesn't store (AVIF,
 * BMP, HEIC in Safari) is converted to JPEG whatever its size. EXIF orientation is applied while decoding, and a re-encoded
 * file carries no EXIF at all (location included). A GIF within the limit is left alone.
 *
 * The whole file is read first, so a phone that will not hand it over is found out here rather than at upload, and the result no longer
 * depends on the phone's copy. Every photo is also opened once, small ones included: a damaged one often still shows a normal thumbnail,
 * and used to be found out only by the server, at Post. Never throws: every failure is a refusal with its cause.
 */
export async function preparePhoto(picked: File): Promise<PreparedPhoto> {
  let bytes: ArrayBuffer;
  try {
    bytes = await picked.arrayBuffer();
  } catch (error) {
    return refuse("unreadable", picked.name, `read_${errorName(error)}`);
  }
  if (bytes.byteLength === 0) return refuse("unreadable", picked.name, "empty");
  try {
    return await prepareBytes(bytes, picked);
  } catch (error) {
    return refuse("unreadable", picked.name, `convert_${errorName(error)}`);
  }
}

async function prepareBytes(bytes: ArrayBuffer, picked: File): Promise<PreparedPhoto> {
  const head = new Uint8Array(bytes, 0, Math.min(PHOTO_SNIFF_BYTES, bytes.byteLength));
  const format = sniffPhotoFormat(head);
  if (format === "svg") return refuse("svg", picked.name);

  const mimeType = listingPhotoMimeType(format);
  // The same bytes under their real type, so a mislabelled photo is stored as what it is.
  const original = new File([bytes], picked.name, { type: mimeType ?? picked.type, lastModified: picked.lastModified });
  const fits = original.size <= MAX_PHOTO_BYTES;
  const sendAsIs = mimeType !== null && (original.size <= SHRINK_ABOVE_BYTES || (format === "gif" && fits));
  // A browser too old to open files this way says nothing about the photo; the server checks it.
  if (sendAsIs && typeof createImageBitmap === "undefined") return { ok: true, file: original };

  const bitmap = await decode(original);
  if (!bitmap) {
    if (mimeType && !fits) return refuse("unreadable", picked.name, "undecodable");
    if (mimeType) return typeof createImageBitmap !== "undefined" && isDamaged(bytes, format) ? refuse("damaged", picked.name) : { ok: true, file: original };
    const claimed = format ?? photoFormatFromName(picked.name);
    // Bytes we don't recognise under a photo's name are a broken file, not an unsupported one.
    return listingPhotoMimeType(claimed) ? refuse("unreadable", picked.name, "not_image") : refuse(photoRejectReason(claimed), picked.name);
  }
  try {
    if (sendAsIs) return { ok: true, file: original };
    const jpeg = await toJpeg(bitmap, original);
    if (mimeType) {
      if (jpeg && jpeg.size < original.size) return { ok: true, file: jpeg };
      return fits ? { ok: true, file: original } : refuse("too_large", picked.name);
    }
    return jpeg ? { ok: true, file: jpeg } : refuse("too_large", picked.name);
  } finally {
    bitmap.close();
  }
}
