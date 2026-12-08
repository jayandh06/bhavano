import type { ListingCardDto, RequirementCaptureCriteria } from "@bhavano/types";
import { LIST_VIEW_IMAGE_SIZES, ListingCard } from "./ListingCard";
import type { ListingView } from "@/lib/listView";
import { RequirementPrompt } from "./RequirementPrompt";
import { LISTING_GRID_CLASS, LISTING_GRID_MAP_CLASS, LISTING_GRID_RAIL_CLASS, MAP_VIEW_IMAGE_SIZES } from "@/lib/listingGrid";

export function ListingGrid({
  items,
  requirement,
  besideRail = false,
  besideMap = false,
  view = "grid",
}: {
  items: ListingCardDto[];
  /** Sits beside the filter rail (browse pages, xl and up), so one column fewer at xl. */
  besideRail?: boolean;
  /** Sits beside the browse map (xl and up): 2 columns there. */
  besideMap?: boolean;
  /** The visitor's phone grid/list choice (ListViewToggle's cookie, read by the page). Only changes
   * anything below sm; globals.css does the layout from `data-view`. */
  view?: ListingView;
  /** The current search, for the zero-results prompt. Omit it and the empty state stays the
   * plain message — used where there is no single coherent search to capture. */
  requirement?: {
    criteria: RequirementCaptureCriteria;
    label: string;
    cityName?: string;
  };
}) {
  // Now that the footer sticks to the bottom of the viewport regardless of content height, a
  // zero-result page would otherwise be a large blank void between the filters and the footer —
  // this fills that space with an actual message instead of empty space.
  //
  // And when we know what was searched for, the void becomes the highest-intent moment on the
  // site rather than the point where someone leaves: they have just told us exactly what they
  // want, so ask for it instead of only apologising. See
  // docs/plans/property-requirements-demand-side.md.
  if (items.length === 0) {
    if (requirement) {
      return (
        <RequirementPrompt
          criteria={requirement.criteria}
          label={requirement.label}
          cityName={requirement.cityName}
        />
      );
    }
    return (
      <div className="my-10 mx-auto max-w-[460px] text-center border border-border rounded-2xl bg-surface shadow-card p-7">
        <div className="font-lora text-title font-bold text-text mb-1.5">No listings match your filters</div>
        <p className="text-text-soft text-meta m-0">Try adjusting or clearing them.</p>
      </div>
    );
  }

  return (
    <div data-listing-grid data-view={view} className={besideMap ? LISTING_GRID_MAP_CLASS : besideRail ? LISTING_GRID_RAIL_CLASS : LISTING_GRID_CLASS}>
      {items.map((item, index) => (
        // The first card is the top of the page on desktop; load it eagerly rather than waiting for the lazy-load observer.
        <ListingCard
          key={item.id}
          item={item}
          imageLoading={index === 0 ? "eager" : undefined}
          imageSizes={view === "list" ? LIST_VIEW_IMAGE_SIZES : besideMap ? MAP_VIEW_IMAGE_SIZES : undefined}
        />
      ))}
    </div>
  );
}
