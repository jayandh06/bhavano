import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadPostAdDraft, savePostAdDraftFields, type PostAdDraft } from "./postAdDraft";

const KEY = "bhavano:post-ad-draft";

function memoryStorage() {
  const held = new Map<string, string>();
  return {
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
    removeItem: (key: string) => void held.delete(key),
  };
}

const draft = {
  step: "details",
  category: "apartment",
  transactionType: "rent",
  attributes: { bedrooms: "0", bathrooms: "2", balconyCount: "0" },
} as unknown as PostAdDraft;

describe("bedrooms and bathrooms in a restored draft", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
    vi.stubGlobal("sessionStorage", memoryStorage());
  });

  it("asks again for a 0 saved while the counters still started at 0", async () => {
    localStorage.setItem(KEY, JSON.stringify({ savedAt: Date.now(), draft }));
    expect((await loadPostAdDraft())?.draft.attributes).toEqual({ bathrooms: "2", balconyCount: "0" });
  });

  it("keeps a 0 chosen in the guided questions, which never started at 0", async () => {
    localStorage.setItem(KEY, JSON.stringify({ savedAt: Date.now(), draft: { ...draft, guided: {} } }));
    expect((await loadPostAdDraft())?.draft.attributes).toEqual(draft.attributes);
  });

  it("keeps a 0 the seller chose since, so a studio survives a reload", async () => {
    savePostAdDraftFields(draft);
    expect((await loadPostAdDraft())?.draft.attributes).toEqual(draft.attributes);
  });
});
