/** Phone grid ⇄ list view for the listing results (docs/plans/responsive-layout-space-use.md,
 * phase 6). The choice is a cookie, not localStorage, so the server renders the right layout on
 * the first paint: switching after hydration would move every card (a layout shift). */
export const LIST_VIEW_COOKIE = "bh_list_view";
export const LIST_VIEW_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export type ListingView = "grid" | "list";

export function parseListingView(value: string | undefined): ListingView {
  return value === "list" ? "list" : "grid";
}
