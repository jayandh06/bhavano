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
export function LocationMapPicker({
  defaultCenter,
  initialPin,
  onPinChange,
  variant = "v1",
  requiredState,
  onPinMethod,
  hidePinUntilPlaced = false,
}: {
  /** Told how each pin move happened (search, tap, drag, gps), for the posting funnel's `pin_set` event. */
  onPinMethod?: (method: PinSetMethod) => void;
  /** With no `initialPin`, draw no marker until the seller places one. A marker at the city centre looks like a pin that
   * is already set, when nothing is (docs/plans/post-preview-confirmation-ux-plan.md, location). */
  hidePinUntilPlaced?: boolean;
  /** `v2` is the redesigned Details form (docs/plans/post-ad-simpler-form.md, 4.8): search and "Use my current location" side by side,
   * search first, since most owners list from home and are not at the property. Behaviour is identical; only the layout and wording differ. */
  variant?: "v1" | "v2";
  /** How the map frame is drawn on the redesigned form: soft red until the pin is set, green once it is (see `requiredFieldState.ts`). */
  requiredState?: RequiredState;
  defaultCenter: { lat: number; lng: number };
  /** A pin already placed (a restored draft). The map opens on it and does not auto-locate. */
  initialPin?: { lat: number; lng: number } | null;
  onPinChange: (pin: { lat: number; lng: number }, suggestion: ReverseGeocodeResultDto | null) => void;
}) {
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const movePinRef = useRef<((lat: number, lng: number, method: PinSetMethod) => void) | null>(null);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [placed, setPlaced] = useState(!!initialPin);
  const onPinMethodRef = useRef(onPinMethod);
  useEffect(() => {
    onPinMethodRef.current = onPinMethod;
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
            ? "Location permission denied — drag the pin instead."
            : "Couldn't get your location — drag the pin instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  }

  useEffect(() => {
    let cancelled = false;

    async function handlePinMove(lat: number, lng: number, method: PinSetMethod) {
      setPlaced(true);
      onPinMethodRef.current?.(method);
      onPinChange({ lat, lng }, null);
      setResolving(true);
      try {
        const suggestion = await reverseGeocodeAction(lat, lng);
        if (!cancelled) onPinChange({ lat, lng }, suggestion);
      } finally {
        if (!cancelled) setResolving(false);
      }
    }

    loadGoogleMaps()
      .then(() => {
        if (cancelled || !mapDivRef.current) return;

        const start = initialPin ?? defaultCenter;
        const map = new google.maps.Map(mapDivRef.current, {
          center: start,
          zoom: initialPin ? 17 : 14,
          streetViewControl: false,
          mapTypeControl: false,
        });
        const marker = new google.maps.Marker({
          position: start,
          map: initialPin || !hidePinUntilPlaced ? map : null,
          draggable: true,
        });
        markerRef.current = marker;

        // Shared by the map's own handlers and by the "use my location" button below, so both
        // recentre, move the pin and reverse-geocode identically.
        movePinRef.current = (lat: number, lng: number, method: PinSetMethod) => {
          const position = new google.maps.LatLng(lat, lng);
          marker.setPosition(position);
          marker.setMap(map);
          map.panTo(position);
          map.setZoom(17);
          handlePinMove(lat, lng, method);
        };

        // Auto-locate only when permission was ALREADY granted — asking on render fires a
        // browser prompt the moment this step appears, which is easy to dismiss permanently and
        // then hard to recover from. Users who have not granted it get the button instead.
        if (!initialPin) {
          void navigator.permissions
            ?.query({ name: "geolocation" as PermissionName })
            .then((status) => {
              if (!cancelled && status.state === "granted") locate();
            })
            .catch(() => {
              // Permissions API unsupported (older Safari) — fall back to the button.
            });
        }

        marker.addListener("dragend", () => {
          const pos = marker.getPosition();
          if (pos) handlePinMove(pos.lat(), pos.lng(), "drag");
        });

        map.addListener("click", (e: google.maps.MapMouseEvent) => {
          if (!e.latLng) return;
          marker.setPosition(e.latLng);
          marker.setMap(map);
          handlePinMove(e.latLng.lat(), e.latLng.lng(), "tap");
        });

        if (searchInputRef.current) {
          // Restricted to the market's country (India on bhavano.com, the US under /us), read from the URL
          // path. The BFF's placeAutocomplete (mobile's search box) restricts the same way
          // (locations.service.ts's `components=country:<market>`).
          const autocomplete = new google.maps.places.Autocomplete(searchInputRef.current, {
            componentRestrictions: { country: getMarket(marketFromPath(window.location.pathname)).countryCode.toLowerCase() },
          });
          autocomplete.addListener("place_changed", () => {
            const place = autocomplete.getPlace();
            const location = place.geometry?.location;
            if (!location) return;
            map.panTo(location);
            map.setZoom(16);
            marker.setPosition(location);
            marker.setMap(map);
            handlePinMove(location.lat(), location.lng(), "search");
          });
        }
      })
      .catch(() => setError("Couldn't load the map — you can still pick a city/area below."));

    return () => {
      cancelled = true;
    };
    // Only ever set up once — defaultCenter changing (e.g. a later city switch) shouldn't
    // re-create the whole map instance and lose whatever pin the user already placed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        <p className="text-xs text-muted mt-1.5 m-0">
          {hidePinUntilPlaced && !placed
            ? "No pin yet. Search for the address above, or tap the map where the property is."
            : "Not at the property? Search for its address, or tap the map to place the pin. You can drag it to fine-tune."}
        </p>
        {resolving && <p className="text-xs text-muted mt-1.5 m-0">Looking up this location…</p>}
        {locateError && <p className="text-xs text-[#b3413a] mt-1.5 m-0">{locateError}</p>}
        {error && <p className="text-xs text-[#b3413a] mt-1.5 m-0">{error}</p>}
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
      <p className="text-xs text-muted mt-1.5 m-0">
        This drops the pin where you are now — drag it if the property is somewhere else.
      </p>
      {resolving && <p className="text-xs text-muted mt-1.5 m-0">Looking up this location…</p>}
      {locateError && <p className="text-xs text-[#b3413a] mt-1.5 m-0">{locateError}</p>}
      {error && <p className="text-xs text-[#b3413a] mt-1.5 m-0">{error}</p>}
    </div>
  );
}
