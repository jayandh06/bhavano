import { useEffect, useRef, useState } from "react";
import type { ReverseGeocodeResultDto } from "@bhavano/types";
import { reverseGeocodeGoogle } from "./bffClient";
import type { LatLng } from "./locationStep";
import { withTimeLimit } from "./timeLimit";

/** No answer by now counts as failed, so the seller gets "Try again" instead of an endless "Looking up…". */
export const LOOKUP_TIMEOUT_MS = 12_000;

/** Finds the city and area of a pin and hands them to the form: first the pin alone (`null`), then the answer. The latest pin wins: an
 * answer about an earlier one, arriving late or after the step was left, is dropped. The website's `usePinLookup`, for the app. */
export function usePinLookup(callbacks: {
  onPinChange: (pin: LatLng, suggestion: ReverseGeocodeResultDto | null) => void;
  onLookupFailed?: () => void;
}) {
  const [resolving, setResolving] = useState(false);
  /** The pin whose lookup failed, for "Try again". */
  const [failedPin, setFailedPin] = useState<LatLng | null>(null);
  const latestRef = useRef(0);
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

  /** `known` is an answer that came with the pin (a chosen search result), so nothing is asked again. */
  async function lookUp(pin: LatLng, known: ReverseGeocodeResultDto | null = null) {
    const lookup = ++latestRef.current;
    setFailedPin(null);
    setResolving(!known);
    callbacksRef.current.onPinChange(pin, known);
    if (known) return;
    try {
      const suggestion = await withTimeLimit(reverseGeocodeGoogle(pin.lat, pin.lng), LOOKUP_TIMEOUT_MS);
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
