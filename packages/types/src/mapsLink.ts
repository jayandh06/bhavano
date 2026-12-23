/** Reading a location out of a pasted Google Maps link (docs/plans/faster-location-pin-step.md, phase 3). Shared by the website, which spots
 * the link in the search box, and the server, which opens the short ones. Shapes checked against real shared links, December 2026. */

export interface MapsPoint {
  lat: number;
  lng: number;
}

/** The parts of the platform's URL used here. This package is compiled without browser or Node types. */
export interface MapsUrl {
  protocol: string;
  port: string;
  username: string;
  password: string;
  hostname: string;
  pathname: string;
  searchParams: { get(name: string): string | null };
  toString(): string;
}
declare const URL: new (url: string) => MapsUrl;

const SHORT_HOSTS = new Set(["maps.app.goo.gl", "goo.gl"]);
const MAPS_HOSTS = new Set(["maps.google.com", "maps.google.co.in"]);
const GOOGLE_HOSTS = new Set(["google.com", "www.google.com", "google.co.in", "www.google.co.in"]);

/** The text as a Google Maps address, or null. The server fetches these, so the host is matched exactly and nothing but https on the usual
 * port gets through. */
export function parseMapsUrl(text: string): MapsUrl | null {
  let url: MapsUrl;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  const inMaps = /^\/maps(\/|$)/.test(url.pathname);
  if (url.hostname === "goo.gl") return inMaps ? url : null;
  if (SHORT_HOSTS.has(url.hostname) || MAPS_HOSTS.has(url.hostname)) return url;
  return GOOGLE_HOSTS.has(url.hostname) && inMaps ? url : null;
}

/** The first Google Maps link in pasted text, which often has words around it ("Here is the plot https://maps.app.goo.gl/…"). */
export function findMapsLink(text: string): string | null {
  for (const [candidate] of text.matchAll(/(?:https?:\/\/)?(?:[a-z]+\.)*(?:goo\.gl|google\.com|google\.co\.in)\/[^\s<>"]*/gi)) {
    const url = parseMapsUrl(/^https?:/i.test(candidate) ? candidate : `https://${candidate}`);
    if (url) return url.toString();
  }
  return null;
}

function point(lat: string, lng: string): MapsPoint | null {
  const result = { lat: Number(lat), lng: Number(lng) };
  const valid = Math.abs(result.lat) <= 90 && Math.abs(result.lng) <= 180 && !(result.lat === 0 && result.lng === 0);
  return valid ? result : null;
}

/** "12.9716, 77.5946" and nothing else: what Google Maps copies for a dropped pin. Decimals are required, so "12, 34" is not one. */
export function parseCoordinates(text: string): MapsPoint | null {
  const match = /^\s*\(?([+-]?\d{1,2}\.\d{3,})\s*,\s*([+-]?\d{1,3}\.\d{3,})\)?\s*$/.exec(text);
  return match ? point(match[1], match[2]) : null;
}

/** Path text with "+" and %-escapes undone; null when they are broken. */
function decoded(text: string): string | null {
  try {
    return decodeURIComponent(text.replace(/\+/g, " "));
  } catch {
    return null;
  }
}

const queryText = (url: MapsUrl) => url.searchParams.get("q") ?? url.searchParams.get("query");

/** The point a full Google Maps link is about. Null for a short link, for directions (several points, no telling which is the property) and
 * for a link that only names a place. */
export function pointFromMapsUrl(url: MapsUrl): MapsPoint | null {
  if (SHORT_HOSTS.has(url.hostname) || /^\/maps\/dir(\/|$)/.test(url.pathname)) return null;
  // The place's own point. The one after "@" is only the middle of the sender's screen.
  const place = [...url.pathname.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)].at(-1);
  if (place) return point(place[1], place[2]);

  const named = /^\/maps\/(?:place|search)\/([^/@]+)/.exec(url.pathname);
  for (const text of [named && decoded(named[1]), queryText(url)?.replace(/^loc:/, ""), url.searchParams.get("ll")]) {
    const found = text ? parseCoordinates(text) : null;
    if (found) return found;
  }
  // No place named: the screen's middle is all there is to go by.
  const screen = /^\/maps\/@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(url.pathname);
  return screen ? point(screen[1], screen[2]) : null;
}

/** The place a link names, to look up when it carries no point. */
export function placeNameFromMapsUrl(url: MapsUrl): string | null {
  if (SHORT_HOSTS.has(url.hostname)) return null;
  const named = /^\/maps\/(?:place|search)\/([^/@]+)/.exec(url.pathname);
  const text = (named ? decoded(named[1]) : queryText(url))?.trim();
  return text ? text.slice(0, 300) : null;
}
