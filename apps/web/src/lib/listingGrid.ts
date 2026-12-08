/** The one column layout every listing-card grid uses (browse, home, favourites, agent page,
 * nearby listings). Explicit column counts rather than `auto-fill minmax(340px)`, so the count at
 * each width is predictable and ListingCard's image `sizes` can match it exactly: 1 column on a
 * phone, 2 from sm, 3 from lg, 4 from xl (~290px cards in the 1280px container). See
 * docs/plans/responsive-layout-space-use.md. */
export const LISTING_GRID_CLASS = "grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

/** Beside the browse pages' filter rail (xl and up, phase 5): the rail takes 260px, so 3 columns
 * from lg through xl (~293px cards) and 4 from 2xl, where the container widens to 1440px. */
export const LISTING_GRID_RAIL_CLASS = "grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4";

/** Beside the browse map (xl and up, docs/plans/desktop-split-map-view.md): the results get about
 * 55 % of the width, so 2 columns of ~315px cards (~370px at 2xl). Below xl the map is hidden and
 * this is the ordinary grid. */
export const LISTING_GRID_MAP_CLASS = "grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2";

/** Card photo `sizes` to match LISTING_GRID_MAP_CLASS. */
export const MAP_VIEW_IMAGE_SIZES = "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 380px";
