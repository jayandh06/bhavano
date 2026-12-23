import type { ReverseGeocodeResultDto } from "@bhavano/types";
import { getMarket, marketFromPath } from "@bhavano/types/market";
import { findMapsLink, parseCoordinates, parseMapsUrl, pointFromMapsUrl } from "@bhavano/types/mapsLink";
import type { PinSetMethod } from "@bhavano/types/postFieldEvents";
import { resolveMapsLinkAction, reverseGeocodeAction } from "@/app/actions/locations";

/** What the two location steps share: LocationMapPicker (a pin on a map) and LocationSpotPicker (the map moves under a fixed pin). */

export interface LatLng {
  lat: number;
  lng: number;
}

/** Half the side, in degrees, of the box around the seller's city that search results are preferred from: about 40 km. */
const SEARCH_BIAS_DEGREES = 0.36;
/** A lookup that has not answered by now is treated as failed, so the seller gets "Try again" instead of an endless "Looking up…". */
const LOOKUP_TIMEOUT_MS = 12_000;

export function boundsAround({ lat, lng }: LatLng): google.maps.LatLngBoundsLiteral {
  return {
    south: lat - SEARCH_BIAS_DEGREES,
    north: lat + SEARCH_BIAS_DEGREES,
    west: lng - SEARCH_BIAS_DEGREES,
    east: lng + SEARCH_BIAS_DEGREES,
  };
}

export async function reverseGeocodeWithTimeout(lat: number, lng: number): Promise<ReverseGeocodeResultDto> {
  let timer: number | undefined;
  try {
    return await Promise.race([
      reverseGeocodeAction(lat, lng),
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error("Location lookup timed out")), LOOKUP_TIMEOUT_MS);
      }),
    ]);
  } finally {
    window.clearTimeout(timer);
  }
}

/** The device's position, asking for permission if needed. Rejects with a message for the seller.
 *
 * enableHighAccuracy + maximumAge: 0 on purpose. The defaults permit a cached, IP-derived fix that can be kilometres out, which would be
 * worse than no pin, because the pin *looks* deliberate once it is placed. */
export function currentPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Your browser can't share a location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      (geoError) =>
        reject(
          new Error(
            geoError.code === geoError.PERMISSION_DENIED
              ? "Location permission denied. Search for the address or choose the spot on the map instead."
              : "Couldn't get your location. Search for the address or choose the spot on the map instead.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  });
}

/** Where the seller is, only if they ALREADY allowed it, as a starting view for a map: most are not at the property, so nothing is placed.
 * Never asks: that would fire a browser prompt the moment the map appears, which is easy to dismiss permanently and then hard to recover
 * from. Null when not allowed or not known. */
export async function positionIfAllowed(): Promise<LatLng | null> {
  try {
    const status = await navigator.permissions.query({ name: "geolocation" as PermissionName });
    if (status.state !== "granted") return null;
    return await new Promise((resolve) =>
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
        () => resolve(null),
        { timeout: 10_000, maximumAge: 60_000 },
      ),
    );
  } catch {
    // Permissions API unsupported (older Safari).
    return null;
  }
}

/** Google's address suggestions on a search box, within the market's country (India on bhavano.com, the US under /us, read from the URL path;
 * the BFF's placeAutocomplete, the app's search, restricts the same way). Enter without choosing gives only the typed text, so the first
 * suggestion for it is taken. A pasted Google Maps link, or coordinates, is used at once: owners of plots often have no address to search,
 * but have been sent a location. `stillWanted` says whether the seller has done something else while that was being found. */
