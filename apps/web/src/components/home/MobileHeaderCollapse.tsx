"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * Mobile-only (`< sm`) progressive collapse for the site header.
 *
 * Desktop renders `children` — the full server-rendered header — untouched; this component adds
 * nothing there. On a phone the full header is not pinned: it scrolls away with the page, and once
 * it has scrolled out of view a fixed ~52px bar takes over: `[☰] [🔍] logo ········· Post ad`. The `☰` opens a drawer holding the
 * city picker, category links, the utility links, the account menu, and the theme toggle —
 * every one of them server-rendered in `drawer`, so this leaf only toggles visibility. The `🔍`
 * drops an "extended header" strip below the bar holding the same `SearchBar` passed in as
 * `searchBar` — the full header's search box is otherwise off-screen once collapsed, since it
 * only lives in `children`. That is the whole reason it exists: Header.tsx stays a Server
 * Component and the SEO-relevant markup never moves into a client-only fetch.
 *
 * Collapse is driven by an IntersectionObserver sentinel (placed right after the header), not a
 * scroll handler.
 *
 * Nothing in the page moves when the bar appears or goes: the header stays in the flow and the bar
 * is `fixed`, so it overlays the content. Earlier the header was removed (and a spacer added) as
 * soon as you scrolled a pixel, which shifted the page by ~140px each way and produced a mobile
 * CLS of 0.62 — see docs/plans/mobile-cls-collapsing-header.md.
 */
export function MobileHeaderCollapse({
  children,
  collapsedBar,
  drawer,
  searchBar,
  phoneRow,
}: {
  children: ReactNode;
  /** Phones only: the in-flow one-row header shown at the top of the page (logo, city, search,
   * Post ad), after the menu button this component adds. Replaces the full header's rows there. */
  phoneRow: ReactNode;
  /** Sits to the right of the hamburger (and search icon) in the collapsed bar — logo + spacer +
   * Post ad. */
  collapsedBar: ReactNode;
  /** Contents of the hamburger drawer. */
  drawer: ReactNode;
  /** The same `SearchBar` shown in the full header's second row — reused here (not duplicated
   * logic) for the "extended header" search panel that drops below the collapsed bar. */
  searchBar: ReactNode;
}) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      // Collapsed once the header has scrolled off the top (the sentinel sits just below it),
      // not merely whenever the sentinel is out of view.
      const nextCollapsed = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      setCollapsed(nextCollapsed);
      // The search panel only lives inside the collapsed bar, so scrolling back up dismisses it.
      // The drawer opens from either bar, so it stays.
      if (!nextCollapsed) setSearchOpen(false);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);

    // Pin the page behind the panel. `overflow: hidden` on <body> is ignored by iOS Safari, so
    // pin with position:fixed and restore the scroll offset on close (same approach as
    // MediaLightbox) — otherwise the listing scrolls behind the menu, and closing it drops a
    // mid-page reader back at the top.
    const scrollY = window.scrollY;
    const prev = {
      position: document.body.style.position,
      top: document.body.style.top,
      width: document.body.style.width,
      overflow: document.body.style.overflow,
    };
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.position = prev.position;
      document.body.style.top = prev.top;
      document.body.style.width = prev.width;
      document.body.style.overflow = prev.overflow;
      window.scrollTo(0, scrollY);
    };
  }, [menuOpen]);

  // No scrim and no scroll lock for the search panel — unlike the drawer it's a thin strip, not
  // a modal takeover, so the page stays scrollable/interactable behind it; only Escape closes it.
  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSearchOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [searchOpen]);

  return (
    <>
      {/* `display: contents` so this wrapper adds no box of its own — otherwise it becomes the
        * containing block for the sticky <header> inside `children`, shrinking its sticky range
        * to this wrapper's ~150px height and unpinning it as soon as you scroll (the util bar
        * scrolling away while identity/search/tabs stay put is the behaviour this restores on
        * desktop). On a phone the header is not sticky at all (see Header.tsx). */}
      {/* Phones: the whole header in one in-flow row. `relative` positions MobileInlineSearch's
        * expanded field over the row. 56px tall, the same at first paint and after hydration. */}
      <div className="sm:hidden bg-[image:var(--trellis-head),linear-gradient(180deg,var(--surface),var(--bg))]">
        <div className="relative px-4 h-14 flex items-center gap-1.5">
          <MenuButton open={menuOpen} onClick={() => setMenuOpen((o) => !o)} />
          {phoneRow}
        </div>
      </div>

      <div className="contents">{children}</div>

      {/* Marks the bottom of the header: when it scrolls above the viewport the bar takes over. */}
      <div ref={sentinelRef} aria-hidden className="h-px w-full" />

      <div
        className={`sm:hidden fixed top-0 inset-x-0 z-40 bg-[linear-gradient(180deg,var(--surface),var(--bg))] border-b border-border shadow-[0_2px_8px_rgba(11,61,46,0.09)] ${
          collapsed ? "" : "hidden"
        }`}
      >
        <div className="max-w-[1280px] mx-auto px-4 flex items-center gap-2.5 h-[52px]">
          <MenuButton
            open={menuOpen}
            onClick={() => {
              setMenuOpen((o) => !o);
              setSearchOpen(false);
            }}
          />
          <button
            type="button"
            aria-label={searchOpen ? "Close search" : "Search"}
            aria-expanded={searchOpen}
            onClick={() => {
              setSearchOpen((o) => !o);
              setMenuOpen(false);
            }}
            className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg border border-border bg-surface-alt text-text text-[17px] cursor-pointer"
          >
            <Icon name={searchOpen ? "close" : "search"} />
          </button>
          <div className="flex-1 min-w-0 flex items-center gap-2">{collapsedBar}</div>
        </div>

        {searchOpen && (
          <div className="border-t border-border px-4 py-2.5">{searchBar}</div>
        )}

      </div>

      {/* Opens from either the in-flow phone row or the collapsed bar, so it is outside both and
        * full height from the top, with its own close button. */}
      {menuOpen && (
        <div className="sm:hidden">
          <div
            aria-hidden
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 z-50 bg-black/35 animate-[scrimIn_0.2s_ease-out]"
          />
          {/* Delegated close: activating any link inside navigates, so the panel goes with it; the
            * city picker / account rows are buttons, not <a>, so those leave it open. */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a")) setMenuOpen(false);
            }}
            className="fixed left-0 top-0 z-50 w-[19rem] max-w-[84vw] h-dvh overflow-y-auto overscroll-contain bg-surface border-r border-border shadow-[6px_8px_28px_rgba(0,0,0,0.18)] px-3 pb-4 flex flex-col gap-0.5 animate-[drawerInLeft_0.2s_ease-out] motion-reduce:animate-none"
          >
            <div className="flex items-center justify-between h-14 px-1 shrink-0">
              <span className="font-lora font-bold text-xl text-green">Bhavano</span>
              <MenuButton open onClick={() => setMenuOpen(false)} />
            </div>
            {drawer}
          </div>
        </div>
      )}
    </>
  );
}

function MenuButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={open ? "Close menu" : "Open menu"}
      aria-expanded={open}
      onClick={onClick}
      className="shrink-0 w-10 h-10 flex items-center justify-center rounded-lg border border-border bg-surface-alt text-text text-[19px] cursor-pointer"
    >
      <Icon name={open ? "close" : "menu"} />
    </button>
  );
}
