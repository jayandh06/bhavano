import { test, expect } from "./support/fixtures";
import { cutLookups, fakeGoogleMaps } from "./support/fakeMaps";
import { seedPostAdDraft } from "./support/postAd";

/** The two location steps of the post-ad form (docs/plans/faster-location-pin-step.md), against a stand-in for Google Maps. The address
 * lookup is a server action: these tests cut it off, so they cover what a seller sees when it fails. */

for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  test.describe(`post-ad map, ${name}`, () => {
    test.use({ viewport });

    test("Enter takes the first suggestion, and a failed lookup can be tried again", async ({ page }) => {
      await fakeGoogleMaps(page);
      const lookups = await cutLookups(page);
      await seedPostAdDraft(page, { scenarioId: "apartment-rent-standard", blank: "details", resumeInThisTab: true, noPin: true });
      await page.goto("/post?city=bengaluru&form=v2&map=pin");

      const location = page.locator("#post-field-location");
      const search = location.getByPlaceholder(/Search the property/);
      await expect.poll(() => page.evaluate(() => window.__fakeMaps.maps[0]?.options.gestureHandling)).toBe("greedy");
      expect(await page.evaluate(() => window.__fakeMaps.markerShown)).toBe(false);
      await expect(location).toContainText("No pin yet.");
      await expect(location).toContainText("Close is good enough");
      // Results near the seller's city first.
      const bounds = await page.evaluate(() => window.__fakeMaps.bounds);
      expect(bounds!.south).toBeLessThan(12.97);
      expect(bounds!.north).toBeGreaterThan(12.97);

      await search.fill("zzzz");
      await page.evaluate(() => window.__fakeMaps.enter());
      await expect(location.getByRole("alert")).toContainText("Couldn't find that place");
      expect(await page.evaluate(() => window.__fakeMaps.markerShown)).toBe(false);

      await search.fill("MG Road");
      await page.evaluate(() => window.__fakeMaps.enter());
      await expect(search).toHaveValue("MG Road, Bengaluru, Karnataka");
      expect(await page.evaluate(() => window.__fakeMaps.markerShown)).toBe(true);

      const retry = location.getByRole("button", { name: "Try again" });
      await expect(retry).toBeVisible();
      await expect(page.getByText("Not found yet").first()).toBeVisible();
      await expect(page.getByText("Looking up…")).toHaveCount(0);
      const before = lookups.count;
      await retry.click();
      await expect.poll(() => lookups.count).toBeGreaterThan(before);
      await expect(retry).toBeVisible();
    });

    test("the map moves under a fixed pin", async ({ page }) => {
      await fakeGoogleMaps(page);
      const lookups = await cutLookups(page);
      const pins: string[] = [];
      page.on("request", (request) => {
        const body = request.url().includes("/api/analytics/pageview") ? (request.postData() ?? "") : "";
        if (body.includes("event=pin_set") || body.includes("map=")) pins.push(body);
      });
      await seedPostAdDraft(page, { scenarioId: "apartment-rent-standard", blank: "details", resumeInThisTab: true, noPin: true });
      await page.goto("/post?city=bengaluru&form=v2&map=move");
      const location = page.locator("#post-field-location");
      const lastMap = () => page.evaluate(() => window.__fakeMaps.maps.at(-1));

      // The current location asks first; "No" goes to the search.
      await location.getByRole("button", { name: "Use my current location" }).click();
      await location.getByRole("button", { name: "No, I’ll search" }).click();
      await expect(location.getByRole("textbox")).toBeFocused();

      // Search places the pin and asks about it, with no large map.
      await location.getByRole("textbox").fill("MG Road");
      await page.evaluate(() => window.__fakeMaps.enter());
      await expect(location).toContainText("Is this the right spot?");
      await expect(page.getByRole("dialog", { name: "Choose the spot on the map" })).toHaveCount(0);
      await expect(location.getByRole("button", { name: "Try again" })).toBeVisible();

      // Adjusting: Escape changes nothing, "Set location here" takes the middle of the map.
      const dialog = page.getByRole("dialog", { name: "Choose the spot on the map" });
      await location.getByRole("button", { name: "Adjust on the map" }).click();
      await expect(dialog).toBeVisible();
      if (name === "phone") expect(await dialog.boundingBox()).toMatchObject({ x: 0, y: 0, width: 390, height: 844 });
      expect((await lastMap())!.options.gestureHandling).toBe("greedy");
      expect((await lastMap())!.center).toEqual({ lat: 12.975, lng: 77.606 });
      const before = lookups.count;
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      expect(lookups.count).toBe(before);

      await location.getByRole("button", { name: "Adjust on the map" }).click();
      await page.evaluate(() => {
        window.__fakeMaps.maps.at(-1)!.center = { lat: 12.98, lng: 77.61 };
      });
      expect(lookups.count).toBe(before); // moving looks nothing up
      await dialog.getByRole("button", { name: "Set location here" }).click();
      await expect(dialog).toHaveCount(0);
      await expect.poll(() => lookups.count).toBeGreaterThan(before);
      expect(pins.some((body) => body.includes("event=pin_set&field=map"))).toBe(true);
      expect(pins.some((body) => body.includes("/post/details") && body.includes("map=move"))).toBe(true);
    });

    test("with no city known, the map asks to zoom in before a spot can be set", async ({ page }) => {
      await fakeGoogleMaps(page);
      await cutLookups(page);
      await seedPostAdDraft(page, { scenarioId: "apartment-rent-standard", blank: "details", resumeInThisTab: true, noPin: true });
      await page.goto("/post?form=v2&map=move");
      const location = page.locator("#post-field-location");
      await location.getByRole("button", { name: "Choose the spot on the map" }).click();
      const dialog = page.getByRole("dialog", { name: "Choose the spot on the map" });
      const zoomIn = dialog.getByRole("button", { name: "Zoom in to the street" });
      await expect(zoomIn).toBeVisible();
      for (let i = 0; i < 3; i++) await zoomIn.click();
      await expect(dialog.getByRole("button", { name: "Set location here" })).toBeVisible();
    });
  });
}
