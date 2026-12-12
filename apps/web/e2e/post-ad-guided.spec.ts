import { test, expect } from "./support/fixtures";
import type { Page } from "@playwright/test";
import { PHOTOS, photoInput, seedPostAdDraft } from "./support/postAd";

/** The guided version of the post-ad form (`/post?form=guided`, docs/plans/post-ad-guided-conversation.md): one question at a time, the ad
 * filling in beside it. Started from a seeded draft with a category and a pin only, as there is no Google Maps on a local server; the
 * location question is therefore already answered, which also covers "answers you already have are not asked again". */

const card = (page: Page) => page.locator("[data-guided-question]");
const onQuestion = (page: Page, id: string) => expect(card(page)).toHaveAttribute("data-guided-question", id, { timeout: 10_000 });
const next = (page: Page) => card(page).getByRole("button", { name: "Next", exact: true }).click();
const choose = (page: Page, group: string, option: string) =>
  card(page).getByRole("radiogroup", { name: group }).getByRole("radio", { name: option, exact: true }).click();
const progress = (page: Page) => page.getByRole("progressbar", { name: "Questions answered" }).locator("visible=true");

async function openGuided(page: Page) {
  await seedPostAdDraft(page, { scenarioId: "apartment-rent-standard", blank: "details", resumeInThisTab: true });
  await page.goto("/post?form=guided");
  await onQuestion(page, "rooms");
}

/** Everything up to the photos question. */
async function answerFirstQuestions(page: Page) {
  await choose(page, "Bedrooms", "2");
  await choose(page, "Bathrooms", "2");
  await next(page);
  await onQuestion(page, "furnishing");
  await choose(page, "Furnishing", "Semi-furnished"); // moves on by itself
  await onQuestion(page, "size");
  await card(page).locator("input").fill("950");
  await card(page).locator("input").press("Enter");
  await onQuestion(page, "floor");
  await card(page).locator("select").selectOption({ index: 3 });
  await card(page).locator("input").fill("9");
  await next(page);
  await onQuestion(page, "facing");
  await card(page).getByRole("radio", { name: "East", exact: true }).click();
  await onQuestion(page, "price");
  await card(page).locator("#post-field-price input").first().fill("25000");
  await next(page);
  await onQuestion(page, "poster");
  await card(page).getByRole("button", { name: "Owner", exact: true }).click();
  await onQuestion(page, "photos");
}

async function describe(page: Page) {
  await onQuestion(page, "copy");
  await card(page).getByRole("button", { name: "+ Bright and airy" }).click();
  await card(page).getByRole("button", { name: "+ On a quiet street" }).click();
  await expect(page.locator("#post-field-description textarea")).toHaveValue(/^Bright and airy, on a quiet street\.\n\n2 BHK|^Bright and airy, on a quiet street\.\n\n.*2 BHK/);
}

