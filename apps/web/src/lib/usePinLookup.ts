import { useEffect, useRef, useState } from "react";
import type { ReverseGeocodeResultDto } from "@bhavano/types";
import { reverseGeocodeWithTimeout, type LatLng } from "@/lib/locationMap";

/** Finds the city and area of a pin and hands them to the form: first the pin alone (`null`), then the answer. The latest pin wins: an
 * answer about an earlier one, arriving late or after the step was left, is dropped. */
export function usePinLookup(callbacks: {
  onPinChange: (pin: LatLng, suggestion: ReverseGeocodeResultDto | null) => void;
  /** The latest pin could not be looked up. The step itself shows the message and "Try again". */
  onLookupFailed?: () => void;
}) {
  const [resolving, setResolving] = useState(false);
  /** The pin whose lookup failed, for "Try again". */
  const [failedPin, setFailedPin] = useState<LatLng | null>(null);
  const latestRef = useRef(0);
  // The map's listeners are attached once, so they reach the current callbacks through this.
  const callbacksRef = useRef(callbacks);
  useEffect(() => {
    callbacksRef.current = callbacks;
  });
  useEffect(
    () => () => {
      latestRef.current++;
    },
    [],
  );

  async function lookUp(pin: LatLng) {
    const lookup = ++latestRef.current;
    setFailedPin(null);
    setResolving(true);
    callbacksRef.current.onPinChange(pin, null);
    try {
      const suggestion = await reverseGeocodeWithTimeout(pin.lat, pin.lng);
      if (lookup !== latestRef.current) return;
      setResolving(false);
      callbacksRef.current.onPinChange(pin, suggestion);
    } catch {
      if (lookup !== latestRef.current) return;
      setResolving(false);
      setFailedPin(pin);
      callbacksRef.current.onLookupFailed?.();
    }
  }

  /** Whether no pin has been placed, and the step not left, since this was called. */
  function trackPin(): () => boolean {
    const now = latestRef.current;
    return () => latestRef.current === now;
  }

  return { lookUp, trackPin, resolving, failedPin };
}
