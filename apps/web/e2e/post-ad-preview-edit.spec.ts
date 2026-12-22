import { test, expect } from "./support/fixtures";
import type { Page } from "@playwright/test";
import { PHOTOS, seedPostAdDraft, photoInput } from "./support/postAd";

/** Preview's own controls (docs/plans/post-preview-confirmation-ux-plan.md, section 3): an Edit link per part of the ad that lands on
 * that part of Details, the money box beside a Pay button, and the Pay row pinned to the bottom on a phone. */

async function openPreview(page: Page) {
  await seedPostAdDraft(page, { resumeInThisTab: true });
  await page.goto("/post");
  await expect(page.getByText("We restored the ad you were writing on this device")).toBeVisible();
  await photoInput(page).setInputFiles(PHOTOS);
  const owner = page.getByRole("button", { name: "Owner", exact: true });
  if (await owner.isVisible()) await owner.click();
  await expect(page.getByRole("button", { name: "Preview Ad" })).toBeEnabled({ timeout: 20_000 });
  await page.getByRole("button", { name: "Preview Ad" }).click();
  await expect(page.getByRole("heading", { name: "Does your ad look right?" })).toBeVisible();
}

test.describe("post-ad preview page", () => {
  test("an Edit link goes to that part of the form, and Preview comes back", async ({ page }) => {
    await openPreview(page);
    const links = page.locator("[data-preview-edit-links]");
    for (const name of ["Photos", "Location", "Price", "Details", "Title", "Description"]) {
      await expect(links.getByRole("button", { name, exact: true })).toBeVisible();
    }

    await links.getByRole("button", { name: "Price", exact: true }).click();
    await expect(page.getByRole("button", { name: "Preview Ad" })).toBeVisible();
    await expect(page.locator("#post-field-price")).toBeInViewport({ timeout: 10_000 });

    await page.getByRole("button", { name: "Preview Ad" }).click();
    await expect(page.getByRole("heading", { name: "Does your ad look right?" })).toBeVisible();
  });

  test("a Pay button comes with what the total is made of, and the trust line", async ({ page }) => {
    await openPreview(page);
    const pay = page.locator("[data-preview-actions]").getByRole("button", { name: /^Pay .+ and publish$/ });
    // Only where this server's settings charge for the ad; a free post has no money box.
    if ((await pay.count()) === 0) {
      await expect(page.locator("[data-preview-pay-box]")).toHaveCount(0);
      return;
    }
    const digits = (text: string | null) => (text ?? "").replace(/\D/g, "");
    await expect(page.locator("[data-preview-pay-box]")).toBeVisible();
    expect(digits(await page.locator("[data-preview-pay-total]").textContent())).toBe(digits(await pay.textContent()));
    await expect(page.locator("[data-preview-pay-trust]").getByRole("link", { name: "Refund policy" })).toBeVisible();
  });

  test("Featured starts selected at 15 days, and a skip sticks", async ({ page }) => {
    await openPreview(page);
    const skip = page.getByRole("button", { name: "Skip — post without featuring" });
    // Only where this server offers Featured on Preview.
    if ((await page.getByText("Feature this ad").count()) === 0) return;
    await expect(skip).toBeVisible();
    if ((await page.locator("[data-preview-pay-box]").count()) > 0) {
      await expect(page.locator("[data-preview-pay-box]")).toContainText("Featured, 15 days");
    }

    await skip.click();
    // The skip asks once more before it takes effect; "Cancel" there confirms the skip.
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(skip).toHaveCount(0);
    await page.waitForTimeout(500);
    await expect(skip).toHaveCount(0);
  });

  test("Post for the fee only is offered beside a total that includes Featured, and goes when Featured does", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPreview(page);
    const feeOnly = page.locator("[data-preview-fee-only-button]");
    const box = page.locator("[data-preview-pay-box]");
    const bothInTotal = await expect(box)
      .toContainText(/Platform fee.*Featured/, { timeout: 10_000 })
      .then(() => true, () => false);
    if (!bothInTotal) {
      await expect(feeOnly).toHaveCount(0);
      return;
    }
    await expect(feeOnly).toBeInViewport();
    await expect(feeOnly).toHaveText(/^Post for .+ only$/);

    await page.getByRole("button", { name: "Skip — post without featuring" }).click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(box).not.toContainText("Featured");
    await expect(feeOnly).toHaveCount(0);
  });

  test("on a phone the Pay row stays on screen while the page scrolls", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPreview(page);
    await page.mouse.wheel(0, -5000);
    await expect(page.locator("[data-preview-actions]")).toBeInViewport();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
