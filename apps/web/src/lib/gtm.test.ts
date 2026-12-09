import { afterEach, describe, expect, it, vi } from "vitest";
import { pushDataLayerEvent } from "./gtm";

describe("pushDataLayerEvent", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the event's own name when the data has an \"event\" key", () => {
    const window: { dataLayer?: unknown[] } = {};
    vi.stubGlobal("window", window);
    pushDataLayerEvent("post_exit_question", { event: "shown", trigger: "idle" });
    expect(window.dataLayer).toEqual([{ event: "post_exit_question", trigger: "idle" }]);
  });
});
