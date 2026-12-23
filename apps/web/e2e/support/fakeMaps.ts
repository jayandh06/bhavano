import type { Page } from "@playwright/test";

/** A small stand-in for Google Maps, as tests have no Maps key. `loadGoogleMaps` uses `window.google.maps` when it is already there. */
export interface FakeMaps {
  /** Every map made, in order. */
  maps: { options: Record<string, unknown>; center: { lat: number; lng: number }; zoom: number; type?: string }[];
  markerShown: boolean;
  bounds: { south: number; north: number; west: number; east: number } | null;
  /** What Google's box does on Enter with nothing chosen: the text only, no place. */
  enter: () => void;
}
declare global {
  interface Window {
    __fakeMaps: FakeMaps;
  }
}

export async function fakeGoogleMaps(page: Page) {
  await page.addInitScript(() => {
    type Point = { lat: number; lng: number };
    const point = (p: Point) => ({ lat: () => p.lat, lng: () => p.lng });
    const plain = (p: Point | ReturnType<typeof point>): Point =>
      typeof p.lat === "function" ? { lat: p.lat(), lng: (p as ReturnType<typeof point>).lng() } : (p as Point);
    const state = { maps: [], markerShown: false, bounds: null } as unknown as FakeMaps;
    window.__fakeMaps = state;
    class Map {
      own: FakeMaps["maps"][number];
      handlers: Record<string, () => void> = {};
      constructor(_el: HTMLElement, options: { center: Point; zoom: number }) {
        this.own = { options, center: options.center, zoom: options.zoom };
        state.maps.push(this.own);
      }
      addListener(event: string, handler: () => void) {
        this.handlers[event] = handler;
        return { remove() {} };
      }
      panTo(p: Point) {
        this.own.center = plain(p);
      }
      setCenter(p: Point) {
        this.own.center = plain(p);
      }
      getCenter() {
        return point(this.own.center);
      }
      getZoom() {
        return this.own.zoom;
      }
      setMapTypeId(type: string) {
        this.own.type = type;
      }
      setZoom(zoom: number) {
        this.own.zoom = zoom;
        this.handlers.zoom_changed?.();
      }
    }
    class Marker {
      position: Point | null = null;
      constructor(options: { map: unknown }) {
        state.markerShown = !!options.map;
      }
      setMap(map: unknown) {
        state.markerShown = !!map;
      }
      setPosition(p: Point) {
        this.position = p;
      }
      getPosition() {
        return this.position && point(this.position);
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

/** Fails every server action on the post page (the address lookup) and counts them. */
export async function cutLookups(page: Page) {
  const seen = { count: 0 };
  await page.route("**/post**", (route) => {
    if (!route.request().headers()["next-action"]) return route.fallback();
    seen.count += 1;
    return route.abort();
  });
  return seen;
}
