"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.countStartSeen = countStartSeen;
exports.summarizePostFieldEvents = summarizePostFieldEvents;
const postFieldEvents_1 = require("./postFieldEvents");
function countStartSeen(seen, tapped, wentOn) {
    const result = { sessions: 0, tapped: 0, wentOnWithoutTap: 0, nothingTapped: 0 };
    for (const id of new Set(seen)) {
        result.sessions += 1;
        if (tapped.has(id))
            result.tapped += 1;
        else if (wentOn.has(id))
            result.wentOnWithoutTap += 1;
        else
            result.nothingTapped += 1;
    }
    return result;
}
function median(values) {
    if (values.length === 0)
        return null;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}
/** Turns raw `/post/field` events into the blockers and exits tables. `events` are the PageView rows (session id +
 * path); malformed paths are ignored. A session counts as having *exited* only if it sent `details_exit` and never
 * reached Preview (`previewSessionIds`). */
function summarizePostFieldEvents(events, parse, previewSessionIds) {
    const touched = new Set();
    const blocked = new Set();
    const firstTouchMs = [];
    const blockerMap = new Map();
    const exitMap = new Map();
    const pinSessions = new Set();
    const pinMethodMap = new Map();
    const settledSessions = new Set();
    const settledMoves = [];
    const settledMs = [];
    const shiftMap = new Map();
    const lookupFailed = new Set();
    const questionMap = new Map();
    const startMap = new Map();
    const startLeft = new Map();
    const QUESTION_EVENTS = { question_done: "done", question_skipped: "skipped", question_back: "changed", switched_to_form: "switched" };
    for (const { sessionId, path } of events) {
        const e = parse(path);
        if (!e)
            continue;
        if (e.event === "start_tap" && e.field) {
            startMap.set(e.field, (startMap.get(e.field) ?? new Set()).add(sessionId));
        }
        else if (e.event === "start_exit") {
            startLeft.set(sessionId, e.ms);
        }
        else if (e.event === "first_touch") {
            touched.add(sessionId);
            if (e.ms !== null)
                firstTouchMs.push(e.ms);
        }
        else if (e.event === "preview_blocked") {
            blocked.add(sessionId);
            const field = e.field ?? "(unknown)";
            const key = `${field}|${e.category ?? ""}`;
            const row = blockerMap.get(key) ?? { field, category: e.category, sessions: new Set(), taps: 0 };
            row.sessions.add(sessionId);
            row.taps += 1;
            blockerMap.set(key, row);
        }
        else if (e.event === "details_exit" && !previewSessionIds.has(sessionId)) {
            const key = e.field ?? "";
            const row = exitMap.get(key) ?? { field: e.field, sessions: new Set(), ms: [], left: [] };
            row.sessions.add(sessionId);
            if (e.ms !== null)
                row.ms.push(e.ms);
            if (e.left !== undefined && e.left !== null)
                row.left.push(e.left);
            exitMap.set(key, row);
        }
        else if (e.event === "pin_set") {
            pinSessions.add(sessionId);
            const method = e.field ?? "(unknown)";
            const set = pinMethodMap.get(method) ?? new Set();
            set.add(sessionId);
            pinMethodMap.set(method, set);
        }
        else if (e.event === "pin_settled") {
            settledSessions.add(sessionId);
            if (e.left !== undefined && e.left !== null)
                settledMoves.push(e.left);
            if (e.ms !== null)
                settledMs.push(e.ms);
            if (e.field)
                shiftMap.set(e.field, (shiftMap.get(e.field) ?? new Set()).add(sessionId));
        }
        else if (e.event === "pin_lookup_failed") {
            lookupFailed.add(sessionId);
        }
        else if (e.event in QUESTION_EVENTS && e.field) {
            const row = questionMap.get(e.field) ?? { done: new Set(), skipped: new Set(), changed: new Set(), switched: new Set(), ms: [] };
            row[QUESTION_EVENTS[e.event]].add(sessionId);
            if (e.event === "question_done" && e.ms !== null)
                row.ms.push(e.ms);
            questionMap.set(e.field, row);
        }
    }
    const firstTouch = median(firstTouchMs);
    const settledAfter = median(settledMs);
    // A session that tapped on an earlier visit to the screen is not one that tapped nothing.
    const tapped = new Set([...startMap.values()].flatMap((sessions) => [...sessions]));
    const startExitMs = median([...startLeft.values()].filter((ms) => ms !== null));
    return {
        startChoices: [...startMap.entries()]
            .map(([choice, sessions]) => ({ choice, sessions: sessions.size }))
            .sort((a, b) => b.sessions - a.sessions),
        startExits: {
            nothingTapped: [...startLeft.keys()].filter((id) => !tapped.has(id)).length,
            afterTapping: [...startLeft.keys()].filter((id) => tapped.has(id)).length,
            medianSeconds: startExitMs === null ? null : Math.round(startExitMs / 1000),
        },
        sessionsTouched: touched.size,
        sessionsBlocked: blocked.size,
        medianSecondsToFirstTouch: firstTouch === null ? null : Math.round(firstTouch / 1000),
        sessionsPinSet: pinSessions.size,
        pinMethods: [...pinMethodMap.entries()]
            .map(([method, sessions]) => ({ method, sessions: sessions.size }))
            .sort((a, b) => b.sessions - a.sessions),
        pinSettled: {
            sessions: settledSessions.size,
            medianMoves: median(settledMoves),
            medianSecondsAfterFirst: settledAfter === null ? null : Math.round(settledAfter / 1000),
            // Nearest first, as the bands are listed.
            shifts: postFieldEvents_1.PIN_SHIFT_BANDS.flatMap(({ band }) => {
                const sessions = shiftMap.get(band);
                return sessions ? [{ band, sessions: sessions.size }] : [];
            }),
        },
        sessionsPinLookupFailed: lookupFailed.size,
        blockers: [...blockerMap.values()]
            .map((r) => ({ field: r.field, category: r.category, sessions: r.sessions.size, taps: r.taps }))
            .sort((a, b) => b.sessions - a.sessions || b.taps - a.taps)
            .slice(0, 20),
        exits: [...exitMap.values()]
            .map((r) => {
            const m = median(r.ms);
            return {
                field: r.field,
                sessions: r.sessions.size,
                medianSeconds: m === null ? null : Math.round(m / 1000),
                withPin: [...r.sessions].filter((id) => pinSessions.has(id)).length,
                medianLeft: median(r.left),
            };
        })
            .sort((a, b) => b.sessions - a.sessions)
            .slice(0, 20),
        questions: [...questionMap.entries()]
            .map(([question, r]) => {
            const m = median(r.ms);
            return {
                question,
                doneSessions: r.done.size,
                skippedSessions: r.skipped.size,
                changedSessions: r.changed.size,
                switchedSessions: r.switched.size,
                medianSeconds: m === null ? null : Math.round(m / 1000),
            };
        })
            .sort((a, b) => b.doneSessions - a.doneSessions || b.skippedSessions - a.skippedSessions),
    };
}
