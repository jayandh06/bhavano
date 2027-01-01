import { test, expect } from "./support/fixtures";
import type { Page } from "@playwright/test";
import { photoInput, seedPostAdDraft } from "./support/postAd";

/** A photo cut off part-way (docs/plans/photo-format-support.md, "Damaged photos"). The browser draws it, so its thumbnail looks normal. */
async function addCutOffPhoto(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 600;
    const context = canvas.getContext("2d")!;
    for (let i = 0; i < 500; i++) {
      context.fillStyle = `hsl(${(i * 37) % 360} 70% 50%)`;
      context.fillRect((i * 97) % 800, (i * 61) % 600, 60, 60);
    }
    return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
  });
  const whole = Buffer.from(base64, "base64");
  await photoInput(page).setInputFiles({ name: "cut.jpg", mimeType: "image/jpeg", buffer: whole.subarray(0, Math.floor(whole.length * 0.7)) });
}

async function openForm(page: Page) {
  await seedPostAdDraft(page, { resumeInThisTab: true });
  await page.goto("/post?form=v2");
  await expect(page.getByText("We restored the ad you were writing on this device")).toBeVisible();
}

test.describe("a damaged photo", () => {
  test("is refused by name when it is added", async ({ page }) => {
    await openForm(page);
    await addCutOffPhoto(page);
    await expect(page.getByText('"cut.jpg" looks damaged or incomplete.')).toBeVisible();
    await expect(page.locator("#post-field-photos img")).toHaveCount(0);
  });

  test("the server refuses takes the seller from Preview to the photos, with that photo marked until it is removed", async ({ page }) => {
    // A browser too old to check the photo itself, which leaves it to the server.
    await page.addInitScript(() => {
      delete (window as { createImageBitmap?: unknown }).createImageBitmap;
    });
    const errors: string[] = [];
    page.on("request", (request) => {
      const path = request.url().endsWith("/api/analytics/pageview") ? (request.postDataJSON()?.path as string) : "";
      if (path.startsWith("/post/error")) errors.push(decodeURIComponent(path));
    });
    await openForm(page);
    // The damaged one second, and small enough photos around it that nothing is re-encoded.
    await addGoodPhoto(page, "one.jpg", 10);
    await addCutOffPhoto(page);
    await addGoodPhoto(page, "three.jpg", 200);
    await expect(page.locator("#post-field-photos img")).toHaveCount(3);
    const owner = page.getByRole("button", { name: "Owner", exact: true });
    if (await owner.isVisible()) await owner.click();
    await page.getByRole("button", { name: "Preview Ad" }).click();

    const marked = page.locator("[data-refused-photo]");
    await expect(marked).toHaveText(/^Photo 2 \(outlined in red\): This photo looks damaged or incomplete\./, { timeout: 30_000 });
    await expect(marked).toBeInViewport();
    await expect(page.locator("#post-field-photos img.ring-danger")).toHaveAttribute("alt", "Photo 2");
    expect(errors[0]).toContain("Photo 2: This photo looks damaged");

    // The mark follows the photo, not its number, and goes with it.
    await page.locator("#post-field-photos").getByRole("button", { name: "×" }).first().click();
    await expect(marked).toHaveText(/^Photo 1 /);
    await page.locator("#post-field-photos").getByRole("button", { name: "×" }).first().click();
    await expect(marked).toHaveCount(0);
  });
});

async function addGoodPhoto(page: Page, name: string, hue: number) {
  const base64 = await page.evaluate((h) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 300;
    const context = canvas.getContext("2d")!;
    context.fillStyle = `hsl(${h} 70% 50%)`;
    context.fillRect(0, 0, 300, 300);
    return canvas.toDataURL("image/jpeg").split(",")[1];
  }, hue);
  await photoInput(page).setInputFiles({ name, mimeType: "image/jpeg", buffer: Buffer.from(base64, "base64") });
}
