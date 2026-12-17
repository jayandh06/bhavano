/** Comma-separated allowlist env vars (`ADMIN_EMAILS`, `ADMIN_PHONES`). Matching one of these on
 * login promotes the account to admin (AuthService.promoteToAdminIfAllowlisted); admins can also
 * be granted from the admin app (AdminService.setUserRole). */
export function parseAllowlist(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

/** Whether this account would be (re)promoted to admin on its next login. */
export function isOnAdminAllowlist(
  user: { phone: string | null; email: string | null },
  env: { adminPhones: string | undefined; adminEmails: string | undefined },
): boolean {
  return (
    (!!user.phone && parseAllowlist(env.adminPhones).has(user.phone)) ||
    (!!user.email && parseAllowlist(env.adminEmails).has(user.email))
  );
}
