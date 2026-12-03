/** Which photo formats a listing takes, how to tell what a file really is, and what to say when it is refused. One place, so the
 * website, the app and the BFF cannot drift. See docs/plans/photo-format-support.md. */
/** What the BFF stores. The website converts anything else its browser can open to JPEG before sending it. */
export declare const LISTING_PHOTO_MIME_TYPES: readonly ["image/jpeg", "image/png", "image/webp", "image/gif"];
export type PhotoFormat = "jpeg" | "png" | "webp" | "gif" | "heic" | "avif" | "bmp" | "tiff" | "svg";
/** Why a photo was refused. Travels in analytics paths and log lines, never with a file name. */
export type PhotoRejectReason = "heic" | "avif" | "bmp" | "tiff" | "svg" | "unsupported" | "too_large" | "unreadable" | "damaged";
/** How many leading bytes `sniffPhotoFormat` needs. */
export declare const PHOTO_SNIFF_BYTES = 512;
/** The format the file's own first bytes say it is, whatever its name or declared type. Null when none is recognised. */
export declare function sniffPhotoFormat(bytes: Uint8Array): PhotoFormat | null;
/** The format a file name or path claims, for when its bytes are not at hand. */
export declare function photoFormatFromName(name: string): PhotoFormat | null;
export declare function listingPhotoMimeType(format: PhotoFormat | null): (typeof LISTING_PHOTO_MIME_TYPES)[number] | null;
export declare function photoRejectReason(format: PhotoFormat | null): PhotoRejectReason;
/** What the seller is told. `what` names the photo: `"IMG_1.heic"`, `Photo 2`, or left out. */
export declare function photoRejectMessage(reason: PhotoRejectReason, what?: string): string;
