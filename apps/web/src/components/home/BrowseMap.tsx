"use client";

import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps } from "@/lib/googleMaps";
import { withBasePath } from "@/lib/basePath";
import { BROWSE_MAP_MIN_WIDTH_PX, type BrowseMapPoint } from "@/lib/browseMap";

/** Past this, fitting two pins a street apart zooms in to individual buildings, which reads as a
 * precision the public points (jittered up to 150 m) do not have. */
const MAX_FIT_ZOOM = 15;

type Status = "waiting" | "loading" | "ready" | "error";

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function cssVar(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/**
 * The Google map beside the browse results (docs/plans/desktop-split-map-view.md). Loaded through
 * `next/dynamic` only when the map is on, and the Maps script itself only once the window is at
 * least 1280px wide, so a phone with the cookie set never pays for it. Pins are the public points
 * from the BFF: jittered for listings with a pin, hollow at the area centre for those without.
 * Hovering a card highlights its pin (cards carry `data-listing-id`); clicking a pin opens a small
 * card with a link to the listing.
 */
export default function BrowseMap({ points }: { points: BrowseMapPoint[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Map<string, google.maps.Marker>>(new Map());
  const infoRef = useRef<google.maps.InfoWindow | null>(null);
  const [status, setStatus] = useState<Status>("waiting");

  // Load the script once the layout that shows the map applies.
  useEffect(() => {
    const query = window.matchMedia(`(min-width: ${BROWSE_MAP_MIN_WIDTH_PX}px)`);
    let cancelled = false;
    const start = () => {
      if (!query.matches || mapRef.current || cancelled) return;
      setStatus("loading");
      loadGoogleMaps()
        .then(() => {
          if (cancelled || !containerRef.current) return;
          mapRef.current = new google.maps.Map(containerRef.current, {
            center: { lat: 20.6, lng: 78.9 },
            zoom: 5,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
            clickableIcons: false,
            gestureHandling: "greedy",
          });
          infoRef.current = new google.maps.InfoWindow();
          setStatus("ready");
        })
        .catch(() => {
          if (!cancelled) setStatus("error");
        });
    };
    start();
    query.addEventListener("change", start);
    return () => {
      cancelled = true;
      query.removeEventListener("change", start);
    };
  }, []);

  // Pins for the current page's listings; rebuilt when a client navigation brings a new page.
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    const green = cssVar("--green", "#0b3d2e");
    const markers = markersRef.current;
    const bounds = new google.maps.LatLngBounds();
    for (const point of points) {
      const marker = new google.maps.Marker({
        map,
        position: { lat: point.lat, lng: point.lng },
        title: point.approximate ? `${point.title} (approximate location)` : point.title,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: green,
          fillOpacity: point.approximate ? 0.15 : 1,
          strokeColor: point.approximate ? green : "#ffffff",
          strokeWeight: 2,
        },
      });
      marker.addListener("click", () => {
        const info = infoRef.current;
        if (!info) return;
        info.setContent(
          `<div style="font:13px/1.4 system-ui,sans-serif;max-width:220px">` +
            `<div style="font-weight:600;margin-bottom:2px">${escapeHtml(point.price)}</div>` +
            `<div style="margin-bottom:6px">${escapeHtml(point.title)}</div>` +
            (point.approximate ? `<div style="color:#666;margin-bottom:6px">Approximate: shown at the area centre</div>` : "") +
            `<a href="${escapeHtml(withBasePath(point.href))}" target="_blank" rel="noopener noreferrer" style="color:${green};font-weight:600">View listing</a>` +
            `</div>`,
        );
        info.open({ map, anchor: marker });
      });
      markers.set(point.id, marker);
      bounds.extend(marker.getPosition()!);
    }
    if (points.length === 1) {
      map.setCenter(bounds.getCenter());
      map.setZoom(MAX_FIT_ZOOM - 1);
    } else if (points.length > 1) {
      map.fitBounds(bounds, 48);
      google.maps.event.addListenerOnce(map, "idle", () => {
        if ((map.getZoom() ?? 0) > MAX_FIT_ZOOM) map.setZoom(MAX_FIT_ZOOM);
      });
    }
    return () => {
      infoRef.current?.close();
      for (const marker of markers.values()) {
        google.maps.event.clearInstanceListeners(marker);
        marker.setMap(null);
      }
      markers.clear();
    };
  }, [status, points]);

  // Card hover → pin highlight, by event delegation on the cards' `data-listing-id`.
  useEffect(() => {
    if (status !== "ready") return;
    const green = cssVar("--green", "#0b3d2e");
    const gold = cssVar("--gold", "#c9a15a");
    let active: string | null = null;
    const style = (id: string, on: boolean) => {
      const marker = markersRef.current.get(id);
      const point = points.find((p) => p.id === id);
      if (!marker || !point) return;
      marker.setIcon({
        path: google.maps.SymbolPath.CIRCLE,
        scale: on ? 11 : 8,
        fillColor: on ? gold : green,
        fillOpacity: on ? 1 : point.approximate ? 0.15 : 1,
        strokeColor: on || !point.approximate ? "#ffffff" : green,
        strokeWeight: 2,
      });
      marker.setZIndex(on ? 1000 : undefined);
    };
    const onOver = (event: MouseEvent) => {
      const id = (event.target as Element | null)?.closest<HTMLElement>("[data-listing-id]")?.dataset.listingId ?? null;
      if (id === active) return;
      if (active) style(active, false);
      active = id;
      if (id) style(id, true);
    };
    document.addEventListener("mouseover", onOver);
    return () => {
      document.removeEventListener("mouseover", onOver);
      if (active) style(active, false);
    };
  }, [status, points]);

  return (
    <div className="absolute inset-0">
      <div ref={containerRef} className="absolute inset-0" />
      {status !== "ready" && (
        <div className="absolute inset-0 flex items-center justify-center text-[13px] text-muted">
          {status === "error" ? "The map could not be loaded." : "Loading map…"}
        </div>
      )}
    </div>
  );
}
