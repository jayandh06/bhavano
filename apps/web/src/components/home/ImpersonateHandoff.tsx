"use client";

import { useEffect, useRef, useState } from "react";
import { startViewingAsAction } from "@/app/actions/viewingAs";
import { withBasePath } from "@/lib/basePath";

/** Reads the one-time code from the URL fragment, removes it from the address bar and history,
 * and signs in as the user. See docs/plans/admin-view-as-user.md. */
export function ImpersonateHandoff() {
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = new URLSearchParams(window.location.hash.slice(1)).get("code");
    window.history.replaceState(null, "", window.location.pathname);
    if (!code) {
      setError("This link is missing its code. Start again from the admin site.");
      return;
    }
    void startViewingAsAction(code).then((result) => {
      if (result.success) window.location.replace(withBasePath("/"));
      else setError(result.error);
    });
  }, []);

  return error ? (
    <p style={{ fontSize: 15, color: "var(--danger)" }}>{error}</p>
  ) : (
    <p style={{ fontSize: 15 }}>Opening the site as this user…</p>
  );
}
