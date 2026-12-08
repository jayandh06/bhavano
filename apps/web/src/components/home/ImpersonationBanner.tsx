"use client";

import { useEffect, useState } from "react";
import { endViewingAsAction } from "@/app/actions/viewingAs";
import { readViewingAsCookie, type ViewingAs } from "@/lib/viewingAs";

/**
 * The bar shown while staff are viewing the site as a user: who, read-only, minutes left, End.
 * Renders nothing for everyone else; it reads a cookie after hydration, so the layout stays
 * static and server HTML is unchanged for visitors and crawlers. See
 * docs/plans/admin-view-as-user.md.
 */
export function ImpersonationBanner() {
  const [viewing, setViewing] = useState<ViewingAs | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    setViewing(readViewingAsCookie(document.cookie));
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const expired = !!viewing && viewing.expiresAt <= now;
  useEffect(() => {
    if (expired && !ending) {
      setEnding(true);
      void endViewingAsAction();
    }
  }, [expired, ending]);

  if (!viewing) return null;
  const minutesLeft = Math.max(0, Math.ceil((viewing.expiresAt - now) / 60_000));

  return (
    <div
      role="status"
      style={{
        position: "sticky",
        top: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        flexWrap: "wrap",
        padding: "8px 16px",
        background: "var(--danger)",
        color: "var(--on-danger)",
        fontSize: 14,
        fontWeight: 600,
      }}
    >
      <span>
        Viewing as {viewing.name} · read-only · {expired ? "ending…" : `ends in ${minutesLeft} min`}
      </span>
      <button
        type="button"
        disabled={ending}
        onClick={() => {
          setEnding(true);
          void endViewingAsAction();
        }}
        style={{
          background: "var(--on-danger)",
          color: "var(--danger)",
          border: "none",
          borderRadius: 6,
          padding: "4px 12px",
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        {ending ? "Ending…" : "End"}
      </button>
    </div>
  );
}
