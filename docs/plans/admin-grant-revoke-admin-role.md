# Make admin / Revoke admin from the admin user page

## Context

Admins used to be created only through the BFF env allowlists `ADMIN_EMAILS` / `ADMIN_PHONES`:
a matching account is promoted to `role = 'admin'` the next time it logs in
(`AuthService.promoteToAdminIfAllowlisted`). Adding someone meant an env edit and a BFF restart,
and nothing ever took the role away (removing an entry from the allowlist only stops future
promotions; it does not demote).

The ask: grant and revoke admin from the admin app's user page.

## Design

### BFF

- `PATCH /admin/users/:id/role` with `{ role: 'user' | 'admin' }` (`SetUserRoleDto`), behind
  `AdminGuard`. Returns `{ role }`.
- `AdminService.setUserRole(userId, role, adminId)`:
  - refuses changing **your own** role (prevents locking yourself out; since the caller is an
    admin and stays one, there is always at least one admin left);
  - 404 for an unknown, deleted (anonymised) or merged-away account;
  - refuses **revoking** someone who is on `ADMIN_EMAILS` / `ADMIN_PHONES`, because the next
    login would silently promote them again. The message tells the admin to take them off the
    allowlist first;
  - no-op if the role is already the requested one;
  - logs `{ event: 'admin_role_changed', userId, role, by }`.
- The allowlist parsing moved to `apps/bff/src/auth/admin-allowlist.ts` so `AuthService` and
  `AdminService` share it.

### Revocation has to take effect now: `AdminGuard` re-checks the database

Admin JWTs live 90 days (`ADMIN_TOKEN_TTL`) and `AdminGuard` used to trust the `role` claim.
A revoke would therefore not have bitten for up to 90 days. `AdminGuard` now also loads the
caller's row (one primary-key lookup per admin request) and refuses unless it is still
`role = 'admin'`, not deleted and not merged away. A merged-away admin simply logs in again.

Granting needs no such change: the new admin's next login (or token refresh) issues a token with
`role: 'admin'`.

### Admin app

- `AdminRolePanel` on `/users/[id]`, next to the other account controls:
  - shows the current role;
  - "Make admin" asks for confirmation (browser confirm) describing what admin access allows,
    then calls `setUserRoleAction`;
  - "Revoke admin" likewise;
  - hidden for your own account (with a short note), and the BFF error is shown inline (e.g.
    the allowlist refusal).
- After a role change the page is revalidated, so the header ("Admin" / "User"), the "View as
  user" and "Delete" panels (which refuse admins) update.

## Not done

- No audit table: the change is only in the BFF log (`admin_role_changed`).
- No bulk action on the Users list; it is one user at a time on the detail page.
- A newly granted admin must log in to the admin app (or wait for a token refresh) before it
  works for them.

## Status (2026-12-17)

Implemented on branch `claude/admiring-cori-gjhdt3`. `bff` and `admin` typecheck and unit tests
pass (new: `apps/bff/src/admin/user-role.spec.ts`, AdminGuard DB re-check cases in
`auth.guard.spec.ts`). **Not verified** in a browser against a running BFF + database. Deployed
on 2026-12-18, see below.

## Deployment (2026-12-18)

- **India: deployed** (`bff`, `admin`, `sha-280e81df`, no migration). BFF healthy, `api.bhavano.com/health` and the admin
  login page return 200. Not checked in a signed-in admin browser session.
- **US: deployed** (`bff`, `admin`, `sha-280e81df`, no migration). BFF healthy; `api.us.bhavano.com/health`, the US admin
  login page and `www.bhavano.com/us` return 200. Not checked in a signed-in session. To do it, the SSH rule on the US app
  security group (`bhavano-us-app`) was changed from `122.172.86.218/32` to `122.172.81.41/32`; the DB group was not changed.
