"use client";

import { useState } from "react";
import { pushDataLayerEvent } from "@/lib/gtm";
import { LIST_VIEW_COOKIE, LIST_VIEW_COOKIE_MAX_AGE_SECONDS, type ListingView } from "@/lib/listView";
import { Icon } from "./Icon";

/**
 * Phones only (`< sm`): switches the results between the photo grid and a compact list
 * (docs/plans/responsive-layout-space-use.md, phase 6). Stores the choice in a cookie so the
 * server renders it next time, and flips `data-view` on the results already on the page so the
 * switch is instant; globals.css does the layout. From sm up the list view does not apply, so the
 * button is hidden there.
 */
export function ListViewToggle({ initialView }: { initialView: ListingView }) {
  const [view, setView] = useState<ListingView>(initialView);
  const next: ListingView = view === "list" ? "grid" : "list";

  function toggle() {
    document.cookie = `${LIST_VIEW_COOKIE}=${next}; path=/; max-age=${LIST_VIEW_COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
    document.querySelectorAll<HTMLElement>("[data-listing-grid]").forEach((el) => {
      el.dataset.view = next;
    });
    setView(next);
    pushDataLayerEvent("listing_view_toggle", { view: next });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={next === "list" ? "Show as list" : "Show as grid"}
      title={next === "list" ? "Show as list" : "Show as grid"}
      className="sm:hidden shrink-0 w-9 h-9 flex items-center justify-center rounded-lg border border-border bg-surface text-text-soft text-[17px] cursor-pointer"
    >
      <Icon name={next === "list" ? "viewList" : "viewGrid"} />
    </button>
  );
}
