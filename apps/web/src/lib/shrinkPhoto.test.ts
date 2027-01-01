import { afterEach, describe, expect, it, vi } from "vitest";
import { PHOTO_ACCEPT, PHOTO_ACCEPT_FILES } from "./uploadLimits";
import { offersFilesFallback, photoRejectField, preparePhoto } from "./shrinkPhoto";

const MB = 1024 * 1024;
const JPEG = [0xff, 0xd8, 0xff, 0xe0];
const BMP = [0x42, 0x4d, 0, 0];
const HEIC = [0, 0, 0, 24, ..."ftypheic".split("").map((c) => c.charCodeAt(0))];

function file(head: number[], name: string, type: string, size = 100): File {
  const bytes = new Uint8Array(size);
  bytes.set(head);
  return new File([bytes], name, { type });
}

/** A browser that can (or can't) open the picked file, and whose canvas writes a JPEG of `jpegBytes`. */
function browser({ opens, jpegBytes = 1000 }: { opens: boolean; jpegBytes?: number }) {
  vi.stubGlobal("createImageBitmap", async () => {
    if (!opens) throw new Error("cannot decode");
    return { width: 4000, height: 3000, close: () => undefined };
  });
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => ({ fillRect: () => undefined, drawImage: () => undefined }),
      toBlob: (done: (blob: Blob) => void) => done(new Blob([new Uint8Array(jpegBytes)])),
    }),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("preparePhoto", () => {
  it("sends a small JPEG untouched", async () => {
    const picked = file(JPEG, "a.jpg", "image/jpeg");
    expect(await preparePhoto(picked)).toEqual({ ok: true, file: picked });
  });

  it("accepts a good JPEG with no declared type, under its real one", async () => {
    const result = await preparePhoto(file(JPEG, "a", ""));
    expect(result.ok && result.file.type).toBe("image/jpeg");
  });

  it("converts a format the server doesn't store, even when small", async () => {
    browser({ opens: true });
    const result = await preparePhoto(file(BMP, "a.bmp", "image/bmp"));
    expect(result.ok && [result.file.name, result.file.type]).toEqual(["a.jpg", "image/jpeg"]);
  });

  it("refuses a HEIC the browser can't open, and says it is HEIC", async () => {
    browser({ opens: false });
    expect(await preparePhoto(file(HEIC, "IMG_1.heic", ""))).toMatchObject({ ok: false, reason: "heic" });
  });

  it("tells a file that can't be opened from one that stays too large", async () => {
    browser({ opens: false });
    expect(await preparePhoto(file(JPEG, "big.jpg", "image/jpeg", 5 * MB))).toMatchObject({ ok: false, reason: "unreadable" });
    browser({ opens: true, jpegBytes: 5 * MB });
    expect(await preparePhoto(file(JPEG, "big.jpg", "image/jpeg", 5 * MB))).toMatchObject({ ok: false, reason: "too_large" });
  });

  it("refuses a small photo the browser can't open, and leaves one it can open untouched", async () => {
    browser({ opens: false });
    expect(await preparePhoto(file(JPEG, "cut.jpg", "image/jpeg"))).toMatchObject({ ok: false, reason: "damaged" });
    browser({ opens: true });
    const picked = file(JPEG, "a.jpg", "image/jpeg");
    expect(await preparePhoto(picked)).toEqual({ ok: true, file: picked });
  });

  it("refuses a larger JPEG only when it stops short: a whole one may just be too much for the phone", async () => {
    browser({ opens: false });
    const thumbnail = [0xff, 0xda, 1, 0xff, 0xd9];
    const cutOff = file([...JPEG, ...thumbnail, 0xff, 0xda, 1, 2], "cut.jpg", "image/jpeg", 3 * MB);
    const whole = file([...JPEG, ...thumbnail, 0xff, 0xda, 1, 2, 0xff, 0xd9], "whole.jpg", "image/jpeg", 3 * MB);
    expect(await preparePhoto(cutOff)).toMatchObject({ ok: false, reason: "damaged" });
    expect(await preparePhoto(whole)).toEqual({ ok: true, file: whole });
  });

  it("refuses a file the phone will not hand over, and says which error it was", async () => {
    const picked = file(JPEG, "a.jpg", "image/jpeg");
    picked.arrayBuffer = () => Promise.reject(new DOMException("gone", "NotReadableError"));
    const result = await preparePhoto(picked);
    expect(!result.ok && photoRejectField(result)).toBe("unreadable:read_NotReadableError");
  });

  it("tells an empty file, a non-image and an oversized undecodable photo apart", async () => {
    browser({ opens: false });
    const cause = async (picked: File) => {
      const result = await preparePhoto(picked);
      return !result.ok && photoRejectField(result);
    };
    expect(await cause(new File([], "a.jpg", { type: "image/jpeg" }))).toBe("unreadable:empty");
    expect(await cause(new File(["<html>"], "a.jpg", { type: "image/jpeg" }))).toBe("unreadable:not_image");
    expect(await cause(file(JPEG, "a.jpg", "image/jpeg", 5 * MB))).toBe("unreadable:undecodable");
    expect(await cause(file(HEIC, "a.heic", ""))).toBe("heic");
  });

  it("offers the Files app only for an unreadable photo on Android", () => {
    const refused = { ok: false, message: "" } as const;
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/140 Mobile" });
    expect(offersFilesFallback({ ...refused, reason: "unreadable" })).toBe(true);
    expect(offersFilesFallback({ ...refused, reason: "heic" })).toBe(false);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" });
    expect(offersFilesFallback({ ...refused, reason: "unreadable" })).toBe(false);
  });

  it("keeps a non-image type in the Files picker only: Chrome on Android opens its photo picker when every type is an image", () => {
    expect(PHOTO_ACCEPT.split(",").every((t) => t.startsWith("image/"))).toBe(true);
    expect(PHOTO_ACCEPT_FILES.split(",").some((t) => !t.startsWith("image/"))).toBe(true);
  });

  it("refuses SVG without trying to open it", async () => {
    const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], "a.svg", { type: "image/svg+xml" });
    expect(await preparePhoto(svg)).toMatchObject({ ok: false, reason: "svg" });
  });
});
