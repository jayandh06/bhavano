"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { pushDataLayerEvent } from "@/lib/gtm";
import { BROWSE_MAP_COOKIE, BROWSE_MAP_COOKIE_MAX_AGE_SECONDS } from "@/lib/browseMap";
import { Icon } from "./Icon";

/**
 * From 1280px: shows or hides the map beside the browse results
 * (docs/plans/desktop-split-map-view.md). The choice is a cookie and the server lays the page out
 * from it, so this sets the cookie and asks for the page again; the URL does not change.
 */
export function MapToggle({ initialOn }: { initialOn: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initialOn);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !on;
    document.cookie = next
      ? `${BROWSE_MAP_COOKIE}=1; path=/; max-age=${BROWSE_MAP_COOKIE_MAX_AGE_SECONDS}; samesite=lax`
      : `${BROWSE_MAP_COOKIE}=; path=/; max-age=0; samesite=lax`;
    setOn(next);
    pushDataLayerEvent("browse_map_toggle", { map: next ? "on" : "off" });
    startTransition(() => router.refresh());
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      disabled={pending}
      className={`hidden xl:inline-flex shrink-0 items-center gap-1.5 h-9 px-3 rounded-lg border text-[13px] font-medium cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-wait ${
        on ? "border-green bg-green text-on-green" : "border-border bg-surface text-text-soft hover:border-green/40"
      }`}
    >
      <Icon name="pin" />
      {on ? "Hide map" : "Show map"}
    </button>
  );
}
