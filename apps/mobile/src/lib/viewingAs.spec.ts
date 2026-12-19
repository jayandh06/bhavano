const mockStore = new Map<string, string>();
const mockSecure = {
  getItemAsync: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => void mockStore.set(key, value)),
  deleteItemAsync: jest.fn(async (key: string) => void mockStore.delete(key)),
};
jest.mock("expo-secure-store", () => mockSecure);
const mockCollection = jest.fn(async (_enabled: boolean) => undefined);
jest.mock("./firebaseAnalytics", () => ({ setAnalyticsCollection: (enabled: boolean) => mockCollection(enabled) }));
jest.mock("./platform", () => ({ appPlatform: () => "android" }));

type Viewing = typeof import("./viewingAs");
type MarketState = typeof import("./marketState");

const KEY = "bhavano.viewingAs";
const OWN = "bhavano.accessToken";
const HOUR = 60 * 60_000;
const fetchMock = jest.fn();

beforeEach(() => {
  process.env.EXPO_PUBLIC_US_ENABLED = "1";
  process.env.EXPO_PUBLIC_BFF_URL = "https://in.test";
  process.env.EXPO_PUBLIC_US_BFF_URL = "https://us.test";
  mockStore.clear();
  mockStore.set(OWN, "own-token");
  mockCollection.mockClear();
  fetchMock.mockReset().mockImplementation(async (url: string) =>
    url.endsWith("/exchange")
      ? {
          ok: true,
          status: 200,
          json: async () => ({
            accessToken: "viewing-token",
            sessionId: "s1",
            user: { id: "u1", role: "user", name: "Asha" },
            adminName: "Staff",
            expiresAt: new Date(Date.now() + HOUR).toISOString(),
          }),
        }
      : { ok: true, status: 200 },
  );
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  for (const name of ["EXPO_PUBLIC_US_ENABLED", "EXPO_PUBLIC_BFF_URL", "EXPO_PUBLIC_US_BFF_URL"]) delete process.env[name];
});

/** A launch of the app on a country. The returned `settle` does what MarketRoot does: finish a switch once the old screens are gone. */
async function launch(market: "in" | "us" = "in") {
  let viewing!: Viewing;
  let state!: MarketState;
  jest.isolateModules(() => {
    state = require("./marketState") as MarketState;
    viewing = require("./viewingAs") as Viewing;
  });
  state.finishMarketLoad(market);
  await viewing.hydrateViewingAs();
  const settle = async () => {
    if (state.getMarketPhase() === "switching") state.completeMarketSwitch();
    await new Promise((resolve) => setImmediate(resolve));
  };
  return { viewing, state, settle };
}

const ended = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/end"));
const stored = (over: object = {}) =>
  JSON.stringify({ token: "viewing-token", sessionId: "s1", name: "Asha", expiresAt: Date.now() + HOUR, market: "in", returnMarket: null, ...over });

describe("in the same country", () => {
  it("shows the user, keeps the phone's own sign-in, and turns analytics off", async () => {
    const { viewing } = await launch();
    await expect(viewing.startViewing("code", "in")).resolves.toEqual({ success: true });
    expect(viewing.getViewingAs()).toMatchObject({ token: "viewing-token", name: "Asha", market: "in", returnMarket: null });
    expect(mockStore.get(OWN)).toBe("own-token");
    expect(mockCollection.mock.calls).toEqual([[false]]);
    expect(viewing.isViewAsCodeUsed("code")).toBe(true);
  });

  it("End tells the server once and clears everything", async () => {
    const { viewing, settle } = await launch();
    await viewing.startViewing("code", "in");
    await expect(Promise.all([viewing.endViewing(), viewing.endViewing()])).resolves.toEqual([true, false]);
    await settle();
    expect(viewing.getViewingAs()).toBeNull();
    expect(mockStore.has(KEY)).toBe(false);
    expect(mockStore.get(OWN)).toBe("own-token");
    expect(mockCollection).toHaveBeenLastCalledWith(true);
    expect(ended()).toHaveLength(1);
    expect(ended()[0][1].headers.Authorization).toBe("Bearer viewing-token");
  });

  it("ends on the phone even when the server cannot be reached", async () => {
    const { viewing, settle } = await launch();
    await viewing.startViewing("code", "in");
    fetchMock.mockRejectedValue(new Error("offline"));
    await viewing.endViewing();
    await settle();
    expect(viewing.getViewingAs()).toBeNull();
    expect(mockStore.has(KEY)).toBe(false);
  });

  it.each([
    [401, /expired or was already used/],
    [500, /try again/],
  ])("a %s from the server starts nothing", async (status, message) => {
    const { viewing } = await launch();
    fetchMock.mockResolvedValue({ ok: false, status });
    const result = await viewing.startViewing("code", "in");
    expect(result).toEqual({ success: false, error: expect.stringMatching(message) });
    expect(viewing.getViewingAs()).toBeNull();
    expect(mockStore.has(KEY)).toBe(false);
    expect(viewing.isViewAsCodeUsed("code")).toBe(false);
  });
});