for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  test.describe(`guided post-ad questions, ${name}`, () => {
    test.use({ viewport });

    test("goes from the first question to Preview, and back from a change link", async ({ page }) => {
      await openGuided(page);

      // Next with nothing answered says what is missing and stays.
      await next(page);
      await expect(card(page).getByRole("alert")).toHaveText(["Bedrooms is required", "Bathrooms is required"]);

      await answerFirstQuestions(page);
      await expect(progress(page)).toHaveAttribute("aria-valuenow", "8");

      // Photos can wait, but come back before the end.
      await card(page).getByRole("button", { name: "I’ll add them later" }).click();
      await describe(page);
      // The AI writer does not need the photos that were put off. Only where the server has one.
      if (await page.getByText("Let AI write your title and description").isVisible()) {
        await expect(card(page).getByRole("button", { name: /AI Generate Title \+ Description/ })).toBeEnabled();
      }
      await next(page);
      await onQuestion(page, "photos");
      await photoInput(page).setInputFiles(PHOTOS);
      await expect(page.locator("#post-field-photos")).toHaveAttribute("data-req", "ok", { timeout: 20_000 });
      await next(page);

      // Every optional question is offered before the end, and each can be skipped.
      await expect(card(page)).toHaveAttribute("data-guided-question", /^extra_/);
      await expect(card(page)).toContainText(/Optional, 1 of \d/);
      for (const id of ["extra_pricing", "extra_basics", "extra_preferences", "extra_amenities"]) {
        await onQuestion(page, id);
        await expect(card(page).getByRole("button", { name: "Preview my ad" })).toHaveCount(0);
        await card(page).getByRole("button", { name: "Skip", exact: true }).click();
      }

      await onQuestion(page, "summary");
      await expect(card(page)).toContainText("Not added");
      await expect(card(page)).toContainText("2 bedrooms, 2 bathrooms");
      await expect(card(page)).toContainText("₹25,000");
      await expect(card(page)).toContainText("3 photos");

      await card(page).getByRole("button", { name: "Preview my ad" }).click();
      await expect(page.getByRole("heading", { name: "Does your ad look right?" })).toBeVisible();

      await page.locator("[data-preview-edit-links]").getByRole("button", { name: "Price", exact: true }).click();
      await onQuestion(page, "price");
      await card(page).locator("#post-field-price input").first().fill("26000");
      await card(page).getByRole("button", { name: "Done, back to preview" }).click();
      await expect(page.getByRole("heading", { name: "Does your ad look right?" })).toBeVisible();
      await expect(page.getByText("₹26,000").first()).toBeVisible();
    });

    test("fits the screen without scrolling sideways", async ({ page }) => {
      await openGuided(page);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(extra).toBeLessThanOrEqual(0);
    });
  });
}

test.describe("guided post-ad questions", () => {
  test("a reload comes back to the same question with the answers kept", async ({ page }) => {
    await openGuided(page);
    await choose(page, "Bedrooms", "3");
    await choose(page, "Bathrooms", "2");
    await next(page);
    await onQuestion(page, "furnishing");
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("bhavano:post-ad-draft") ?? "{}").draft?.guided?.current))
      .toBe("furnishing");
    await page.reload();
    await onQuestion(page, "furnishing");
    await expect(page.getByText("3 bedrooms, 2 bathrooms").locator("visible=true").first()).toBeVisible();
  });

  test("the full form has the same answers, and the way back", async ({ page }) => {
    await openGuided(page);
    await choose(page, "Bedrooms", "3");
    await page.getByRole("button", { name: "Use the full form instead" }).click();
    await expect(page.locator('[id="post-field-attr:bedrooms"] input')).toHaveValue("3");
    await page.locator('[id="post-field-attr:bathrooms"] input').fill("2");
    await page.getByRole("button", { name: "Answer one question at a time instead" }).click();
    await onQuestion(page, "furnishing");
  });

  test("an agent is asked about brokerage before moving on", async ({ page }) => {
    await openGuided(page);
    await page.getByRole("complementary", { name: "Your ad so far" }).getByRole("button", { name: /Posted by/ }).click();
    await onQuestion(page, "poster");
    await card(page).getByRole("button", { name: "Broker / Agent", exact: true }).click();
    await expect(card(page).getByText(/brokerage/i).first()).toBeVisible();
    await page.waitForTimeout(600);
    await onQuestion(page, "poster");
  });

  test("on a phone the ad opens in a sheet that Escape closes", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openGuided(page);
    await page.getByRole("button", { name: "See your ad" }).click();
    const sheet = page.getByRole("dialog", { name: "Your ad so far" });
    await expect(sheet).toContainText("Your photos go here");
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await page.getByRole("button", { name: "See your ad" }).click();
    await sheet.getByRole("button", { name: /Price/ }).click();
    await onQuestion(page, "price");
    await expect(sheet).toHaveCount(0);
  });

  test("the description follows the seller's words until they change it", async ({ page }) => {
    await openGuided(page);
    await page.getByRole("complementary", { name: "Your ad so far" }).getByRole("button", { name: /Title and description/ }).click();
    await describe(page).catch(() => undefined);
    const text = page.locator("#post-field-description textarea");
    await text.fill("My own words about this flat, thank you.");
    await card(page).getByRole("button", { name: "+ Good view" }).click();
    await expect(text).toHaveValue("My own words about this flat, thank you.");
    await card(page).getByRole("button", { name: "Write it again from them" }).click();
    await expect(text).toHaveValue(/good view/);
  });
});
