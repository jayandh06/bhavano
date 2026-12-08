"use client";

import { useEffect } from "react";

/** Below this scroll position the header is always shown in full: the utility bar plus the whole
 * header have not scrolled past yet, so there is nothing to win. */
const EXPANDED_ABOVE_PX = 240;
/** How far you have to keep scrolling in one direction before the header changes state, so a
 * trackpad's small back-and-forth does not make it flicker. */
const DOWN_PX = 12;
const UP_PX = 48;

/**
 * Desktop and tablet (`sm`+) headroom for the sticky site header
 * (docs/plans/responsive-layout-space-use.md, phase 4). Renders nothing.
 *
 * Scrolling down past the top sets `data-hdr="compact"` on <html>; scrolling back up, or reaching
 * the top, removes it. globals.css then slides the logo/account row up out of view with a
 * transform and clips the category tab band, leaving the city, search and Post ad row (about
 * 58px instead of 165px). Both are paint-only changes: the header keeps its height in the flow,
 * so nothing on the page moves and there is no layout shift. The row heights are measured into
 * `--hdr-row1-h` / `--hdr-tabs-h` because they depend on the fonts and the signed-in state.
 *
 * No React state: the attribute is written directly, so scrolling never re-renders anything.
 * Phones are left alone — there the header is not sticky and MobileHeaderCollapse takes over.
 */
export function HeaderCompactOnScroll() {
  useEffect(() => {
    const root = document.documentElement;
    const header = document.querySelector<HTMLElement>("[data-site-header]");
    const row1 = header?.querySelector<HTMLElement>("[data-hdr-row1]");
    const tabs = header?.querySelector<HTMLElement>("[data-hdr-tabs]");
    if (!header || !row1 || !tabs) return;

    const measure = () => {
      root.style.setProperty("--hdr-row1-h", `${row1.offsetHeight}px`);
      root.style.setProperty("--hdr-tabs-h", `${tabs.offsetHeight}px`);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(row1);
    ro.observe(tabs);
    measure();

    const wide = window.matchMedia("(min-width: 640px)");
    let compact = false;
    let turnY = window.scrollY; // where the current scroll direction started
    let lastY = turnY;
    let frame = 0;

    const set = (next: boolean) => {
      if (next === compact) return;
      compact = next;
      if (next) root.dataset.hdr = "compact";
      else delete root.dataset.hdr;
    };

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      if (!wide.matches || y < EXPANDED_ABOVE_PX) {
        set(false);
      } else {
        if ((y > lastY) !== (lastY > turnY)) turnY = lastY; // direction changed
        if (y - turnY > DOWN_PX) set(true);
        else if (turnY - y > UP_PX) set(false);
      }
      lastY = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    wide.addEventListener("change", update);
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      wide.removeEventListener("change", update);
      if (frame) cancelAnimationFrame(frame);
      ro.disconnect();
      delete root.dataset.hdr;
    };
  }, []);

  return null;
}
