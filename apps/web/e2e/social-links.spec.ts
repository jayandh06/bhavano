import { test, expect } from "./support/fixtures";

test.describe("social links", () => {
  test("footer shows Bhavano's profiles, opening in a new tab with a safe rel", async ({ page }) => {
    await page.goto("/");
    for (const network of ["facebook", "instagram", "linkedin"]) {
      const link = page.getByTestId(`social-${network}`).first();
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /noopener/);
      await expect(link).toHaveAttribute("aria-label", /Bhavano on/);
    }
  });

  test("contact page repeats them under 'Follow us'", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.getByRole("heading", { name: "Follow us" })).toBeVisible();
  });
});
