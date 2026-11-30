import { useEffect, useRef, useState } from "react";
import { applySchoolLookup, SCHOOL_DISTRICT_ID_KEY, type SchoolListsDto } from "@bhavano/types/assignedSchools";
import { lookupSchoolsAction } from "@/app/actions/schools";
import { pointKey } from "@/lib/schoolLists";

type Point = { lat: number; lng: number };
type Attributes = Record<string, string | string[]>;

/** Long enough that dragging the pin about does not look up every stop. */
const SETTLE_MS = 600;
/** The Census geocoder now and then takes too long and answers the next time. */
const RETRY_MS = 2000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const lookUp = (point: Point) => lookupSchoolsAction(point.lat, point.lng).catch(() => null);

/**
 * Looks up the school district at the form's map pin: fills the district box, clears the schools when the pin moves to another
 * district (`cleared`), and returns the district's pick lists. A failed lookup is tried once more and then changes nothing
 * (`failed`). See `applySchoolLookup`.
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
  /** The pin already saved on the listing being edited. Opening that form writes nothing unless a district was remembered. */
  savedLocation?: Point | null;
  attributes: Attributes;
  onAttributesChange: (updater: (prev: Attributes) => Attributes) => void;
}): { lists: SchoolListsDto | null; loading: boolean; cleared: boolean; failed: boolean } {
  const key = enabled ? pointKey(location) : null;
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
      if (key === pointKey(saved) && !now[SCHOOL_DISTRICT_ID_KEY]) return;
      const result = applySchoolLookup(now, lists.district);
      if (result.attributes === now) return;
      if (result.cleared) setClearedAt(key);
      change((prev) => applySchoolLookup(prev, lists.district).attributes);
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
