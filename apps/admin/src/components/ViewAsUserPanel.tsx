"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ImpersonationSessionDto } from "@bhavano/types";
import { endViewAsUserAction, startViewAsUserAction, startViewAsUserInAppAction } from "@/app/actions/users";
import { formatDateTime } from "@/lib/formatDateTime";

/**
 * "View as user": opens the public website, or the mobile app through a QR code, signed in as this
 * user, read-only, for up to an hour, and lists every time staff did so. See
 * docs/plans/admin-view-as-user.md.
 */
export function ViewAsUserPanel({
  userId,
  sessions,
  canView,
}: {
  userId: string;
  sessions: ImpersonationSessionDto[];
  /** False for staff accounts: the server refuses those anyway. */
  canView: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appCode, setAppCode] = useState<{ url: string; qr: string; expiresAt: string } | null>(null);
  const reasonOk = reason.trim().length >= 5;

  async function onAppCode() {
    if (!reasonOk) return;
    setPending(true);
    setError(null);
    const result = await startViewAsUserInAppAction(userId, reason.trim());
    setPending(false);
    if (result.success) setAppCode(result);
    else setError(result.error);
    router.refresh();
  }

  function close() {
    setOpen(false);
    setReason("");
    setAppCode(null);
    router.refresh();
  }

  async function onOpen() {
    if (!reasonOk) return;
    // Opened before the server answers: a window.open after an await is treated as a pop-up and blocked.
    const tab = window.open("about:blank", "_blank");
    setPending(true);
    setError(null);
    const result = await startViewAsUserAction(userId, reason.trim());
    setPending(false);
    if (!result.success) {
      tab?.close();
      setError(result.error);
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = result.url;
    } else {
      window.open(result.url, "_blank", "noopener");
    }
    setOpen(false);
    setReason("");
    router.refresh();
  }

  async function onEnd(sessionId: string) {
    setError(null);
    const result = await endViewAsUserAction(userId, sessionId);
    if (!result.success) setError(result.error);
    router.refresh();
  }

  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 16, marginBottom: 20, background: "var(--surface)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>View as user</h2>
        {canView && !open && (
          <button onClick={() => setOpen(true)} style={primaryButtonStyle}>
            Open as this user
          </button>
        )}
      </div>
      <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "6px 0 0" }}>
        {canView
          ? "See the website or app exactly as they do, messages included. Read-only: nothing can be sent, paid, posted or changed. Ends after 60 minutes. Every viewing is recorded below."
          : "Staff accounts cannot be viewed as a user."}
      </p>

      {canView && open && (
        <div style={{ marginTop: 12 }}>
          <label style={{ fontSize: 12.5, fontWeight: 700, display: "block", marginBottom: 6 }}>
            Why are you viewing this account? (required, recorded)
          </label>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={!!appCode}
            placeholder="e.g. WhatsApp complaint: ad not showing in search"
            maxLength={500}
            style={inputStyle}
            autoFocus
          />
          <p style={{ fontSize: 12, color: "var(--muted)", margin: "6px 0 10px" }}>
            The website opens in a new tab and replaces any login you have on the public site in this browser. A private window keeps your own login.
            The app shows a code to scan with a phone that has the Bhavano app; your login there is kept.
          </p>
          {appCode && <AppCode key={appCode.url} {...appCode} />}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={onOpen} disabled={pending || !reasonOk} style={{ ...primaryButtonStyle, opacity: pending || !reasonOk ? 0.5 : 1 }}>
              {pending ? "Opening…" : "Open website"}
            </button>
            <button onClick={onAppCode} disabled={pending || !reasonOk} style={{ ...outlineButtonStyle, opacity: pending || !reasonOk ? 0.5 : 1 }}>
              {appCode ? "New app code" : "Show app code"}
            </button>
            <button onClick={close} disabled={pending} style={outlineButtonStyle}>
              {appCode ? "Done" : "Cancel"}
            </button>
          </div>
        </div>
      )}

      {error && <p style={{ color: "var(--danger)", fontSize: 13, margin: "10px 0 0" }}>{error}</p>}

      {sessions.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Viewed by staff</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {sessions.map((s) => (
              <div key={s.id} style={{ display: "flex", gap: 10, alignItems: "baseline", fontSize: 12.5, flexWrap: "wrap" }}>
                <span style={{ color: "var(--muted)", whiteSpace: "nowrap" }}>{formatDateTime(s.createdAt)}</span>
                <span style={{ fontWeight: 700 }}>{s.adminName ?? s.adminId}</span>
                <span style={{ color: "var(--text-soft)" }}>{s.reason}</span>
                <span style={{ color: "var(--muted)" }}>{sessionState(s)}</span>
                {s.active && (
                  <button onClick={() => onEnd(s.id)} style={{ ...outlineButtonStyle, padding: "2px 10px", fontSize: 12 }}>
                    End now
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** The QR code for the app, until its two minutes are up. */
function AppCode({ url, qr, expiresAt }: { url: string; qr: string; expiresAt: string }) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  if (secondsLeft === 0) {
    return <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 12px" }}>This code has expired. Make a new one.</p>;
  }
  return (
    <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a data: image made for this one code */}
      <img src={qr} alt="QR code that opens the Bhavano app as this user" width={220} height={220} style={{ borderRadius: 8 }} />
      <div style={{ fontSize: 13, maxWidth: 320 }}>
        <p style={{ margin: "0 0 8px" }}>Scan with the phone&apos;s camera, open the link in the Bhavano app, and confirm there.</p>
        <p style={{ margin: "0 0 8px", color: "var(--muted)" }}>
          Works once{secondsLeft !== null && `, for another ${secondsLeft} seconds`}. Needs an up-to-date app.
        </p>
        <a href={url} style={{ color: "var(--green)", fontWeight: 700 }}>
          Already on the phone? Open it here
        </a>
      </div>
    </div>
  );
}

function sessionState(s: ImpersonationSessionDto): string {
  if (s.active) return "· viewing now";
  if (!s.startedAt) return s.endedAt ? "· cancelled" : "· link not used";
  const end = s.endedAt ?? s.expiresAt;
  const minutes = end ? Math.max(1, Math.round((new Date(end).getTime() - new Date(s.startedAt).getTime()) / 60_000)) : null;
  const how = s.endedAt ? (s.endedBy === "admin" ? "ended from admin" : "ended") : "expired";
  return `· ${how}${minutes ? ` after ${minutes} min` : ""}`;
}

const primaryButtonStyle: React.CSSProperties = {
  background: "var(--green)",
  color: "var(--on-green)",
  border: "none",
  borderRadius: 8,
  padding: "8px 14px",
  fontSize: 13,
  fontWeight: 700,
  cursor: "pointer",
};

const outlineButtonStyle: React.CSSProperties = {
  background: "var(--surface)",
  color: "var(--text)",
  border: "1.5px solid var(--border)",
  borderRadius: 8,
  padding: "8px 14px",
  fontSize: 13,
  fontWeight: 700,
  cursor: "pointer",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "10px 12px",
  fontSize: 13.5,
  outline: "none",
  background: "var(--surface)",
  color: "var(--text)",
};
