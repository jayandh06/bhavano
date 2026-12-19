"use client";

import { useEffect, useRef, useState } from "react";
import { startViewingAsAction } from "@/app/actions/viewingAs";
import { withBasePath } from "@/lib/basePath";

/** Reads the one-time code from the URL fragment, removes it from the address bar and history,
 * and signs in as the user. A code made for the app (`app=1`) is not used here: it got to the browser
 * because the phone did not hand the link to the app, so this offers to. See docs/plans/admin-view-as-user.md. */
export function ImpersonateHandoff() {
  const [error, setError] = useState<string | null>(null);
  const [appLink, setAppLink] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.hash.slice(1));
    const code = params.get("code");
    window.history.replaceState(null, "", window.location.pathname);
    if (!code) {
      setError("This link is missing its code. Start again from the admin site.");
      return;
    }
    if (params.get("app") === "1") {
      const market = params.get("market") === "us" ? "us" : "in";
      setAppLink(`bhavano://impersonate?market=${market}&code=${encodeURIComponent(code)}`);
      return;
    }
    void startViewingAsAction(code).then((result) => {
      if (result.success) window.location.replace(withBasePath("/"));
      else setError(result.error);
    });
  }, []);

  if (appLink) {
    return (
      <>
        <p style={{ fontSize: 15 }}>This link opens the Bhavano app on a phone.</p>
        <a
          href={appLink}
          style={{
            display: "inline-block",
            marginTop: 12,
            padding: "12px 20px",
            borderRadius: 10,
            background: "var(--green)",
            color: "var(--on-green)",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          Open in the app
        </a>
      </>
    );
  }
  return error ? (
    <p style={{ fontSize: 15, color: "var(--danger)" }}>{error}</p>
  ) : (
    <p style={{ fontSize: 15 }}>Opening the site as this user…</p>
  );
}
