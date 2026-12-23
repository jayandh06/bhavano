"use client";

import { useEffect, useRef, useState } from "react";
import type { ReverseGeocodeResultDto } from "@bhavano/types";
import type { PinSetMethod } from "@bhavano/types/postFieldEvents";
import { loadGoogleMaps } from "@/lib/googleMaps";
import { attachPlaceSearch, boundsAround, currentPosition, liftSearchOnPhones, positionIfAllowed, type LatLng } from "@/lib/locationMap";
import { usePinLookup } from "@/lib/usePinLookup";
import type { RequiredState } from "@/lib/requiredFieldState";
import { Icon } from "./Icon";

/** Closer than this, the middle of the map is a street and not a whole town. */
const MIN_SET_ZOOM = 14;

const outlineButton =
  "min-h-[44px] bg-transparent border-[1.5px] border-green text-green rounded-[9px] px-3.5 py-2 text-[13px] font-bold cursor-pointer disabled:opacity-60";
const solidButton = "min-h-[44px] bg-green text-on-green border-0 rounded-[9px] px-4 py-2 text-[14px] font-bold cursor-pointer disabled:opacity-60";

/** The location step where the map moves and the pin does not (docs/plans/faster-location-pin-step.md, phase 2). Search or the current
 * location places the pin and shows it on a small map with "Is this the right spot?"; most sellers go on from there. "Adjust on the map" opens
 * a large map (the whole screen on a phone) that slides under a pin fixed in its middle, so nothing has to be dragged under a finger.
 *
 * The address is looked up when a spot is chosen, not each time the map stops: every lookup can save a new area on the server. */
