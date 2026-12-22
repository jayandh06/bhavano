/** Who is signed in to the admin app, as shown in the nav bar. */
export interface CurrentUser {
  id: string;
  /** Name, or the email or phone when the account has no name. */
  label: string;
  /** Email, when the label is not already it. */
  detail: string | null;
  initial: string;
}

export function currentUserFrom(
  user: { id?: string | null; name?: string | null; email?: string | null } | null | undefined,
): CurrentUser | null {
  if (!user?.id) return null;
  const name = user.name?.trim();
  const email = user.email?.trim();
  const label = name || email || "Signed in";
  return {
    id: user.id,
    label,
    detail: email && email !== label ? email : null,
    // A phone-only account's label is its number; "+" says nothing, so take the first letter or digit.
    initial: (label.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase(),
  };
}
