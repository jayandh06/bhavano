import { PIN_SHIFT_BANDS } from "./postFieldEvents";

/** One step of the `/post` posting-wizard funnel — see AdminService.getPostFunnel and
 * docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md. Ordered: each step's
 * `sessions` is a subset of the previous one's (a session reaching Details necessarily reached
 * Category first), except `/post` itself, which can undercount slightly under an `entry`/
 * `loggedIn` filter — see that doc's own note on why. */
export interface PostFunnelStepDto {
  /** The real or synthetic PageView path this step counts — `/post`, `/post/category`, etc. */
  path: string;
  label: string;
  sessions: number;
  /** null for the first step, which has nothing to compare against. */
  pctOfPrevious: number | null;
}

export interface PostFunnelDto {
  steps: PostFunnelStepDto[];
}

/** One row of the "what blocks Preview" table: how often a field was the first thing in the way when a seller
 * tapped Preview with things left. */
export interface PostDetailsBlockerDto {
  /** The target name from `postDetailsIssues`: `location`, `price`, `photos`, `title`, ..., or `attr:<field key>`. */
  field: string;
  category: string | null;
  /** Distinct sessions this blocked at least once. */
  sessions: number;
  /** Total blocked Preview taps. */
  taps: number;
}

/** Where sellers stalled: the last field touched in sessions that left Details without going on to Preview. */
export interface PostDetailsExitDto {
  field: string | null;
  sessions: number;
  /** Median seconds spent on Details by those sessions. */
  medianSeconds: number | null;
  /** How many of those sessions had set the map pin (a `pin_set` event), so "location" exits can be told apart:
   * stuck on the map, or past it. Sessions from before the event existed count as without. */
  withPin: number;
  /** Median number of problems still left when they went (from the release that sends it; null before). */
  medianLeft: number | null;
}

/** One question of the guided flow: how many sessions finished it, skipped it or came back to change it. With the exits table
 * (`question` events and `details_exit` name the same question ids) it shows where the conversation loses people. */
export interface PostGuidedQuestionDto {
  question: string;
  doneSessions: number;
  skippedSessions: number;
  changedSessions: number;
  /** Sessions that left for the full form from this question. */
  switchedSessions: number;
  /** Median seconds spent on it by those who finished. */
  medianSeconds: number | null;
}

/** One choice on the first screen (docs/plans/us-fix-first.md). */
export interface PostStartChoiceDto {
  /** `intent:rent`, `category:apartment`, `draft:continue`, ... */
  choice: string;
  sessions: number;
}

/** Field-level view of the Details step (docs/plans/post-details-step-experience.md, Phase 0), built from the
 * `/post/field` events the wizards write. */
export interface PostDetailsBlockersDto {
  /** Sessions that opened Details / that went on to Preview, in the same window, for the conversion figure. */
  sessionsAtDetails: number;
  sessionsAtPreview: number;
  /** Sessions that touched any field on Details. */
  sessionsTouched: number;
  /** Sessions that tapped Preview while something was left. */
  sessionsBlocked: number;
  /** Median seconds from opening Details to the first field touched. */
  medianSecondsToFirstTouch: number | null;
  /** Sessions that set the map pin, and how: search, tap, drag or gps (a session can use more than one). */
  sessionsPinSet: number;
  pinMethods: { method: string; sessions: number }[];
  /** Sessions that finished the location after placing the pin (docs/plans/faster-location-pin-step.md): times placed or moved, seconds
   * from the first pin to moving on, and how far the final pin was from the first (`PIN_SHIFT_BANDS`). */
  pinSettled: { sessions: number; medianMoves: number | null; medianSecondsAfterFirst: number | null; shifts: { band: string; sessions: number }[] };
  /** Sessions in which the pin's city and area could not be looked up at least once. */
  sessionsPinLookupFailed: number;
  blockers: PostDetailsBlockerDto[];
  exits: PostDetailsExitDto[];
  /** Guided sessions only; empty for the two forms. In the order sellers met them (most finished first). */
  questions: PostGuidedQuestionDto[];
  /** The first screen: what was tapped, and sessions that left the site from it having tapped nothing / something. */
  startChoices: PostStartChoiceDto[];
  startExits: { nothingTapped: number; afterTapping: number; medianSeconds: number | null };
  /** Website visits that saw the first screen since taps were first recorded, or null for the app, which does not record them. */
  startSeen: PostStartSeenDto | null;
}

/** Counted from having seen the screen, so it includes people whose leaving was never sent (a phone user who switched app and did not
 * return). The three outcomes add up to `sessions`. */
export interface PostStartSeenDto {
  sessions: number;
  tapped: number;
  /** Reached Details with no tap recorded: an ad blocker, a lost request or an automated browser. */
  wentOnWithoutTap: number;
  /** No tap, and never reached Details. */
  nothingTapped: number;
}

