import type { Page } from "@playwright/test";
import { test, expect } from "./support/fixtures";
import { seedPostAdDraft } from "./support/postAd";

/** The map on the post-ad form (docs/plans/faster-location-pin-step.md, phase 1), against a small stand-in for Google Maps, as tests have no
 * Maps key. The address lookup is a server action: these tests cut it off, so they cover what a seller sees when it fails. */

interface FakeMaps {
  mapOptions: Record<string, unknown>;
  markerShown: boolean;
  marker: { lat: number; lng: number } | null;
  bounds: { south: number; north: number; west: number; east: number } | null;
  /** What Google's box does on Enter with nothing chosen: the text only, no place. */
  enter: () => void;
  tap: (lat: number, lng: number) => void;
}
declare global {
  interface Window {
    __fakeMaps: FakeMaps;
  }
}

async function fakeGoogleMaps(page: Page) {
  await page.addInitScript(() => {
    const point = (p: { lat: number; lng: number }) => ({ lat: () => p.lat, lng: () => p.lng });
    const state = { mapOptions: {}, markerShown: false, marker: null, bounds: null } as unknown as FakeMaps;
    window.__fakeMaps = state;
    class Map {
      constructor(_el: HTMLElement, options: Record<string, unknown>) {
        state.mapOptions = options;
      }
      addListener(event: string, handler: (e: unknown) => void) {
        if (event === "click") state.tap = (lat, lng) => handler({ latLng: point({ lat, lng }) });
      }
      panTo() {}
      setZoom() {}
      setCenter() {}
    }
    class Marker {
      constructor(options: { map: unknown }) {
        state.markerShown = !!options.map;
      }
      setMap(map: unknown) {
        state.markerShown = !!map;
      }
      setPosition(p: { lat: number; lng: number }) {
        state.marker = p;
      }
      getPosition() {
        return state.marker && point(state.marker);
      }
      addListener() {}
    }
    class Autocomplete {
      setBounds(bounds: FakeMaps["bounds"]) {
        state.bounds = bounds;
      }
      getBounds() {
        return state.bounds;
      }
      getPlace() {
        return { name: "typed text" };
      }
      addListener(_event: string, handler: () => void) {
        state.enter = handler;
      }
    }
    class AutocompleteService {
      async getPlacePredictions({ input }: { input: string }) {
        return { predictions: input.startsWith("MG") ? [{ place_id: "mg", description: "MG Road, Bengaluru, Karnataka" }] : [] };
      }
    }
    class PlacesService {
      getDetails(_request: unknown, done: (place: unknown) => void) {
        done({ geometry: { location: point({ lat: 12.975, lng: 77.606 }) } });
      }
    }
    (window as unknown as { google: unknown }).google = {
      maps: { Map, Marker, places: { Autocomplete, AutocompleteService, PlacesService } },
    };
  });
}

/** Fails every server action (the address lookup) and counts them. */
async function cutLookups(page: Page) {
  const seen = { count: 0 };
  await page.route("**/post**", (route) => {
    if (!route.request().headers()["next-action"]) return route.fallback();
    seen.count += 1;
    return route.abort();
  });
  return seen;
}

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
      await page.goto("/post?city=bengaluru&form=v2");

      const location = page.locator("#post-field-location");
      const search = location.getByPlaceholder(/Search the property/);
      await expect.poll(() => page.evaluate(() => window.__fakeMaps.mapOptions.gestureHandling)).toBe("greedy");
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
  });
}
