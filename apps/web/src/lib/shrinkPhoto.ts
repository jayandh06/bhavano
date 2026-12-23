import {
  PHOTO_SNIFF_BYTES,
  listingPhotoMimeType,
  photoFormatFromName,
  photoRejectMessage,
  photoRejectReason,
  sniffPhotoFormat,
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
 * depends on the phone's copy. Never throws: every failure is a refusal with its cause.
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
  if (mimeType && (original.size <= SHRINK_ABOVE_BYTES || (format === "gif" && fits))) return { ok: true, file: original };

  const bitmap = await decode(original);
  if (!bitmap) {
    // A format the server takes may still be fine there (and a damaged one gets the server's own message).
    if (mimeType) return fits ? { ok: true, file: original } : refuse("unreadable", picked.name, "undecodable");
    const claimed = format ?? photoFormatFromName(picked.name);
    // Bytes we don't recognise under a photo's name are a broken file, not an unsupported one.
    return listingPhotoMimeType(claimed) ? refuse("unreadable", picked.name, "not_image") : refuse(photoRejectReason(claimed), picked.name);
  }
  try {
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
