// Which app this is comes from react-native, which tests do not load.
jest.mock("./platform", () => ({ appPlatform: () => "android" }));

import { MARKETS, appMarket } from "@bhavano/types/market";
import { mayPointToWebsiteToBuy, SALE_CANCELLED, SALE_UNAVAILABLE, storeSaleHeaders } from "./storeSale";

const selling = { androidPaymentsEnabled: true, androidReportsToGoogle: true };
const play = (prepare: () => Promise<string>) => () => ({ prepare: jest.fn(prepare) });
const never = () => {
  throw new Error("Google's steps must not run here");
};

describe("what an order needs from the store", () => {
  it("is Google's token where Android sales are reported to Google", async () => {
    await expect(storeSaleHeaders(selling, "android", play(async () => "tok"))).resolves.toEqual({ "X-Google-Billing-Token": "tok" });
  });

  it.each([
    ["India", MARKETS.in, "android"],
    ["the iPhone app", selling, "ios"],
    ["a browser", selling, "web"],
    ["a market whose Android app sells nothing", { androidPaymentsEnabled: false, androidReportsToGoogle: true }, "android"],
  ])("is nothing in %s", async (_, market, platform) => {
    await expect(storeSaleHeaders(market, platform, never)).resolves.toEqual({});
  });

  it("stops the purchase quietly when the person backs out of Google's notice", async () => {
    const cancelled = play(() => Promise.reject(Object.assign(new Error("x"), { code: "ERR_BILLING_CANCELED" })));
    await expect(storeSaleHeaders(selling, "android", cancelled)).rejects.toThrow(SALE_CANCELLED);
  });

  it.each([
    ["Google refuses", play(() => Promise.reject(Object.assign(new Error("x"), { code: "ERR_BILLING_UNAVAILABLE" })))],
    ["the build has no billing module", () => null],
  ])("stops the purchase with a message when %s", async (_, billing) => {
    await expect(storeSaleHeaders(selling, "android", billing)).rejects.toThrow(SALE_UNAVAILABLE);
  });
});

describe("pointing to the website to buy", () => {
  it("is allowed in India's Android app, and nowhere Apple's or Google's rules forbid it", () => {
    expect(mayPointToWebsiteToBuy(MARKETS.in, "android")).toBe(true);
    expect(mayPointToWebsiteToBuy(MARKETS.in, "ios")).toBe(false);
    expect(mayPointToWebsiteToBuy(MARKETS.us, "android")).toBe(false);
  });
});

describe("what each app sells", () => {
  const was = { android: MARKETS.us.androidPaymentsEnabled, ios: MARKETS.us.iosPaymentsEnabled };
  afterEach(() => {
    MARKETS.us.androidPaymentsEnabled = was.android;
    MARKETS.us.iosPaymentsEnabled = was.ios;
  });

  it("is both apps in the US and in India as shipped", () => {
    expect(appMarket("us", "ios").paymentsEnabled).toBe(true);
    expect(appMarket("us", "android").paymentsEnabled).toBe(true);
    for (const platform of ["android", "ios"]) expect(appMarket("in", platform).paymentsEnabled).toBe(true);
  });

  it("lets the US Android app sell without the iPhone app", () => {
    MARKETS.us.iosPaymentsEnabled = false;
    MARKETS.us.androidPaymentsEnabled = true;
    expect(appMarket("us", "android").paymentsEnabled).toBe(true);
    expect(appMarket("us", "ios").paymentsEnabled).toBe(false);
    expect(appMarket("us").paymentsEnabled).toBe(false);
    expect(appMarket("us", "android")).toBe(appMarket("us", "android"));
  });

  it("lets the US iPhone app sell without the Android app", () => {
    MARKETS.us.iosPaymentsEnabled = true;
    MARKETS.us.androidPaymentsEnabled = false;
    expect(appMarket("us", "ios").paymentsEnabled).toBe(true);
    expect(appMarket("us", "android").paymentsEnabled).toBe(false);
  });
});
