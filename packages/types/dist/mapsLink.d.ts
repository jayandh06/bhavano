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
    searchParams: {
        get(name: string): string | null;
    };
    toString(): string;
}
/** The text as a Google Maps address, or null. The server fetches these, so the host is matched exactly and nothing but https on the usual
 * port gets through. */
export declare function parseMapsUrl(text: string): MapsUrl | null;
/** The first Google Maps link in pasted text, which often has words around it ("Here is the plot https://maps.app.goo.gl/…"). */
export declare function findMapsLink(text: string): string | null;
/** "12.9716, 77.5946" and nothing else: what Google Maps copies for a dropped pin. Decimals are required, so "12, 34" is not one. */
export declare function parseCoordinates(text: string): MapsPoint | null;
/** The point a full Google Maps link is about. Null for a short link, for directions (several points, no telling which is the property) and
 * for a link that only names a place. */
export declare function pointFromMapsUrl(url: MapsUrl): MapsPoint | null;
/** The place a link names, to look up when it carries no point. */
export declare function placeNameFromMapsUrl(url: MapsUrl): string | null;
