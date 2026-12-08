const mockStorage = { getItem: jest.fn(), setItem: jest.fn(), getAllKeys: jest.fn() };
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: mockStorage }));
const mockUsPhone = jest.fn();
jest.mock("./deviceRegion", () => ({ isUsPhone: () => mockUsPhone() }));
jest.mock("./platform", () => ({ appPlatform: () => "android" }));
const mockToken = jest.fn();
jest.mock("expo-secure-store", () => ({ getItemAsync: (key: string) => mockToken(key) }));

type Market = typeof import("./market");
type MarketState = typeof import("./marketState");

const offered = process.env.EXPO_PUBLIC_US_ENABLED;
afterAll(() => {
  if (offered === undefined) delete process.env.EXPO_PUBLIC_US_ENABLED;
  else process.env.EXPO_PUBLIC_US_ENABLED = offered;
});

interface Launch {
  stored?: Promise<string | null>;
  keys?: string[];
  usPhone?: boolean;
  usBuild?: boolean;
  token?: Promise<string | null>;
}

function launch({ stored = Promise.resolve(null), keys = [], usPhone = false, usBuild = true, token }: Launch = {}) {
  if (usBuild) process.env.EXPO_PUBLIC_US_ENABLED = "1";
  else delete process.env.EXPO_PUBLIC_US_ENABLED;
  mockStorage.getItem.mockReset().mockReturnValue(stored);
  mockStorage.setItem.mockReset().mockResolvedValue(undefined);
  mockStorage.getAllKeys.mockReset().mockResolvedValue(keys);
  mockUsPhone.mockReset().mockReturnValue(usPhone);
  mockToken.mockReset().mockImplementation(() => token ?? Promise.resolve(null));
  let market!: Market;
  let state!: MarketState;
  jest.isolateModules(() => {
    market = require("./market") as Market;
    state = require("./marketState") as MarketState;
  });
  return { market, state };
}

async function opened(options: Launch) {
  const app = launch(options);
  await app.market.hydrateMarket();
  return [app.state.getMarketPhase(), app.market.getCurrentMarketId()];
}

describe("saved market", () => {
  it.each([
    ["us", "us"],
    ["in", "in"],
    ["fr", "in"],
    [null, "in"],
  ])("loads %s as %s", async (stored, expected) => {
    await expect(opened({ stored: Promise.resolve(stored) })).resolves.toEqual(["ready", expected]);
  });

  it("opens on India when storage cannot be read", async () => {
    await expect(opened({ stored: Promise.reject(new Error("storage")) })).resolves.toEqual(["ready", "in"]);
  });

  it("reads storage once", async () => {
    const { market } = launch();
    await Promise.all([market.hydrateMarket(), market.hydrateMarket()]);
    expect(mockStorage.getItem).toHaveBeenCalledTimes(1);
    expect(mockStorage.getItem).toHaveBeenCalledWith("bhavano.market");
  });

  it("saves the market only once the switch has been applied", async () => {
    const { market } = launch();
    await market.switchMarket("us");
    expect(mockStorage.setItem).not.toHaveBeenCalled();
    market.applyMarketSwitch();
    expect(mockStorage.setItem).toHaveBeenCalledWith("bhavano.market", "us");
    expect(market.getCurrentMarketId()).toBe("us");
  });
});

describe("first launch", () => {
  it("asks a new install on a US phone, and saves the answer", async () => {
    const { market, state } = launch({ usPhone: true });
    await market.hydrateMarket();
    expect(state.getMarketPhase()).toBe("choosing");
    expect(mockStorage.setItem).not.toHaveBeenCalled();
    market.chooseFirstMarket("us");
    expect([state.getMarketPhase(), market.getCurrentMarketId()]).toEqual(["ready", "us"]);
    expect(mockStorage.setItem).toHaveBeenCalledWith("bhavano.market", "us");
  });

  it.each([
    ["from before the country choice", null],
    ["that version 1.6.0 had put on India", "in"],
  ])("asks a signed-out update %s, saving nothing until answered", async (_name, stored) => {
    await expect(opened({ usPhone: true, stored: Promise.resolve(stored), keys: ["bhavano.viewerKey"] })).resolves.toEqual(["choosing", "in"]);
    expect(mockToken).toHaveBeenCalledWith("bhavano.accessToken");
    expect(mockStorage.setItem).not.toHaveBeenCalled();
  });

  it.each([
    ["signed in to India", { token: Promise.resolve("token") }],
    ["whose sign-in cannot be read", { token: Promise.reject(new Error("secure store")) }],
    ["who has used the US app", { keys: ["bhavano.viewerKey", "bhavano.viewerKey.us"] }],
  ])("keeps someone %s on India without a question, and remembers it", async (_name, options: Launch) => {
    await expect(opened({ usPhone: true, keys: ["bhavano.viewerKey"], ...options })).resolves.toEqual(["ready", "in"]);
    expect(mockStorage.setItem).toHaveBeenCalledWith("bhavano.market", "in");
    expect(mockStorage.setItem).toHaveBeenCalledWith("bhavano.market.asked", "1");
  });

  it("keeps a US user in the US through an update, without a question", async () => {
    await expect(opened({ usPhone: true, stored: Promise.resolve("us"), keys: ["bhavano.market"] })).resolves.toEqual(["ready", "us"]);
    expect(mockStorage.getAllKeys).not.toHaveBeenCalled();
  });

  it("does not ask again once settled", async () => {
    await expect(opened({ usPhone: true, stored: Promise.resolve("in"), keys: ["bhavano.market", "bhavano.market.asked"] })).resolves.toEqual([
      "ready",
      "in",
    ]);
    expect(mockStorage.setItem).not.toHaveBeenCalled();
  });

  it("asks nobody on any other phone", async () => {
    await expect(opened({ usPhone: false })).resolves.toEqual(["ready", "in"]);
    expect(mockStorage.setItem).not.toHaveBeenCalled();
  });

  it("on an India-only build, asks nobody and ignores a saved US choice", async () => {
    await expect(opened({ usPhone: true, usBuild: false })).resolves.toEqual(["ready", "in"]);
    await expect(opened({ stored: Promise.resolve("us"), usBuild: false })).resolves.toEqual(["ready", "in"]);
    expect(mockStorage.getAllKeys).not.toHaveBeenCalled();
  });
});
