import type { ReverseGeocodeResultDto } from "@bhavano/types";
import { getMarket, marketFromPath } from "@bhavano/types/market";
import { reverseGeocodeAction } from "@/app/actions/locations";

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
 * suggestion for it is taken. `stillWanted` says whether the seller has done something else while that was being found. */
export function attachPlaceSearch(
  input: HTMLInputElement,
  options: {
    near?: LatLng | null;
    onPlace: (place: LatLng) => void;
    onNotFound: () => void;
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
        options.onNotFound();
        return;
      }
      input.value = first.description;
      options.onPlace({ lat: location.lat(), lng: location.lng() });
    } catch {
      if (stillWanted()) options.onNotFound();
    }
  }

  autocomplete.addListener("place_changed", () => {
    options.onStart();
    const location = autocomplete.getPlace()?.geometry?.location;
    if (location) options.onPlace({ lat: location.lat(), lng: location.lng() });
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
