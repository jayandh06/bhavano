import { describe, expect, it } from "vitest";
import { buildInpReport, scriptName } from "./inpReport";

const page = { path: "/", width: 375, host: "www.bhavano.com" };
const slow = { name: "pointerup", startTime: 2000, duration: 312, processingStart: 2180, processingEnd: 2270 };

describe("buildInpReport", () => {
  it("sends nothing under 200 ms, or with no interaction", () => {
    expect(buildInpReport(null, [], page)).toBeNull();
    expect(buildInpReport({ entry: { ...slow, duration: 199 }, target: "button" }, [], page)).toBeNull();
  });

  it("splits the duration and names the scripts of overlapping frames only, biggest first", () => {
    const report = buildInpReport(
      { entry: slow, target: "button.tab" },
      [
        { startTime: 100, duration: 80, scripts: [{ sourceURL: "https://www.bhavano.com/_next/static/chunks/early.js", duration: 70 }] },
        {
          startTime: 1950,
          duration: 300,
          scripts: [
            { sourceURL: "https://www.bhavano.com/_next/static/chunks/0na7.js?v=1", invoker: "click", duration: 60 },
            { sourceURL: "https://www.googletagmanager.com/gtm.js?id=GTM-X", duration: 170 },
          ],
        },
      ],
      page,
    );
    expect(report).toEqual({
      inp: 312,
      type: "pointerup",
      target: "button.tab",
      at: 2000,
      inputDelay: 180,
      processing: 90,
      presentation: 42,
      path: "/",
      width: 375,
      scripts: [
        { src: "www.googletagmanager.com/gtm.js", invoker: "", ms: 170 },
        { src: "0na7.js", invoker: "click", ms: 60 },
      ],
    });
  });
});

describe("scriptName", () => {
  it("never includes a query string", () => {
    expect(scriptName("https://connect.facebook.net/en_US/fbevents.js?x=1", "www.bhavano.com")).toBe("connect.facebook.net/fbevents.js");
    expect(scriptName(undefined, "www.bhavano.com")).toBe("inline");
    expect(scriptName("not a url", "www.bhavano.com")).toBe("?");
  });
});
