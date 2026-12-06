import { photoFormatFromName, photoRejectMessage, photoRejectReason, type PhotoRejectReason } from "@bhavano/types/photoFormats";
import { MAX_PHOTO_BYTES } from "@bhavano/types/photoLimits";

/** What `expo-image-picker` hands back for one photo — only the parts read here. */
export interface PickedAsset {
  uri: string;
  fileName?: string | null;
  fileSize?: number;
}

export type CheckedPhoto = { ok: true; uri: string } | { ok: false; reason: PhotoRejectReason; message: string };

/** A photo upload that failed, so the screen can say which one. */
export class PhotoUploadError extends Error {
  constructor(
    readonly photoNo: number,
    readonly failure: unknown,
  ) {
    super(`Photo ${photoNo} upload failed`);
    this.name = "PhotoUploadError";
  }
}

/** The size of the file the picker wrote, which is what gets uploaded. Undefined when it can't be read. */
function fileSizeOf(uri: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", uri);
    xhr.responseType = "blob";
    xhr.onload = () => {
      const blob = xhr.response as (Blob & { close?: () => void }) | null;
      const size = blob?.size;
      blob?.close?.();
      resolve(size || undefined);
    };
    xhr.onerror = () => resolve(undefined);
    xhr.send();
  });
}

/**
 * Whether the file the picker returned can be uploaded.
 *
 * Judged on what came back, never on `asset.mimeType` or, on Android, `asset.fileSize`: there both describe the photo in the
 * gallery, not the compressed copy the picker wrote. Android always writes JPEG or PNG (whatever the extension says; the server
 * reads the bytes). iOS can hand over the original container, so those extensions are refused there — the pickers ask iOS for a
 * compatible copy, so this should not happen. See docs/plans/photo-format-support.md.
 */
export async function checkPickedPhoto(
  asset: PickedAsset,
  os: string,
  readSize: (uri: string) => Promise<number | undefined> = fileSizeOf,
): Promise<CheckedPhoto> {
  const what = asset.fileName ? `"${asset.fileName}"` : "One of the photos";
  if (os === "ios") {
    const format = photoFormatFromName(asset.uri);
    if (format === "heic" || format === "avif" || format === "tiff" || format === "bmp" || format === "svg") {
      const reason = photoRejectReason(format);
      return { ok: false, reason, message: photoRejectMessage(reason, what) };
    }
  }
  // Unreadable size: send it, and let the server's own limit decide.
  const size = (await readSize(asset.uri).catch(() => undefined)) ?? (os === "ios" ? asset.fileSize : undefined);
  if (size !== undefined && size > MAX_PHOTO_BYTES) {
    return { ok: false, reason: "too_large", message: photoRejectMessage("too_large", what) };
  }
  return { ok: true, uri: asset.uri };
}
