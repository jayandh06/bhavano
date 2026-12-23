"use strict";
/** Which photo formats a listing takes, how to tell what a file really is, and what to say when it is refused. One place, so the
 * website, the app and the BFF cannot drift. See docs/plans/photo-format-support.md. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PHOTO_SNIFF_BYTES = exports.LISTING_PHOTO_MIME_TYPES = void 0;
exports.sniffPhotoFormat = sniffPhotoFormat;
exports.photoFormatFromName = photoFormatFromName;
exports.listingPhotoMimeType = listingPhotoMimeType;
exports.photoRejectReason = photoRejectReason;
exports.photoRejectMessage = photoRejectMessage;
/** What the BFF stores. The website converts anything else its browser can open to JPEG before sending it. */
exports.LISTING_PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
/** How many leading bytes `sniffPhotoFormat` needs. */
exports.PHOTO_SNIFF_BYTES = 512;
const HEIF_BRANDS = ["heic", "heix", "heim", "heis", "hevc", "hevx", "mif1", "msf1"];
function ascii(bytes, start, end) {
    let text = "";
    for (let i = start; i < Math.min(end, bytes.length); i++)
        text += String.fromCharCode(bytes[i]);
    return text;
}
function startsWith(bytes, signature) {
    return bytes.length >= signature.length && signature.every((b, i) => bytes[i] === b);
}
/** The format the file's own first bytes say it is, whatever its name or declared type. Null when none is recognised. */
function sniffPhotoFormat(bytes) {
    if (startsWith(bytes, [0xff, 0xd8, 0xff]))
        return "jpeg";
    if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        return "png";
    if (ascii(bytes, 0, 4) === "GIF8")
        return "gif";
    if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP")
        return "webp";
    if (ascii(bytes, 4, 8) === "ftyp") {
        // HEIC and AVIF share a container: the major brand, then the compatible brands, say which.
        const major = ascii(bytes, 8, 12);
        if (major === "avif" || major === "avis")
            return "avif";
        if (!HEIF_BRANDS.includes(major))
            return null;
        const boxSize = bytes.length >= 4 ? ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0 : 0;
        for (let at = 16; at + 4 <= Math.min(boxSize, bytes.length); at += 4) {
            if (ascii(bytes, at, at + 4) === "avif")
                return "avif";
        }
        return "heic";
    }
    if (ascii(bytes, 0, 2) === "BM")
        return "bmp";
    if (startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) || startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a]))
        return "tiff";
    const head = ascii(bytes, 0, exports.PHOTO_SNIFF_BYTES).replace(/^ï»¿/, "").trimStart();
    if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg")))
        return "svg";
    return null;
}
/** The format a file name or path claims, for when its bytes are not at hand. */
function photoFormatFromName(name) {
    const ext = name.split(/[?#]/)[0].split(".").pop()?.toLowerCase();
    switch (ext) {
        case "jpg":
        case "jpeg":
            return "jpeg";
        case "heic":
        case "heif":
            return "heic";
        case "tif":
        case "tiff":
            return "tiff";
        case "png":
        case "webp":
        case "gif":
        case "avif":
        case "bmp":
        case "svg":
            return ext;
        default:
            return null;
    }
}
function listingPhotoMimeType(format) {
    return format === "jpeg" || format === "png" || format === "webp" || format === "gif" ? `image/${format}` : null;
}
function photoRejectReason(format) {
    return format === "heic" || format === "avif" || format === "bmp" || format === "tiff" || format === "svg" ? format : "unsupported";
}
/** What the seller is told. `what` names the photo: `"IMG_1.heic"`, `Photo 2`, or left out. */
function photoRejectMessage(reason, what = "This photo") {
    switch (reason) {
        case "heic":
            return `${what} is in the HEIC format, which we can't read yet. Take a screenshot of it, or save it as JPEG, and add that.`;
        case "avif":
        case "bmp":
        case "tiff":
        case "svg":
            return `${what} is a ${reason.toUpperCase()} file, which we can't use. Save it as JPEG or PNG, or take a screenshot of it.`;
        case "too_large":
            return `${what} is too large. Crop it, or take a screenshot of it, and add that.`;
        case "unreadable":
            return `${what} couldn't be opened. It may not be fully downloaded to your device. Open it in your gallery first, or take a screenshot of it.`;
        case "damaged":
            return `${what} looks damaged or incomplete. Please choose it again, or pick a different photo.`;
        default:
            return `${what} isn't a photo we can use. Add a JPEG, PNG or WebP.`;
    }
}
