"use client";

import { useState } from "react";
import type { UserRole } from "@bhavano/types";
import { setUserRoleAction } from "@/app/actions/users";

/** Make admin / Revoke admin on the admin user page. See docs/plans/admin-grant-revoke-admin-role.md. */
export function AdminRolePanel({
  userId,
  role,
  isSelf,
}: {
  userId: string;
  role: UserRole;
  /** The signed-in admin's own page: the BFF refuses changing your own role. */
  isSelf: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = role === "admin";

  async function onChange() {
    const question = isAdmin
      ? "Revoke admin access for this user? They lose the admin site straight away and become a normal user."
      : "Make this user an admin? Admins can see every user's phone, email and messages, edit or delete any ad, and change settings. They need to log in to the admin site after this.";
    if (!window.confirm(question)) return;
    setPending(true);
    setError(null);
    const result = await setUserRoleAction(userId, isAdmin ? "user" : "admin");
    setPending(false);
    if (!result.success) setError(result.error);
  }

  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 14, background: "var(--surface)", marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <span style={{ fontSize: 13, color: "var(--text-soft)" }}>
          Admin access: <strong>{isAdmin ? "yes" : "no"}</strong>
        </span>
        {isSelf ? (
          <span style={{ fontSize: 12.5, color: "var(--muted)" }}>This is your own account; another admin can change it.</span>
        ) : (
          <button
            onClick={() => void onChange()}
            disabled={pending}
            style={{
              background: "var(--surface)",
              color: isAdmin ? "var(--danger)" : "var(--text)",
              border: `1.5px solid ${isAdmin ? "var(--danger)" : "var(--border)"}`,
              borderRadius: 8,
              padding: "8px 14px",
              fontSize: 13,
              fontWeight: 700,
              cursor: pending ? "default" : "pointer",
              opacity: pending ? 0.5 : 1,
            }}
          >
            {pending ? "Saving…" : isAdmin ? "Revoke admin" : "Make admin"}
          </button>
        )}
      </div>
      {error && <p style={{ color: "var(--danger)", fontSize: 13, margin: "10px 0 0" }}>{error}</p>}
    </div>
  );
}