export function attachPlaceSearch(
  input: HTMLInputElement,
  options: {
    near?: LatLng | null;
    onPlace: (place: LatLng, method: Extract<PinSetMethod, "search" | "link">) => void;
    /** The message is for the seller. */
    onNotFound: (message: string) => void;
    /** A pasted link is being opened (about a second), or no longer is. */
    onOpeningLink: (opening: boolean) => void;
    onStart: () => void;
    /** Called when a search starts; the function it returns says whether its result is still wanted. */
    track: () => () => boolean;
  },
): google.maps.places.Autocomplete {
  const country = getMarket(marketFromPath(window.location.pathname)).countryCode.toLowerCase();
  const autocomplete = new google.maps.places.Autocomplete(input, { componentRestrictions: { country }, fields: ["geometry"] });
  if (options.near) autocomplete.setBounds(boundsAround(options.near));

  async function pickFirst(text: string) {
    const isCurrent = options.track();
    const stillWanted = () => isCurrent() && input.value === text;
    try {
      const { predictions } = await new google.maps.places.AutocompleteService().getPlacePredictions({
        input: text,
        componentRestrictions: { country },
        locationBias: autocomplete.getBounds() ?? undefined,
      });
      const first = predictions[0];
      const location = first
        ? await new Promise<google.maps.LatLng | undefined>((resolve) =>
            new google.maps.places.PlacesService(document.createElement("div")).getDetails(
              { placeId: first.place_id, fields: ["geometry"] },
              (place) => resolve(place?.geometry?.location),
            ),
          )
        : undefined;
      if (!stillWanted()) return;
      if (!first || !location) {
        options.onNotFound("Couldn't find that place. Choose one from the list, or use the map.");
        return;
      }
      input.value = first.description;
      options.onPlace({ lat: location.lat(), lng: location.lng() }, "search");
    } catch {
      if (stillWanted()) options.onNotFound("Couldn't find that place. Choose one from the list, or use the map.");
    }
  }

  /** True when the box holds a link or coordinates, which are then being used. */
  function takeLink(): boolean {
    const text = input.value;
    const coordinates = parseCoordinates(text);
    const link = coordinates ? null : findMapsLink(text);
    if (!coordinates && !link) return false;
    if (text === openingText) return true;
    options.onStart();
    const url = link ? parseMapsUrl(link) : null;
    const known = coordinates ?? (url && pointFromMapsUrl(url));
    if (known) {
      input.value = "";
      options.onPlace(known, "link");
    } else if (link) {
      void openLink(link, text);
    }
    return true;
  }

  let openingText: string | null = null;
  async function openLink(link: string, text: string) {
    openingText = text;
    const isCurrent = options.track();
    const stillWanted = () => isCurrent() && input.value === text;
    options.onOpeningLink(true);
    try {
      const found = await resolveMapsLinkAction(link);
      if (!stillWanted()) return;
      if (found) {
        input.value = "";
        options.onPlace(found, "link");
      } else {
        options.onNotFound("Couldn't find one place in that link. Share the place itself from Google Maps, or search for the address.");
      }
    } catch {
      if (stillWanted()) options.onNotFound("Couldn't open that link. Paste it again, or search for the address.");
    } finally {
      // A later link may have taken over.
      if (openingText === text) {
        openingText = null;
        options.onOpeningLink(false);
      }
    }
  }

  // "input", not "paste": a phone keyboard's clipboard suggestion only sends the first. The short wait lets a typed address finish.
  let linkTimer: number | undefined;
  input.addEventListener("input", () => {
    window.clearTimeout(linkTimer);
    linkTimer = window.setTimeout(takeLink, 250);
  });

  autocomplete.addListener("place_changed", () => {
    if (takeLink()) return;
    options.onStart();
    const location = autocomplete.getPlace()?.geometry?.location;
    if (location) options.onPlace({ lat: location.lat(), lng: location.lng() }, "search");
    else if (input.value.trim()) void pickFirst(input.value);
  });
  return autocomplete;
}

/** On a phone the keyboard covers the lower half of the screen, and with it the address suggestions under the box.
 * Bring the box up to the top once the keyboard has opened. */
export function liftSearchOnPhones(input: HTMLInputElement | null) {
  if (window.innerWidth >= 640) return;
  window.setTimeout(() => input?.scrollIntoView({ block: "start", behavior: "smooth" }), 300);
}
