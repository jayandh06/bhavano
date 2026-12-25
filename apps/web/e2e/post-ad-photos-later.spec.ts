import { test, expect } from "./support/fixtures";
import { NEW_SELLER_PHONE } from "./support/constants";
import { seedPostAdDraft } from "./support/postAd";
import { signInAs } from "./support/signIn";

/** A seller with no photos ready saves the ad and adds them later (docs/plans/save-ad-add-photos-later.md). Adding the photos needs
 * storage, which the test server has not got, so this stops at the page that asks for them. */
test("an ad can be saved without photos, and waits for them", async ({ page, context, baseURL }) => {
  await context.clearCookies();
  await signInAs(context, NEW_SELLER_PHONE, baseURL);
  await seedPostAdDraft(page, { resumeInThisTab: true });
  await page.goto("/post?form=v2");

  const owner = page.getByRole("button", { name: "Owner", exact: true });
  await expect(page.getByText("We restored the ad you were writing on this device")).toBeVisible();
  if (await owner.isVisible()) await owner.click();
  await page.getByRole("button", { name: "Save my ad, add photos later" }).click();

  await expect(page).toHaveURL(/\/my-listings\/[^/]+\/photos\?saved=1/, { timeout: 45_000 });
  await expect(page.getByRole("heading", { name: "Your ad is saved" })).toBeVisible();
  await expect(page.getByText("0 of 3 added.")).toBeVisible();

  // The link sent by email or push lands on the same page.
  const id = new URL(page.url()).pathname.split("/")[2];
  await page.goto(`/my-listings/${id}/edit?add=photos`);
  await expect(page).toHaveURL(new RegExp(`/my-listings/${id}/photos$`));
  // So does the WhatsApp button, instead of asking for a payment.
  await page.goto(`/my-listings?openPublishCheckout=${id}`);
  await expect(page).toHaveURL(new RegExp(`/my-listings/${id}/photos$`));

  await page.goto("/my-listings");
  await expect(page.getByRole("link", { name: "Add photos" }).and(page.locator(`[href="/my-listings/${id}/photos"]`))).toBeVisible();
  await expect(page.getByText("Waiting for photos").first()).toBeVisible();
});
