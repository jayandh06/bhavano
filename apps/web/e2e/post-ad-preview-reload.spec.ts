import { test, expect } from "./support/fixtures";
import { DRAFT_TITLE, PHOTOS, fieldInput, seedPostAdDraft } from "./support/postAd";

/** A reload on the post-ad Preview comes back to Preview, not to the top of the form.
 *
 * Before, the draft resumed one step back, on Details, under the "We restored the ad" notice. On 5 Dec 2026 an iPhone seller's page
 * reloaded on Preview (the ad already saved there, only the ₹50 fee left) and they left the restored form four seconds later.
 *
 * The seeded draft is a storage ad, a category with no "Posted by" field, so the form asks owner or agent separately. That answer has to
 * survive the reload too, or the restored form has a problem left and stays on Details. */

test.describe("post-ad preview reload", () => {
  test("reloading on Preview reopens Preview, and Back still returns to the filled-in form", async ({ page }) => {
    await seedPostAdDraft(page, { resumeInThisTab: true });
    await page.goto("/post");
    await expect(page.getByText("We restored the ad you were writing on this device")).toBeVisible();

    await page.locator('input[type="file"][accept^="image/"]').setInputFiles(PHOTOS);
    const owner = page.getByRole("button", { name: "Owner", exact: true });
    if (await owner.isVisible()) await owner.click();
    await expect(page.getByRole("button", { name: "Preview Ad" })).toBeEnabled({ timeout: 20_000 });

    await page.getByRole("button", { name: "Preview Ad" }).click();
    await expect(page.getByRole("heading", { name: "Does your ad look right?" })).toBeVisible();
    // Let the debounced field save (step "review", the owner answer) and the photo save land.
    await page.waitForTimeout(1_500);

    await page.reload();
    await expect(page.getByRole("heading", { name: "Does your ad look right?" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("We restored the ad you were writing on this device")).toHaveCount(0);

    await page.goBack();
    await expect(page).toHaveURL(/\/post/);
    await expect(page.getByRole("button", { name: "Preview Ad" })).toBeVisible();
    await expect(fieldInput(page, "Title")).toHaveValue(DRAFT_TITLE);
  });

  test("a reload on Details stays on Details, with the owner answer kept", async ({ page }) => {
    await seedPostAdDraft(page, { resumeInThisTab: true });
    await page.goto("/post");
    await expect(page.getByText("We restored the ad you were writing on this device")).toBeVisible();
    await page.locator('input[type="file"][accept^="image/"]').setInputFiles(PHOTOS);
    const owner = page.getByRole("button", { name: "Owner", exact: true });
    if (await owner.isVisible()) await owner.click();
    await expect(page.getByRole("button", { name: "Preview Ad" })).toBeEnabled({ timeout: 20_000 });
    await page.waitForTimeout(1_500);

    await page.reload();
    await expect(page.getByText("We restored the ad you were writing on this device")).toBeVisible();
    // "Preview Ad" rather than "Choose Owner or Agent": the answer came back with the draft.
    await expect(page.getByRole("button", { name: "Preview Ad" })).toBeEnabled({ timeout: 20_000 });
    await expect(page.getByRole("heading", { name: "Does your ad look right?" })).toHaveCount(0);
  });
});
