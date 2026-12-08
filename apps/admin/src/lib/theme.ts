/** The admin's colour theme choice, kept per browser in a cookie (no account field: two admins can share a login
 * and still pick differently, and the server can read it before the first paint). `system` follows the device. */
export const THEME_COOKIE = "admin_theme";

export type AdminTheme = "system" | "light" | "dark";

export const THEME_ORDER: AdminTheme[] = ["system", "light", "dark"];

export function parseTheme(value: string | undefined): AdminTheme {
  return value === "light" || value === "dark" ? value : "system";
}

/** What goes on `<html data-theme>`: nothing for `system`, so the `prefers-color-scheme` rule in globals.css decides. */
export function themeAttribute(theme: AdminTheme): "light" | "dark" | undefined {
  return theme === "system" ? undefined : theme;
}

export function nextTheme(theme: AdminTheme): AdminTheme {
  return THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length];
}