export function LocationSpotPicker({
  chosenCity,
  defaultCenter,
  initialPin,
  lookupPending,
  closeIsEnough,
  requiredState,
  onPinChange,
  onPinMethod,
  onLookupFailed,
}: {
  /** The city the seller is browsing, if really known: search prefers it, and a spot in another city is questioned. */
  chosenCity?: { id: string; name: string; lat: number; lng: number };
  /** The market's middle, shown zoomed out when neither a pin nor a city is known. */
  defaultCenter: LatLng;
  initialPin: LatLng | null;
  /** `initialPin` has no city and area yet: look it up on opening. */
  lookupPending: boolean;
  /** See LocationMapPicker. */
  closeIsEnough: boolean;
  requiredState?: RequiredState;
  onPinChange: (pin: LatLng, suggestion: ReverseGeocodeResultDto | null) => void;
  onPinMethod: (method: PinSetMethod) => void;
  onLookupFailed: () => void;
}) {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const [mapsReady, setMapsReady] = useState(false);
  const [mapsError, setMapsError] = useState(false);
  const [pin, setPin] = useState<LatLng | null>(initialPin);
  const [address, setAddress] = useState<string | null>(null);
  /** The pin's city when it is not the one being browsed, until the seller says that is right. */
  const [otherCity, setOtherCity] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [askAtProperty, setAskAtProperty] = useState(false);
  const [openingLink, setOpeningLink] = useState(false);
  const [locating, setLocating] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  /** Kept from the large map to the small one, and for the next time it is opened. */
  const [satellite, setSatellite] = useState(false);

  const { lookUp, trackPin, resolving, failedPin } = usePinLookup({
    onLookupFailed,
    onPinChange: (next, suggestion) => {
      setAddress(suggestion?.formattedAddress || null);
      setOtherCity(
        suggestion && chosenCity && suggestion.cityId !== chosenCity.id ? (suggestion.cityName ?? suggestion.resolvedLocality) || null : null,
      );
      onPinChange(next, suggestion);
    },
  });

  function choose(next: LatLng, method: PinSetMethod) {
    setPin(next);
    setMessage(null);
    // What was typed no longer describes the pin.
    if (method !== "search" && searchInputRef.current) searchInputRef.current.value = "";
    setAskAtProperty(false);
    onPinMethod(method);
    void lookUp(next);
  }
  const chooseRef = useRef(choose);
  useEffect(() => {
    chooseRef.current = choose;
  });

  useEffect(() => {
    let cancelled = false;
    if (initialPin && lookupPending) void lookUp(initialPin);
    loadGoogleMaps()
      .then(() => {
        const input = searchInputRef.current;
        if (cancelled || !input) return;
        autocompleteRef.current = attachPlaceSearch(input, {
          near: initialPin ?? chosenCity,
          track: trackPin,
          onStart: () => setMessage(null),
          onPlace: (place, method) => chooseRef.current(place, method),
          onNotFound: setMessage,
          onOpeningLink: setOpeningLink,
        });
        setMapsReady(true);
      })
      .catch(() => {
        if (!cancelled) setMapsError(true);
      });
    return () => {
      cancelled = true;
    };
    // Set up once: a later city change must not rebuild the search box.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (pin) autocompleteRef.current?.setBounds(boundsAround(pin));
  }, [pin]);

  function searchAgain() {
    setAskAtProperty(false);
    searchInputRef.current?.focus();
    searchInputRef.current?.select();
  }

  async function goToCurrentLocation() {
    setAskAtProperty(false);
    setMessage(null);
    setLocating(true);
    const stillWanted = trackPin();
    try {
      const position = await currentPosition();
      if (stillWanted()) choose(position, "gps");
    } catch (error) {
      if (stillWanted()) setMessage((error as Error).message);
    } finally {
      setLocating(false);
    }
  }

  return (
    <div data-req-self={requiredState} className="rounded-xl border-[1.5px] border-transparent p-3 flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          ref={searchInputRef}
          placeholder="Search the property's address or landmark…"
          aria-label="Search the property's address or landmark"
          autoComplete="off"
          onFocus={() => liftSearchOnPhones(searchInputRef.current)}
          className="w-full sm:flex-1 scroll-mt-20 border border-border rounded-[9px] px-3.5 py-3 text-base sm:text-sm outline-none bg-surface text-text"
        />
        <button type="button" onClick={() => setAskAtProperty(true)} disabled={locating} className={`shrink-0 ${outlineButton}`}>
          {locating ? (
            "Locating…"
          ) : (
            <>
              <Icon name="pin" /> Use my current location
            </>
          )}
        </button>
      </div>

      <p role="status" className="m-0 text-[13px] text-text-soft empty:hidden">
        {openingLink ? "Opening the link…" : pin ? null : "Have a Google Maps link? Paste it in the search box."}
      </p>

      {askAtProperty && (
        <div role="group" aria-label="Are you at the property now?" className="rounded-[10px] bg-surface-alt p-3">
          <p className="m-0 mb-2 text-[14px] font-bold text-text">Are you at the property now?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void goToCurrentLocation()} className={solidButton}>
              Yes, use my location
            </button>
            <button type="button" onClick={searchAgain} className={outlineButton}>
              No, I&rsquo;ll search
            </button>
          </div>
        </div>
      )}

      <div role="alert" className="empty:hidden">
        {failedPin && (
          <p className="m-0 text-[13px] text-danger">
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
        {message && <p className="m-0 text-[13px] text-danger">{message}</p>}
        {mapsError && <p className="m-0 text-[13px] text-danger">Couldn&rsquo;t load the map. Check your connection and reload the page.</p>}
      </div>

      {pin ? (
        <div data-location-spot className="rounded-[10px] border border-border bg-surface overflow-hidden">
          {mapsReady && <SpotMap pin={pin} satellite={satellite} onAdjust={() => setAdjusting(true)} />}
          <div className="p-3 flex flex-col gap-2">
            <div role="status">
              <p className="m-0 text-[14px] font-bold text-text">{resolving ? "Looking up this spot…" : "Is this the right spot?"}</p>
              {address && !resolving && <p className="m-0 mt-0.5 text-[13px] text-text-soft">{address}</p>}
            </div>
            {otherCity && chosenCity && !resolving && (
              <div role="group" aria-label="Check the city" className="rounded-[10px] bg-surface-alt p-3">
                <p className="m-0 mb-2 text-[13px] text-text">
                  This is in <strong>{otherCity}</strong>, not {chosenCity.name}. Is the property there?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setOtherCity(null)} className={outlineButton}>
                    Yes, it&rsquo;s there
                  </button>
                  <button type="button" onClick={searchAgain} className={outlineButton}>
                    No, search again
                  </button>
                </div>
              </div>
            )}
            <button type="button" onClick={() => setAdjusting(true)} disabled={!mapsReady} className={`self-start ${outlineButton}`}>
              Adjust on the map
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdjusting(true)} disabled={!mapsReady} className={outlineButton}>
          Choose the spot on the map
        </button>
      )}

      {closeIsEnough && <p className="m-0 text-xs text-muted">Close is good enough: buyers see the area, not your exact address.</p>}

      {adjusting && (
        <MoveMapDialog
          start={pin ?? chosenCity ?? defaultCenter}
          startZoom={pin ? 17 : chosenCity ? 14 : 5}
          startAtSeller={!pin}
          satellite={satellite}
          onSatellite={setSatellite}
          onClose={() => setAdjusting(false)}
          onSet={(spot) => {
            setAdjusting(false);
            choose(spot, "map");
          }}
        />
      )}
    </div>
  );
}

/** Satellite with road and place names, for plots, where the street map is often blank. */
const mapType = (satellite: boolean) => (satellite ? "hybrid" : "roadmap");

