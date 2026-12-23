"use client";

import { useEffect, useRef, useState } from "react";
import type { ReverseGeocodeResultDto } from "@bhavano/types";
import type { PinSetMethod } from "@bhavano/types/postFieldEvents";
import { loadGoogleMaps } from "@/lib/googleMaps";
import { reverseGeocodeAction } from "@/app/actions/locations";
import { Icon } from "./Icon";
import { getMarket, marketFromPath } from "@bhavano/types/market";
import type { RequiredState } from "@/lib/requiredFieldState";

// Matches lib/formStyles.ts — text-base on mobile so iOS does not zoom on focus.
const fieldClass =
  "w-full border border-border rounded-[9px] px-3.5 py-3 text-base sm:text-sm outline-none bg-surface text-text";

/** Pin picker for the posting flow — a Places Autocomplete search box (jump the map to an
 * address) plus a draggable marker (click the map, or drag the pin, to place it precisely).
 * Every pin move calls the BFF's reverse-geocode endpoint and hands the raw lat/lng plus a
 * City/Area *suggestion* up to the caller — never auto-locks those fields itself, since
 * Google's locality boundaries won't line up perfectly with Bhavano's own Area granularity.
 * See docs/plans/google-maps-location-picker.md. */
/** Half the side, in degrees, of the box around the seller's city that search results are preferred from: about 40 km. */
const SEARCH_BIAS_DEGREES = 0.36;
/** A lookup that has not answered by now is treated as failed, so the seller gets "Try again" instead of an endless "Looking up…". */
const LOOKUP_TIMEOUT_MS = 12_000;

interface LatLng {
  lat: number;
  lng: number;
}

function boundsAround({ lat, lng }: LatLng): google.maps.LatLngBoundsLiteral {
  return {
    south: lat - SEARCH_BIAS_DEGREES,
    north: lat + SEARCH_BIAS_DEGREES,
    west: lng - SEARCH_BIAS_DEGREES,
    east: lng + SEARCH_BIAS_DEGREES,
  };
}

