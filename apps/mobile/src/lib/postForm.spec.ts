const stored = new Map<string, string>();
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn((key: string) => Promise.resolve(stored.get(key) ?? null)),
  setItem: jest.fn((key: string, value: string) => {
    stored.set(key, value);
    return Promise.resolve();
  }),
}));
const fetchPostFormSettings = jest.fn();
jest.mock("./bffClient", () => ({ fetchPostFormSettings: () => fetchPostFormSettings() }));
jest.mock("./viewerKey", () => ({ getOrCreateViewerKey: () => Promise.resolve("install-1") }));
jest.mock("./marketState", () => ({ marketKey: (key: string) => key }));

import { appPostFormFor, appPostFormLabel, fetchPostForm, parseAppPostForm, rememberedPostForm } from "./postForm";

const installs = Array.from({ length: 2000 }, (_, i) => `install-${i}`);

beforeEach(() => {
  stored.clear();
  fetchPostFormSettings.mockReset();
});

describe("appPostFormFor", () => {
  it("gives nobody the guided questions at 0 and everybody at 100", () => {
    expect(installs.some((key) => appPostFormFor(0, key) === "guided")).toBe(false);
    expect(installs.every((key) => appPostFormFor(100, key) === "guided")).toBe(true);
    expect(appPostFormFor(100, "")).toBe("guided");
  });

  it("gives about the asked share, the same install always the same form, and only adds people as the share grows", () => {
    const at20 = installs.filter((key) => appPostFormFor(20, key) === "guided");
    expect(at20.length).toBeGreaterThan(300);
    expect(at20.length).toBeLessThan(500);
    expect(at20.every((key) => appPostFormFor(50, key) === "guided")).toBe(true);
  });

  it("keeps the full form for a share that is missing or makes no sense, and for an install with no key", () => {
    for (const bad of [undefined, null, "100", 12.5, NaN, -5]) expect(appPostFormFor(bad, "install-1")).toBe("full");
    expect(appPostFormFor(99, "")).toBe("full");
  });
});

describe("the remembered form", () => {
  it("is the full form until a server has been heard", async () => {
    expect(await rememberedPostForm()).toBe("full");
  });

  it("is what the server last said", async () => {
    fetchPostFormSettings.mockResolvedValue({ appGuidedPercent: 100 });
    expect(await fetchPostForm()).toBe("guided");
    expect(await rememberedPostForm()).toBe("guided");
    fetchPostFormSettings.mockResolvedValue({ appGuidedPercent: 0 });
    expect(await fetchPostForm()).toBe("full");
    expect(await rememberedPostForm()).toBe("full");
  });

  it("is the full form with a server from before the apps had a share, even where the website is at 100", async () => {
    fetchPostFormSettings.mockResolvedValue({ v2Percent: 100, guidedPercent: 100 });
    expect(await fetchPostForm()).toBe("full");
  });

  it("stands when the server cannot be reached", async () => {
    fetchPostFormSettings.mockResolvedValueOnce({ appGuidedPercent: 100 });
    await fetchPostForm();
    fetchPostFormSettings.mockRejectedValueOnce(new Error("offline"));
    await expect(fetchPostForm()).rejects.toThrow("offline");
    expect(await rememberedPostForm()).toBe("guided");
  });
});

describe("labels", () => {
  it("reads the app's own form as v1, and a form forced by a link as admin", () => {
    expect(appPostFormLabel("guided", false)).toBe("guided");
    expect(appPostFormLabel("full", false)).toBe("v1");
    expect(appPostFormLabel("guided", true)).toBe("admin");
  });

  it("takes only the two known values from a link", () => {
    expect(parseAppPostForm("guided")).toBe("guided");
    expect(parseAppPostForm("full")).toBe("full");
    expect(parseAppPostForm("v2")).toBeNull();
    expect(parseAppPostForm(undefined)).toBeNull();
  });
});