/** The chosen spot, to look at only. Tapping it opens the large map. */
function SpotMap({ pin, satellite, onAdjust }: { pin: LatLng; satellite: boolean; onAdjust: () => void }) {
  const divRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<{ map: google.maps.Map; marker: google.maps.Marker } | null>(null);
  useEffect(() => {
    if (!divRef.current) return;
    if (!mapRef.current) {
      const map = new google.maps.Map(divRef.current, {
        center: pin,
        zoom: 16,
        mapTypeId: mapType(satellite),
        disableDefaultUI: true,
        gestureHandling: "none",
        keyboardShortcuts: false,
        clickableIcons: false,
      });
      mapRef.current = { map, marker: new google.maps.Marker({ map, position: pin }) };
      return;
    }
    mapRef.current.map.setCenter(pin);
    mapRef.current.marker.setPosition(pin);
    mapRef.current.map.setMapTypeId(mapType(satellite));
  }, [pin, satellite]);
  return (
    <div className="relative">
      <div ref={divRef} aria-hidden="true" className="w-full h-[170px] bg-surface-alt" />
      {/* Not a second stop for the keyboard: "Adjust on the map" is right below. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onAdjust}
        className="absolute inset-0 w-full bg-transparent border-0 cursor-pointer"
      />
    </div>
  );
}

/** The large map: the whole screen on a phone, a window on a desktop. The pin is drawn over its middle and never moves. */
function MoveMapDialog({
  start,
  startZoom,
  startAtSeller,
  satellite,
  onSatellite,
  onSet,
  onClose,
}: {
  start: LatLng;
  startZoom: number;
  /** Open where the seller is, if they already share their location. */
  startAtSeller: boolean;
  satellite: boolean;
  onSatellite: (satellite: boolean) => void;
  onSet: (spot: LatLng) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const divRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [closeEnough, setCloseEnough] = useState(startZoom >= MIN_SET_ZOOM);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !divRef.current) return;
    // The browser's own modal dialog: it keeps focus inside, gives it back on closing, and a phone's Back button closes it.
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const map = new google.maps.Map(divRef.current, {
      center: start,
      zoom: startZoom,
      mapTypeId: mapType(satellite),
      disableDefaultUI: true,
      zoomControl: true,
      gestureHandling: "greedy",
      clickableIcons: false,
    });
    mapRef.current = map;
    let moved = false;
    const listeners = [
      map.addListener("dragstart", () => {
        moved = true;
      }),
      map.addListener("zoom_changed", () => setCloseEnough((map.getZoom() ?? 0) >= MIN_SET_ZOOM)),
      // Sellers used to the old map tap the spot: bring it under the pin.
      map.addListener("click", (e: google.maps.MapMouseEvent) => {
        moved = true;
        if (e.latLng) map.panTo(e.latLng);
      }),
    ];
    let closed = false;
    if (startAtSeller) {
      void positionIfAllowed().then((position) => {
        if (!position || closed || moved) return;
        map.setCenter(position);
        map.setZoom(16);
      });
    }
    return () => {
      closed = true;
      listeners.forEach((listener) => listener.remove());
      document.body.style.overflow = overflow;
      dialog.close();
    };
    // Set up once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mapRef.current?.setMapTypeId(mapType(satellite));
  }, [satellite]);

  function setHere() {
    const map = mapRef.current;
    const center = map?.getCenter();
    if (!map || !center) return;
    if (!closeEnough) {
      map.setZoom(Math.min((map.getZoom() ?? startZoom) + 3, MIN_SET_ZOOM));
      return;
    }
    onSet({ lat: center.lat(), lng: center.lng() });
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label="Choose the spot on the map"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 sm:m-auto w-full h-dvh max-w-none max-h-none sm:w-[min(900px,92vw)] sm:h-[min(680px,88vh)] sm:rounded-2xl border-0 p-0 bg-surface text-text overflow-hidden backdrop:bg-[var(--modal-scrim)]"
    >
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-2 pl-4 pr-2 py-1.5">
          <p className="m-0 flex-1 text-[14px] font-bold">Move the map until the pin is on the property</p>
          <button type="button" onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] bg-transparent border-0 text-muted cursor-pointer">
            <Icon name="close" />
          </button>
        </div>
        <div className="relative flex-1 min-h-0">
          <div ref={divRef} className="absolute inset-0 bg-surface-alt" />
          <button
            type="button"
           
            onClick={() => onSatellite(!satellite)}
            className="absolute left-3 top-3 min-h-[44px] rounded-[9px] border border-border bg-surface px-3.5 text-[13px] font-bold text-text shadow-md cursor-pointer"
          >
            {satellite ? "Street map" : "Satellite"}
          </button>
          {/* The tip of the pin, not its middle, is on the centre of the map. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 32 44"
            className="pointer-events-none absolute left-1/2 top-1/2 w-9 -translate-x-1/2 -translate-y-full drop-shadow-md"
          >
            <path d="M16 44C16 44 31 26 31 15.5A15 15 0 0 0 1 15.5C1 26 16 44 16 44Z" fill="#d93025" stroke="#fff" strokeWidth="1.5" />
            <circle cx="16" cy="15.5" r="5.5" fill="#fff" />
          </svg>
        </div>
        <div className="p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <button type="button" onClick={setHere} className={`w-full min-h-[48px] ${solidButton}`}>
            {closeEnough ? "Set location here" : "Zoom in to the street"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
