import { afterEach, describe, expect, it, vi } from "vitest";
import { preparePhoto } from "./shrinkPhoto";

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

  it("refuses SVG without trying to open it", async () => {
    const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], "a.svg", { type: "image/svg+xml" });
    expect(await preparePhoto(svg)).toMatchObject({ ok: false, reason: "svg" });
  });
});