describe("in the other country", () => {
  it("asks that country's server, moves there, and comes back on End", async () => {
    const { viewing, state, settle } = await launch();
    await viewing.startViewing("code", "us");
    expect(fetchMock.mock.calls[0][0]).toBe("https://us.test/auth/impersonation/exchange");
    // Nobody is viewed until the old country's screens are gone.
    expect(viewing.getViewingAs()).toBeNull();
    await settle();
    expect([state.getCurrentMarketId(), viewing.getViewingAs()?.name]).toEqual(["us", "Asha"]);

    await viewing.endViewing();
    // Still the viewed account until the US screens are gone, so the phone's own US account never flashes up.
    expect(viewing.isViewingAs()).toBe(true);
    await settle();
    expect([state.getCurrentMarketId(), viewing.getViewingAs()]).toEqual(["in", null]);
    expect(mockStore.has(KEY)).toBe(false);
    expect(ended().map(([url]) => url)).toEqual(["https://us.test/auth/impersonation/end"]);
  });

  it("is refused on a build without it, before using up the code", async () => {
    delete process.env.EXPO_PUBLIC_US_ENABLED;
    const { viewing } = await launch();
    expect((await viewing.startViewing("code", "us")).success).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("changing country by hand ends the viewing", async () => {
    const { viewing, state, settle } = await launch();
    await viewing.startViewing("code", "in");
    await state.requestMarketSwitch("us");
    await settle();
    expect([state.getCurrentMarketId(), viewing.getViewingAs()]).toEqual(["us", null]);
    expect(mockStore.has(KEY)).toBe(false);
  });
});

describe("after the app was closed", () => {
  it("carries on with a session that is still on", async () => {
    mockStore.set(KEY, stored());
    const { viewing } = await launch();
    expect(viewing.getViewingAs()?.name).toBe("Asha");
  });

  it("clears one whose hour is up, without telling the server, and goes back to its country", async () => {
    mockStore.set(KEY, stored({ market: "us", returnMarket: "in", expiresAt: Date.now() - 1 }));
    const { viewing, state, settle } = await launch("us");
    await settle();
    expect([state.getCurrentMarketId(), viewing.getViewingAs()]).toEqual(["in", null]);
    expect(mockStore.has(KEY)).toBe(false);
    expect(mockCollection).toHaveBeenLastCalledWith(true);
    expect(ended()).toHaveLength(0);
  });

  it("drops one for a country the app never reached", async () => {
    mockStore.set(KEY, stored({ market: "us", returnMarket: "in" }));
    const { viewing, settle } = await launch("in");
    await settle();
    expect(viewing.getViewingAs()).toBeNull();
    expect(mockStore.has(KEY)).toBe(false);
  });

  it.each(["not json", "{}", JSON.stringify({ token: "t" })])("ignores an unreadable record: %s", async (raw) => {
    mockStore.set(KEY, raw);
    const { viewing } = await launch();
    expect(viewing.getViewingAs()).toBeNull();
    expect(mockStore.get(OWN)).toBe("own-token");
  });
});
