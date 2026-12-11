import { test, expect } from "./support/fixtures";
import type { Page } from "@playwright/test";
import { DRAFT_TITLE, PHOTOS, fieldInput, seedPostAdDraft, photoInput } from "./support/postAd";

async function leaveFeeOnlyMessageIfShown(page: Page) {
  const leave = page.getByRole("button", { name: "Go back and edit my ad" });
  if (await leave.waitFor({ timeout: 3_000 }).then(() => true, () => false)) await leave.click();
}

async function openPreview(page: Page) {
  await seedPostAdDraft(page, { resumeInThisTab: true });
  await page.goto("/");
  await expect(async () => {
    await page.getByRole("link", { name: "+ Post ad" }).first().click();
    await expect(page).toHaveURL(/\/post/, { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await expect(page.getByText("We restored the ad you were writing on this device")).toBeVisible();
  await photoInput(page).setInputFiles(PHOTOS);
  const owner = page.getByRole("button", { name: "Owner", exact: true });
  if (await owner.isVisible()) await owner.click();
  await expect(page.getByRole("button", { name: "Preview Ad" })).toBeEnabled({ timeout: 20_000 });
  await page.getByRole("button", { name: "Preview Ad" }).click();
  await expect(page.getByRole("button", { name: "← Back" })).toBeVisible();
}

/** The browser Back button on the post-ad preview returns to the form, not to the page before
 * `/post`. The wizard's steps are component state, so before PostAdWizard gave the preview its own
 * history entry, Back on the preview left `/post` entirely — an ad visitor who had filled in the
 * whole form landed back on the home page with nothing posted (29 Sept 2026).
 *
 * The form is filled by a seeded draft (support/postAd.ts) instead of typing: the location step needs a Google Maps pin, which a local dev
 * server does not have. */

test.describe("post-ad preview back button", () => {
  test("browser Back on the preview returns to the details step with the form intact", async ({ page }) => {
    await seedPostAdDraft(page, { resumeInThisTab: true });

    await page.goto("/");
    // Retried: the email nudge can open mid-click and swallow it.
    await expect(async () => {
      await page.getByRole("link", { name: "+ Post ad" }).first().click();
      await expect(page).toHaveURL(/\/post/, { timeout: 10_000 });
    }).toPass({ timeout: 60_000 });

    await expect(page.getByText("We restored the ad you were writing on this device")).toBeVisible();
    await photoInput(page).setInputFiles(PHOTOS);
    // The seeded demo user has not said whether they are an owner or an agent, so the form asks.
    const owner = page.getByRole("button", { name: "Owner", exact: true });
    if (await owner.isVisible()) await owner.click();
    await expect(page.getByRole("button", { name: "Preview Ad" })).toBeEnabled({ timeout: 20_000 });

    await page.getByRole("button", { name: "Preview Ad" }).click();
    await expect(page.getByRole("button", { name: "← Back" })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/post/);
    // With Featured in the total, the first Back shows the fee-only message (once per post attempt); carry on to the form.
    await leaveFeeOnlyMessageIfShown(page);
    await expect(page.getByRole("button", { name: "Preview Ad" })).toBeVisible();
    await expect(fieldInput(page, "Title")).toHaveValue(DRAFT_TITLE);

    // Previewing again and using the in-page Back keeps history consistent: one more browser Back
    // then leaves the form for the home page, rather than needing a dead extra press.
    await page.getByRole("button", { name: "Preview Ad" }).click();
    await expect(page.getByRole("button", { name: "← Back" })).toBeVisible();
    await page.getByRole("button", { name: "← Back" }).click();
    // If Featured pricing arrived only after the first Back, the message shows on this one instead.
    await leaveFeeOnlyMessageIfShown(page);
    await expect(page.getByRole("button", { name: "Preview Ad" })).toBeVisible();
    await page.goBack();
    await expect(page).not.toHaveURL(/\/post/);
  });

  test("leaving Preview with Featured selected takes Featured off and says the ad can go live without it", async ({ page }) => {
    await openPreview(page);
    const pay = page.locator("[data-preview-actions] button").last();
    // Pricing loads after Preview opens; wait for Featured to show up in the total, or skip where this server has none.
    const featuredInTotal = await expect(page.locator("[data-preview-pay-box]"))
      .toContainText("Featured", { timeout: 10_000 })
      .then(() => true, () => false);
    test.skip(!featuredInTotal, "No Featured price on this server, so nothing to take off");
    const before = await pay.textContent();

    await page.getByRole("button", { name: "← Back" }).click();
    const dialog = page.locator("[data-preview-fee-only-dialog]");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Featured is optional");
    // Still on Preview, and the Pay button no longer includes Featured.
    await expect(page.getByRole("button", { name: "← Back" })).toBeVisible();
    await expect(pay).not.toHaveText(before!);

    // Keep Featured puts it back.
    await dialog.getByRole("button", { name: /Keep Featured/ }).click();
    await expect(dialog).toBeHidden();
    await expect(pay).toHaveText(before!);

    // Once per post attempt: Back now goes straight to the form.
    await page.getByRole("button", { name: "← Back" }).click();
    await expect(page.getByRole("button", { name: "Preview Ad" })).toBeVisible();
  });
});
