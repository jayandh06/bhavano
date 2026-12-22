import { test, expect } from "./support/fixtures";

const LISTING_TITLE = "3 BHK Apartment in Koramangala";

// The demo user owns every seeded listing. docs/plans/owner-sharing-2026-12.md
test.describe("owner sharing their own ad", () => {
  test("their live ad page offers one WhatsApp button, tagged as an owner share, and a tap is recorded", async ({ page, context }) => {
    await page.goto("/bengaluru/buy/apartment");
    const [ad] = await Promise.all([context.waitForEvent("page"), page.getByText(LISTING_TITLE).first().click()]);
    await ad.waitForLoadState();

    const card = ad.locator('[data-owner-share="listing_page"]').filter({ visible: true });
    const share = card.getByRole("link", { name: "Share on WhatsApp" });
    await expect(share).toBeVisible();
    const message = new URL((await share.getAttribute("href"))!).searchParams.get("text")!;
    expect(message).toContain(LISTING_TITLE);
    expect(message).toContain("utm_source=whatsapp&utm_medium=share&utm_campaign=owner_share");

    // The tap opens WhatsApp in a new tab; stop that request, only our own record of the tap matters here.
    await context.route(/wa\.me|whatsapp\.com/, (route) => route.abort());
    const [tap] = await Promise.all([
      ad.waitForRequest((request) => (request.postData() ?? "").includes("event=share_whatsapp")),
      share.click(),
    ]);
    expect(tap.postData()).toContain("screen=share&event=share_whatsapp&surface=listing_page");
  });

  test("My listings names the share button", async ({ page }) => {
    await page.goto("/my-listings");
    await expect(page.getByRole("link", { name: "Share on WhatsApp" }).first()).toHaveText("Share");
  });
});
