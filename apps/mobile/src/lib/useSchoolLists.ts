import { useEffect, useRef, useState } from "react";
import { applyPinLookup, schoolPointKey, type SchoolListsDto } from "@bhavano/types/assignedSchools";
import { fetchSchoolsByLocation } from "./bffClient";
import { withTimeLimit } from "./timeLimit";

type Point = { lat: number; lng: number };
type Attributes = Record<string, string | string[]>;

/** Long enough that dragging the pin about does not look up every stop. */
const SETTLE_MS = 600;
/** The Census geocoder now and then takes too long and answers the next time. */
const RETRY_MS = 2000;
/** Longer than the server's own wait for the Census. */
const TIME_LIMIT_MS = 12000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const lookUp = (point: Point) => withTimeLimit(fetchSchoolsByLocation(point.lat, point.lng), TIME_LIMIT_MS).catch(() => null);

export interface SchoolLookup {
  lists: SchoolListsDto | null;
  loading: boolean;
  /** The pin moved to another district and the school answers were cleared. */
  cleared: boolean;
  /** The pin's district could not be looked up. */
  failed: boolean;
}

/**
 * Looks up the school district at the form's map pin, like the website's hook of the same name: fills the district box, clears the
 * schools when the pin moves to another district, and returns the district's pick lists. A failed lookup is tried once more and then
 * changes nothing. See `applyPinLookup`. Call it where the form stays mounted while the pin can move.
 */
export function useSchoolLists({
  enabled,
  location,
  savedLocation,
  attributes,
  onAttributesChange,
}: {
  /** Whether this form asks the school questions at all. */
  enabled: boolean;
  location: Point | null | undefined;
  /** The pin already saved on the listing being edited. */
  savedLocation?: Point | null;
  attributes: Attributes;
  onAttributesChange: (updater: (prev: Attributes) => Attributes) => void;
}): SchoolLookup {
  const key = enabled ? schoolPointKey(location) : null;
  const [answer, setAnswer] = useState<{ key: string; lists: SchoolListsDto | null } | null>(null);
  const [clearedAt, setClearedAt] = useState<string | null>(null);
  // Read when an answer arrives, without making every keystroke run the effects again.
  const latest = useRef({ location, savedLocation, attributes, onAttributesChange });
  useEffect(() => {
    latest.current = { location, savedLocation, attributes, onAttributesChange };
  });

  useEffect(() => {
    const point = latest.current.location;
    if (!key || !point) return;
    let stale = false;
    const timer = setTimeout(async () => {
      let lists = await lookUp(point);
      if (!lists && !stale) {
        await wait(RETRY_MS);
        if (!stale) lists = await lookUp(point);
      }
      if (stale) return;
      setAnswer({ key, lists });
      if (!lists) return;
      const { savedLocation: saved, attributes: now, onAttributesChange: change } = latest.current;
      const atSavedPin = key === schoolPointKey(saved);
      const result = applyPinLookup(now, lists.district, atSavedPin);
      if (result.attributes === now) return;
      if (result.cleared) setClearedAt(key);
      const { district } = lists;
      change((prev) => applyPinLookup(prev, district, atSavedPin).attributes);
    }, SETTLE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [key]);

  const current = answer && answer.key === key ? answer : null;
  return {
    lists: current?.lists ?? null,
    loading: !!key && !current,
    cleared: !!key && clearedAt === key,
    failed: !!current && !current.lists,
  };
}