async function reverseGeocodeWithTimeout(lat: number, lng: number): Promise<ReverseGeocodeResultDto> {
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

export function LocationMapPicker({
  defaultCenter,
  initialPin,
  onPinChange,
  onLookupFailed,
  lookupPending = false,
  searchNear,
  closeIsEnough = false,
  variant = "v1",
  requiredState,
  onPinMethod,
}: {
  /** Told how each pin move happened (search, tap, drag, gps), for the posting funnel's `pin_set` event. */
  onPinMethod?: (method: PinSetMethod) => void;
  /** `v2` is the redesigned Details form (docs/plans/post-ad-simpler-form.md, 4.8): search and "Use my current location" side by side,
   * search first, since most owners list from home and are not at the property. Behaviour is identical; only the layout and wording differ. */
  variant?: "v1" | "v2";
  /** How the map frame is drawn on the redesigned form: soft red until the pin is set, green once it is (see `requiredFieldState.ts`). */
  requiredState?: RequiredState;
  defaultCenter: LatLng;
  /** A pin already placed (a restored draft). The map opens on it. Without one no marker is drawn until the seller places it: a marker at
   * the city centre looks like a pin that is already set (docs/plans/post-preview-confirmation-ux-plan.md, location). */
  initialPin?: LatLng | null;
  /** Search results near here come first; others are still offered. Only for a city that is really known, never a fallback. */
  searchNear?: LatLng | null;
  /** Tell the seller a rough spot will do, because buyers are shown a shifted point (`PUBLIC_PIN_JITTER_METERS` on the server). Off in the
   * US, where the pin also decides the school district. */
  closeIsEnough?: boolean;
  /** `initialPin` has no address yet (the seller left while it was being looked up, or the lookup failed): look it up on opening. */
  lookupPending?: boolean;
  /** The city and area of the latest pin could not be looked up. The picker itself shows the message and "Try again". */
  onLookupFailed?: () => void;
  onPinChange: (pin: LatLng, suggestion: ReverseGeocodeResultDto | null) => void;
}) {
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const movePinRef = useRef<((lat: number, lng: number, method: PinSetMethod) => void) | null>(null);
  const [resolving, setResolving] = useState(false);
  /** The pin whose lookup failed, for "Try again". */
  const [failedPin, setFailedPin] = useState<LatLng | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [placed, setPlaced] = useState(!!initialPin);
  const placedRef = useRef(!!initialPin);
  /** The latest lookup wins: an answer about an earlier pin, arriving late, is dropped. Leaving the page bumps it too. */
  const lookupRef = useRef(0);
  // The map's listeners are attached once, so they reach the current callbacks through this.
  const callbacksRef = useRef({ onPinMethod, onPinChange, onLookupFailed });
  useEffect(() => {
    callbacksRef.current = { onPinMethod, onPinChange, onLookupFailed };
  });

  /** On a phone the keyboard covers the lower half of the screen, and with it the address suggestions under the box.
   * Bring the box up to the top once the keyboard has opened. */
  function liftSearchOnPhones() {
    if (typeof window === "undefined" || window.innerWidth >= 640) return;
    window.setTimeout(() => searchInputRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 300);
  }

  /** Moves the pin to the device's position.
   *
   * enableHighAccuracy + maximumAge: 0 on purpose. The defaults permit a cached, IP-derived fix
   * that can be kilometres out — which would be worse than the city centre it replaces, because
   * the pin *looks* deliberate once it moves. */
  function locate() {
    if (!navigator.geolocation) {
      setLocateError("Your browser can't share a location.");
      return;
    }
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        movePinRef.current?.(position.coords.latitude, position.coords.longitude, "gps");
      },
      (geoError) => {
        setLocating(false);
        setLocateError(
          geoError.code === geoError.PERMISSION_DENIED
            ? "Location permission denied. Search for the address or tap the map instead."
            : "Couldn't get your location. Search for the address or tap the map instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  }

  /** Finds the city and area of a pin and hands them to the form. */
  async function lookUp(pin: LatLng) {
    const lookup = ++lookupRef.current;
    setFailedPin(null);
    setResolving(true);
    callbacksRef.current.onPinChange(pin, null);
    try {
      const suggestion = await reverseGeocodeWithTimeout(pin.lat, pin.lng);
      if (lookup !== lookupRef.current) return;
      setResolving(false);
      callbacksRef.current.onPinChange(pin, suggestion);
    } catch {
      if (lookup !== lookupRef.current) return;
      setResolving(false);
      setFailedPin(pin);
      callbacksRef.current.onLookupFailed?.();
    }
  }

  useEffect(() => {
    let cancelled = false;
    if (initialPin && lookupPending) void lookUp(initialPin);

    loadGoogleMaps()
      .then(() => {
        if (cancelled || !mapDivRef.current) return;

        const start = initialPin ?? defaultCenter;
        const map = new google.maps.Map(mapDivRef.current, {
          center: start,
          zoom: initialPin ? 17 : 14,
          streetViewControl: false,
          mapTypeControl: false,
          // Without this Google asks for two fingers to move a map on a page that scrolls, which is every phone here.
          gestureHandling: "greedy",
          // A tap on a shop's own icon should place the pin, not open the shop's card.
          clickableIcons: false,
        });
        mapRef.current = map;
        const marker = new google.maps.Marker({
          position: start,
          map: initialPin ? map : null,
          draggable: true,
        });

        const placePin = (pin: LatLng, method: PinSetMethod) => {
          marker.setPosition(pin);
          marker.setMap(map);
          placedRef.current = true;
          setPlaced(true);
          setSearchError(null);
          callbacksRef.current.onPinMethod?.(method);
          void lookUp(pin);
        };

        // Shared by the search and the "use my location" button, which also bring the map to the pin.
        movePinRef.current = (lat: number, lng: number, method: PinSetMethod) => {
          map.panTo({ lat, lng });
          map.setZoom(17);
          placePin({ lat, lng }, method);
        };

        // Permission ALREADY granted: open the map where the seller is, but place nothing, since most are not at the property.
        // Never ask on render: that fires a browser prompt the moment this step appears, which is easy to dismiss permanently
        // and then hard to recover from. Users who have not granted it get the button instead.
        if (!initialPin) {
          void navigator.permissions
            ?.query({ name: "geolocation" as PermissionName })
            .then((status) => {
              if (cancelled || status.state !== "granted") return;
              navigator.geolocation.getCurrentPosition(
                ({ coords }) => {
                  if (!cancelled && !placedRef.current) map.setCenter({ lat: coords.latitude, lng: coords.longitude });
                },
                () => {
                  // Only a better starting view; the city centre stays.
                },
                { timeout: 10_000, maximumAge: 60_000 },
              );
            })
            .catch(() => {
              // Permissions API unsupported (older Safari) — fall back to the button.
            });
        }

        marker.addListener("dragend", () => {
          const pos = marker.getPosition();
          if (pos) placePin({ lat: pos.lat(), lng: pos.lng() }, "drag");
        });

        map.addListener("click", (e: google.maps.MapMouseEvent) => {
          if (e.latLng) placePin({ lat: e.latLng.lat(), lng: e.latLng.lng() }, "tap");
        });

        const searchInput = searchInputRef.current;
        if (searchInput) {
          // Restricted to the market's country (India on bhavano.com, the US under /us), read from the URL
          // path. The BFF's placeAutocomplete (mobile's search box) restricts the same way
          // (locations.service.ts's `components=country:<market>`).
          const country = getMarket(marketFromPath(window.location.pathname)).countryCode.toLowerCase();
          const autocomplete = new google.maps.places.Autocomplete(searchInput, {
            componentRestrictions: { country },
            fields: ["geometry"],
          });
          autocompleteRef.current = autocomplete;
          if (searchNear) autocomplete.setBounds(boundsAround(searchNear));

          /** Enter without choosing from the list gives only the typed text: take the first suggestion for it. */
          const pickFirst = async (input: string) => {
            const lookupBefore = lookupRef.current;
            try {
              const { predictions } = await new google.maps.places.AutocompleteService().getPlacePredictions({
                input,
                componentRestrictions: { country },
                locationBias: autocomplete.getBounds() ?? undefined,
              });
              const first = predictions[0];
              const location = first
                ? await new Promise<google.maps.LatLng | undefined>((resolve) =>
                    new google.maps.places.PlacesService(map).getDetails({ placeId: first.place_id, fields: ["geometry"] }, (place) =>
                      resolve(place?.geometry?.location),
                    ),
                  )
                : undefined;
              // The seller placed the pin some other way, or typed something else, while this was being found.
              if (cancelled || lookupRef.current !== lookupBefore || searchInput.value !== input) return;
              if (!first || !location) throw new Error("No place found");
              searchInput.value = first.description;
              movePinRef.current?.(location.lat(), location.lng(), "search");
            } catch {
              if (!cancelled && searchInput.value === input) {
                setSearchError("Couldn't find that place. Choose one from the list, or tap the map.");
              }
            }
          };

          autocomplete.addListener("place_changed", () => {
            setSearchError(null);
            const location = autocomplete.getPlace()?.geometry?.location;
            if (location) movePinRef.current?.(location.lat(), location.lng(), "search");
            else if (searchInput.value.trim()) void pickFirst(searchInput.value);
          });
        }
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load the map. Check your connection and reload the page.");
      });

    return () => {
      cancelled = true;
      // eslint-disable-next-line react-hooks/exhaustive-deps -- the counter, not a DOM node: bumping it drops a late answer.
      lookupRef.current++;
    };
    // Only ever set up once — defaultCenter changing (e.g. a later city switch) shouldn't
    // re-create the whole map instance and lose whatever pin the user already placed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nearLat = searchNear?.lat;
  const nearLng = searchNear?.lng;
  useEffect(() => {
    if (nearLat === undefined || nearLng === undefined) return;
    autocompleteRef.current?.setBounds(boundsAround({ lat: nearLat, lng: nearLng }));
  }, [nearLat, nearLng]);

  const hint = closeIsEnough
    ? `${placed ? "" : "No pin yet. Search above, or tap the map near the property. "}Close is good enough: buyers see the area, not your exact address.${
        placed ? " To adjust, tap the map or drag the pin." : ""
      }`
    : placed
      ? "Not in the right place? Search again, tap the map, or drag the pin."
      : "No pin yet. Search for the address above, or tap the map.";

  const messages = (
    <>
      {resolving && <p className="text-xs text-muted mt-1.5 m-0">Looking up this location…</p>}
      <div role="alert">
        {failedPin && (
          <p className="text-[13px] text-danger mt-1.5 m-0">
            Couldn&rsquo;t look up that spot.{" "}
            <button
              type="button"
              onClick={() => void lookUp(failedPin)}
              className="min-h-[44px] sm:min-h-0 bg-transparent border-0 px-1 text-[13px] text-green font-bold underline cursor-pointer"
            >
              Try again
            </button>
          </p>
        )}
        {searchError && <p className="text-xs text-danger mt-1.5 m-0">{searchError}</p>}
        {locateError && <p className="text-xs text-danger mt-1.5 m-0">{locateError}</p>}
        {error && <p className="text-xs text-danger mt-1.5 m-0">{error}</p>}
      </div>
    </>
  );

  if (variant === "v2") {
    return (
      <div>
        {/* Search is the main control (most owners are not at the property); "current location" is a shortcut beside it, never the only path. */}
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            ref={searchInputRef}
            placeholder="Search the property's address or landmark…"
            autoComplete="off"
            onFocus={liftSearchOnPhones}
            className={`${fieldClass} sm:flex-1 scroll-mt-20`}
          />
          <button
            type="button"
            onClick={locate}
            disabled={locating}
            className="shrink-0 bg-transparent border-[1.5px] border-green text-green rounded-[9px] px-3.5 py-2.5 text-[13px] font-bold cursor-pointer disabled:opacity-60"
          >
            {locating ? "Locating…" : <><Icon name="pin" /> Use my current location</>}
          </button>
        </div>
        <div
          ref={mapDivRef}
          data-req-self={requiredState}
          className="w-full h-[260px] rounded-[10px] mt-2 bg-surface-alt border-[1.5px] border-transparent"
        />
        <p className="text-xs text-muted mt-1.5 m-0">{hint}</p>
        {messages}
      </div>
    );
  }

  return (
    <div>
      <input
        ref={searchInputRef}
        placeholder="Search for an address or landmark…"
        autoComplete="off"
        onFocus={liftSearchOnPhones}
        className={`${fieldClass} scroll-mt-20`}
      />
      <div ref={mapDivRef} className="w-full h-[260px] rounded-[10px] mt-2 bg-surface-alt" />
      <button
        type="button"
        onClick={locate}
        disabled={locating}
        className="mt-2 bg-transparent border-[1.5px] border-green text-green rounded-lg px-3 py-1.5 text-[12.5px] font-bold cursor-pointer disabled:opacity-60"
      >
        {locating ? "Locating…" : <><Icon name="pin" /> Use my current location</>}
      </button>
      <p className="text-xs text-muted mt-1.5 m-0">{hint}</p>
      {messages}
    </div>
  );
}