export function countStartSeen(seen: Iterable<string>, tapped: ReadonlySet<string>, wentOn: ReadonlySet<string>): PostStartSeenDto {
  const result: PostStartSeenDto = { sessions: 0, tapped: 0, wentOnWithoutTap: 0, nothingTapped: 0 };
  for (const id of new Set(seen)) {
    result.sessions += 1;
    if (tapped.has(id)) result.tapped += 1;
    else if (wentOn.has(id)) result.wentOnWithoutTap += 1;
    else result.nothingTapped += 1;
  }
  return result;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** Turns raw `/post/field` events into the blockers and exits tables. `events` are the PageView rows (session id +
 * path); malformed paths are ignored. A session counts as having *exited* only if it sent `details_exit` and never
 * reached Preview (`previewSessionIds`). */
export function summarizePostFieldEvents(
  events: { sessionId: string; path: string }[],
  parse: (
    path: string,
  ) => { event: string; field: string | null; category: string | null; ms: number | null; left?: number | null } | null,
  previewSessionIds: ReadonlySet<string>,
): Pick<
  PostDetailsBlockersDto,
  "sessionsTouched" | "sessionsBlocked" | "medianSecondsToFirstTouch" | "sessionsPinSet" | "pinMethods" | "pinSettled" | "sessionsPinLookupFailed" | "blockers" | "exits" | "questions" | "startChoices" | "startExits"
> {
  const touched = new Set<string>();
  const blocked = new Set<string>();
  const firstTouchMs: number[] = [];
  const blockerMap = new Map<string, { field: string; category: string | null; sessions: Set<string>; taps: number }>();
  const exitMap = new Map<string, { field: string | null; sessions: Set<string>; ms: number[]; left: number[] }>();
  const pinSessions = new Set<string>();
  const pinMethodMap = new Map<string, Set<string>>();
  const settledSessions = new Set<string>();
  const settledMoves: number[] = [];
  const settledMs: number[] = [];
  const shiftMap = new Map<string, Set<string>>();
  const lookupFailed = new Set<string>();
  const questionMap = new Map<string, Record<"done" | "skipped" | "changed" | "switched", Set<string>> & { ms: number[] }>();
  const startMap = new Map<string, Set<string>>();
  const startLeft = new Map<string, number | null>();
  const QUESTION_EVENTS = { question_done: "done", question_skipped: "skipped", question_back: "changed", switched_to_form: "switched" } as const;

  for (const { sessionId, path } of events) {
    const e = parse(path);
    if (!e) continue;
    if (e.event === "start_tap" && e.field) {
      startMap.set(e.field, (startMap.get(e.field) ?? new Set<string>()).add(sessionId));
    } else if (e.event === "start_exit") {
      startLeft.set(sessionId, e.ms);
    } else if (e.event === "first_touch") {
      touched.add(sessionId);
      if (e.ms !== null) firstTouchMs.push(e.ms);
    } else if (e.event === "preview_blocked") {
      blocked.add(sessionId);
      const field = e.field ?? "(unknown)";
      const key = `${field}|${e.category ?? ""}`;
      const row = blockerMap.get(key) ?? { field, category: e.category, sessions: new Set<string>(), taps: 0 };
      row.sessions.add(sessionId);
      row.taps += 1;
      blockerMap.set(key, row);
    } else if (e.event === "details_exit" && !previewSessionIds.has(sessionId)) {
      const key = e.field ?? "";
      const row = exitMap.get(key) ?? { field: e.field, sessions: new Set<string>(), ms: [], left: [] };
      row.sessions.add(sessionId);
      if (e.ms !== null) row.ms.push(e.ms);
      if (e.left !== undefined && e.left !== null) row.left.push(e.left);
      exitMap.set(key, row);
    } else if (e.event === "pin_set") {
      pinSessions.add(sessionId);
      const method = e.field ?? "(unknown)";
      const set = pinMethodMap.get(method) ?? new Set<string>();
      set.add(sessionId);
      pinMethodMap.set(method, set);
    } else if (e.event === "pin_settled") {
      settledSessions.add(sessionId);
      if (e.left !== undefined && e.left !== null) settledMoves.push(e.left);
      if (e.ms !== null) settledMs.push(e.ms);
      if (e.field) shiftMap.set(e.field, (shiftMap.get(e.field) ?? new Set<string>()).add(sessionId));
    } else if (e.event === "pin_lookup_failed") {
      lookupFailed.add(sessionId);
    } else if (e.event in QUESTION_EVENTS && e.field) {
      const row = questionMap.get(e.field) ?? { done: new Set(), skipped: new Set(), changed: new Set(), switched: new Set(), ms: [] };
      row[QUESTION_EVENTS[e.event as keyof typeof QUESTION_EVENTS]].add(sessionId);
      if (e.event === "question_done" && e.ms !== null) row.ms.push(e.ms);
      questionMap.set(e.field, row);
    }
  }

  const firstTouch = median(firstTouchMs);
  const settledAfter = median(settledMs);
  // A session that tapped on an earlier visit to the screen is not one that tapped nothing.
  const tapped = new Set([...startMap.values()].flatMap((sessions) => [...sessions]));
  const startExitMs = median([...startLeft.values()].filter((ms): ms is number => ms !== null));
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
      shifts: PIN_SHIFT_BANDS.flatMap(({ band }) => {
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
