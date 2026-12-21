import { test, expect } from "./support/fixtures";

const LISTING_TITLE = "3 BHK Apartment in Koramangala";

// Public page: run as a guest. The demo user owns every seeded listing, so a logged-in view hides the Contact buttons.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe("listing detail", () => {
  test("opens from the grid (new tab) and renders title/specs/breadcrumbs/JSON-LD", async ({ page, context }) => {
    await page.goto("/bengaluru/buy/apartment");

    // ListingCard opens the detail page in a new tab (target="_blank").
    const [detailPage] = await Promise.all([context.waitForEvent("page"), page.getByText(LISTING_TITLE).first().click()]);
    await detailPage.waitForLoadState();

    await expect(detailPage.getByRole("heading", { name: LISTING_TITLE })).toBeVisible();
    // `visible: true`: the phone header's city chip ("Bengaluru") is in the DOM but hidden at this
    // desktop size, and it comes before the listing's own location line.
    await expect(detailPage.getByText("Koramangala", { exact: false }).filter({ visible: true }).first()).toBeVisible();
    await expect(detailPage.getByText("Bengaluru", { exact: false }).filter({ visible: true }).first()).toBeVisible();

    const jsonLdBlocks = await detailPage.locator('script[type="application/ld+json"]').allTextContents();
    expect(jsonLdBlocks.length).toBeGreaterThan(0);
    const parsed = jsonLdBlocks.map((json) => JSON.parse(json));
    expect(parsed.some((d) => d["@type"] === "BreadcrumbList")).toBe(true);
    // Property categories use RealEstateListing (page.tsx); Product is only for the non-property ones (e.g. furniture).
    expect(parsed.some((d) => d["@type"] === "RealEstateListing")).toBe(true);

    // The "send it to your groups" card is for the ad's own signed-in owner only.
    await expect(detailPage.locator("[data-owner-share]")).toHaveCount(0);
  });
});
