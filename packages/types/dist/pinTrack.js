"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordPinMove = recordPinMove;
exports.distanceMeters = distanceMeters;
exports.pinSettledDetail = pinSettledDetail;
const postFieldEvents_1 = require("./postFieldEvents");
/** Adds a pin placement. The same spot again (a retried lookup) is not a move. */
function recordPinMove(track, pin, now) {
    if (!track)
        return { first: pin, last: pin, firstAt: now, moves: 1 };
    if (track.last.lat === pin.lat && track.last.lng === pin.lng)
        return track;
    return { ...track, last: pin, moves: track.moves + 1 };
}
function distanceMeters(a, b) {
    const rad = Math.PI / 180;
    const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
        Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
    return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}
/** The `pin_settled` event's details. */
function pinSettledDetail(track, now) {
    return { field: (0, postFieldEvents_1.pinShiftBand)(distanceMeters(track.first, track.last)), ms: now - track.firstAt, left: track.moves };
}
