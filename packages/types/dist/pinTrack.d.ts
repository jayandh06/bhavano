interface LatLng {
    lat: number;
    lng: number;
}
/** The pin moves of one visit to the location question, kept in memory only by the website and the app: what is reported is a distance band and a count. */
export interface PinTrack {
    first: LatLng;
    last: LatLng;
    firstAt: number;
    moves: number;
}
/** Adds a pin placement. The same spot again (a retried lookup) is not a move. */
export declare function recordPinMove(track: PinTrack | null, pin: LatLng, now: number): PinTrack;
export declare function distanceMeters(a: LatLng, b: LatLng): number;
/** The `pin_settled` event's details. */
export declare function pinSettledDetail(track: PinTrack, now: number): {
    field: string;
    ms: number;
    left: number;
};
export {};
