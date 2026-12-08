import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { slugify } from "@bhavano/types/slugify";

/** Selects a city via the header's `LocationPicker` (the "Change city" chip) and waits for the
 * resulting navigation — shared by every spec that needs a specific city selected first. */
export async function selectCity(page: Page, cityName: string) {
  // If this follows a just-completed client-side navigation (e.g. a Link click elsewhere on
  // the page), the header can still be mid-hydration for a moment — clicking too early makes
  // the LocationPicker button unstable (Playwright retries "element detached from DOM" as React
  // finishes settling in). Cheap and reliable in practice; `networkidle` alone isn't quite
  // enough since it only tracks network activity, not React hydration.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);

  const cityChip = page.getByRole("button", { name: "Change city" });
  await cityChip.click();
  await expect(page.getByText("Choose your location")).toBeVisible();
  // LocationPicker's `CityRow` is the only <button> anywhere on the page named after a city
  // (footer/mega-menu city links are <a> elements, a different accessible role).
  await page.getByRole("button", { name: cityName, exact: false }).click();

  // The click triggers a client-side (soft) navigation — wait for the header chip to actually
  // reflect the new city before returning, so callers don't race the in-flight re-render (e.g.
  // clicking a "?city=" link built from the *old* props a moment too early).
  await expect(cityChip.getByText(cityName, { exact: true })).toBeVisible();
  // Picking a city always lands on that city's path (`/pune`, or `/pune/buy` from a category page).
  // Checking the URL as well as the chip catches a navigation that showed the new city and was then
  // undone, which otherwise surfaces later as a confusing failure in the caller.
  const cityPath = new RegExp(`/${slugify(cityName)}(?:[/?#]|$)`);
  await expect(page).toHaveURL(cityPath);

  // The text updating doesn't guarantee every Link on the page has finished re-hydrating its
  // click handler yet — without this, a caller that immediately clicks a nav link right after
  // this returns can have the click silently fall through (no navigation at all) often enough
  // to make callers flaky.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(300);
  // Still there after settling: the city change was not reverted by anything still in flight.
  await expect(page).toHaveURL(cityPath);
  await expect(cityChip.getByText(cityName, { exact: true })).toBeVisible();
}
