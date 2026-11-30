/**
 * The URL prefix this build is served under: empty for www.bhavano.com (India) and "/us" for the US build, which is the same app built
 * with `NEXT_PUBLIC_BASE_PATH=/us` (see docs/plans/us-stack-setup.md). Next prefixes its own links, assets and redirects with it; a plain
 * `fetch("/api/...")` or `sendBeacon` is not, so those go through `withBasePath`.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** `path` (starting with "/") under this build's base path. */
export function withBasePath(path: string): string {
  return `${BASE_PATH}${path}`;
}

/** `withBasePath` for a path that may already carry the prefix, such as one a caller passed on. "/" becomes the base path itself.
 * Anything Next does not prefix needs one of these: `window.open`, `window.location`, and the `redirectTo` of Auth.js's `signIn` and
 * `signOut`, which it resolves against the site's origin. Without it the US site sends people to India's pages, sign-in included. */
export function underBasePath(path: string): string {
  if (!BASE_PATH) return path;
  if (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`) || path.startsWith(`${BASE_PATH}?`)) return path;
  if (path === "/") return BASE_PATH;
  return withBasePath(path);
}
