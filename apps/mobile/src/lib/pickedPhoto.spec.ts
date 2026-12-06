import { checkPickedPhoto } from "./pickedPhoto";

const MB = 1024 * 1024;
const size = (bytes?: number) => async () => bytes;

describe("checkPickedPhoto", () => {
  it("judges Android on the file the picker wrote, not the gallery photo's size or name", async () => {
    // A HEIC in the gallery: the picker wrote a smaller JPEG but reports the source's size and name.
    const asset = { uri: "file:///cache/a.jpeg", fileName: "IMG.heic", fileSize: 6 * MB };
    expect(await checkPickedPhoto(asset, "android", size(2 * MB))).toEqual({ ok: true, uri: asset.uri });
  });

  it("refuses a file still over the limit", async () => {
    expect(await checkPickedPhoto({ uri: "file:///a.jpg" }, "android", size(5 * MB))).toMatchObject({ ok: false, reason: "too_large" });
  });

  it("refuses an original iOS container", async () => {
    expect(await checkPickedPhoto({ uri: "file:///a.heic" }, "ios", size(MB))).toMatchObject({ ok: false, reason: "heic" });
  });

  it("lets the server decide when the size can't be read", async () => {
    expect(await checkPickedPhoto({ uri: "file:///a.jpeg", fileSize: 9 * MB }, "android", size(undefined))).toMatchObject({ ok: true });
  });
});
