/** Pure part of InteractionReporter: turns the slowest interaction and the long animation frames around it into the report. */

export const INP_REPORT_AT = 200;

export type InteractionTiming = {
  name: string;
  startTime: number;
  duration: number;
  processingStart: number;
  processingEnd: number;
};
export type AnimationFrame = {
  startTime: number;
  duration: number;
  scripts?: { sourceURL?: string; invoker?: string; duration: number }[];
};
export type InpReport = {
  inp: number;
  type: string;
  target: string;
  at: number;
  inputDelay: number;
  processing: number;
  presentation: number;
  path: string;
  width: number;
  scripts: { src: string; invoker: string; ms: number }[];
};

/** `gtm.js` for our own host, `www.googletagmanager.com/gtm.js` for others: the file, never the query string. */
export function scriptName(url: string | undefined, ownHost: string): string {
  if (!url) return "inline";
  try {
    const u = new URL(url);
    return `${u.host === ownHost ? "" : `${u.host}/`}${u.pathname.split("/").pop() ?? ""}`.slice(0, 80);
  } catch {
    return "?";
  }
}

/** The report for the slowest interaction, or null when it is under the "needs improvement" line. */
export function buildInpReport(
  worst: { entry: InteractionTiming; target: string } | null,
  frames: AnimationFrame[],
  page: { path: string; width: number; host: string },
): InpReport | null {
  if (!worst || worst.entry.duration < INP_REPORT_AT) return null;
  const e = worst.entry;
  const end = e.startTime + e.duration;
  const scripts = frames
    .filter((f) => f.startTime < end && f.startTime + f.duration > e.startTime)
    .flatMap((f) => f.scripts ?? [])
    .sort((a, b) => b.duration - a.duration)
    .slice(0, 5)
    .map((s) => ({ src: scriptName(s.sourceURL, page.host), invoker: (s.invoker ?? "").slice(0, 60), ms: Math.round(s.duration) }));
  return {
    inp: Math.round(e.duration),
    type: e.name,
    target: worst.target,
    at: Math.round(e.startTime),
    inputDelay: Math.round(e.processingStart - e.startTime),
    processing: Math.round(e.processingEnd - e.processingStart),
    presentation: Math.round(end - e.processingEnd),
    path: page.path,
    width: page.width,
    scripts,
  };
}
