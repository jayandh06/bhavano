"use client";

import { useEffect } from "react";
import { withBasePath } from "@/lib/basePath";
import { buildInpReport, type AnimationFrame, type InteractionTiming } from "@/lib/inpReport";

/** Reports pages where a real visitor's slowest interaction was slow, with what they tapped and which scripts were running.
 *
 * PageSpeed's field data (5 Dec 2026, mobile, 28 days) put INP at 242 ms (fails; it was 159 ms on 25 Oct), while a desktop
 * browser shows nothing slow, so the cause only shows on real phones. When a visitor leaves a page whose slowest interaction
 * took 200 ms or more (the "needs improvement" line), this sends its duration split into input delay / processing / paint,
 * the event type, the element (selector only), the path, and the scripts of the long animation frames that overlapped it
 * (script file name and the time it ran). Nothing else is sent: no query string, cookies or text. The report itself is built
 * in lib/inpReport.ts. See docs/plans/layout-shift-reporter.md (INP section).
 *
 * Renders nothing and is a leaf, so nothing moves out of the server-rendered output. */
type EventTimingEntry = PerformanceEntry & InteractionTiming & { interactionId?: number; target?: Node | null };

function describe(node: Node | null | undefined): string {
  if (!node || node.nodeType !== 1) return "?";
  const el = node as Element;
  const classes = (typeof el.className === "string" ? el.className : "").split(/\s+/).filter(Boolean).slice(0, 3).join(".");
  return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${classes ? `.${classes}` : ""}`.slice(0, 120);
}

export function InteractionReporter() {
  useEffect(() => {
    const types = typeof PerformanceObserver === "undefined" ? [] : (PerformanceObserver.supportedEntryTypes ?? []);
    if (!types.includes("event")) return;

    let worst: { entry: EventTimingEntry; target: string } | null = null;
    const frames: AnimationFrame[] = [];
    let sent = false;

    const events = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as EventTimingEntry[]) {
        if (!entry.interactionId) continue;
        // The target is described now: by the time the visitor leaves, the element may be gone.
        if (!worst || entry.duration > worst.entry.duration) worst = { entry, target: describe(entry.target) };
      }
    });
    // durationThreshold is the browser's minimum (16 ms); anything under the report line is never sent anyway.
    events.observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);

    const loaf = types.includes("long-animation-frame")
      ? new PerformanceObserver((list) => {
          for (const f of list.getEntries() as (PerformanceEntry & AnimationFrame)[]) {
            frames.push(f);
            if (frames.length > 50) frames.shift();
          }
        })
      : null;
    loaf?.observe({ type: "long-animation-frame", buffered: true });

    const report = () => {
      if (sent || document.visibilityState !== "hidden") return;
      const body = buildInpReport(worst, frames, {
        path: window.location.pathname,
        width: window.innerWidth,
        host: window.location.host,
      });
      if (!body) return;
      sent = true;
      try {
        navigator.sendBeacon(withBasePath("/api/web-vitals/inp"), new Blob([JSON.stringify(body)], { type: "application/json" }));
      } catch {
        // A dropped report is fine.
      }
    };
    document.addEventListener("visibilitychange", report);
    window.addEventListener("pagehide", report);
    return () => {
      events.disconnect();
      loaf?.disconnect();
      document.removeEventListener("visibilitychange", report);
      window.removeEventListener("pagehide", report);
    };
  }, []);

  return null;
}
