/** Desktop split map on the browse pages (docs/plans/desktop-split-map-view.md). On or off is a
 * cookie, not a query param, so the map never creates a new indexable URL, and the server renders
 * the split layout on the first paint instead of reflowing the results after hydration. */
export const BROWSE_MAP_COOKIE = "bh_browse_map";
export const BROWSE_MAP_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** The map is laid out only from this width; below it the toggle is hidden and the map never loads. */
export const BROWSE_MAP_MIN_WIDTH_PX = 1280;

export function parseBrowseMap(value: string | undefined): boolean {
  return value === "1";
}

/** What the map needs about one listing. Plain data, so a Server Component can pass it to the
 * client island without sending whole card DTOs twice. */
export type BrowseMapPoint = {
  id: string;
  lat: number;
  lng: number;
  /** Placed at the area's centre because the listing has no pin of its own. */
  approximate: boolean;
  title: string;
  price: string;
  href: string;
};
