import { test, expect } from "./support/fixtures";
import { PHOTOS, photoInput, seedPostAdDraft } from "./support/postAd";

/** Android's photo picker can hand Chrome a file it cannot read (docs/plans/photo-format-support.md). No desktop browser does that, so the
 * read is made to fail here; which app the phone opens for the second button can only be checked on a phone. */
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

test.describe("photos the phone will not hand over", () => {
  test.use({ viewport: { width: 390, height: 844 }, userAgent: ANDROID });

  test("offers the Files app, which adds the photos", async ({ page }) => {
    const events: string[] = [];
    page.on("request", (request) => {
      const path = request.url().endsWith("/api/analytics/pageview") ? (request.postDataJSON()?.path as string) : "";
      if (path.includes("photo_")) events.push(path);
    });
    await page.addInitScript(() => {
      const read = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = function () {
        return (window as { __blockReads?: boolean }).__blockReads
          ? Promise.reject(new DOMException("The requested file could not be read", "NotReadableError"))
          : read.call(this);
      };
    });
    await seedPostAdDraft(page, { resumeInThisTab: true });
    // The form version is otherwise drawn at random per browser, and the original one has no `data-req` to check.
    await page.goto("/post?form=v2");
    await expect(page.getByText("We restored the ad you were writing on this device")).toBeVisible();
    const fallback = page.locator("[data-photo-files-fallback]");
    await expect(fallback).toHaveCount(0);

    await page.evaluate(() => ((window as { __blockReads?: boolean }).__blockReads = true));
    await photoInput(page).setInputFiles(PHOTOS[0]);
    await expect(page.getByText(/couldn't be opened\. It may not be fully downloaded/)).toBeVisible();
    await expect(fallback).toBeVisible();

    await page.evaluate(() => ((window as { __blockReads?: boolean }).__blockReads = false));
    const chooser = page.waitForEvent("filechooser");
    await fallback.click();
    await (await chooser).setFiles(PHOTOS);
    await expect(page.locator("#post-field-photos")).toHaveAttribute("data-req", "ok", { timeout: 20_000 });
    await expect(page.getByText(/couldn't be opened/)).toHaveCount(0);

    expect(events.map((path) => new URLSearchParams(path.split("?")[1])).map((q) => [q.get("event"), q.get("field")])).toEqual([
      ["photo_rejected", "unreadable:read_NotReadableError"],
      ["photo_files_opened", null],
      ["photo_files_used", "worked"],
    ]);
  });
});
