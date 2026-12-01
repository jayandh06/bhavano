import { REQUIREMENT_INTENTS, budgetPresetsFor, formatCompactInr } from "@bhavano/types/requirementQuestions";
import { appMarket, MARKETS } from "@bhavano/types/market";
import { HOME_TABS, homeTabs } from "../components/home/categories";
import { bedroomListText, bedroomText, budgetChoices, compactMoney, requirementCategoriesFor, requirementIntentsFor, savedSearchMoney, spell } from "./marketText";

describe("India is exactly as before", () => {
  it("keeps its menus, wording and choices", () => {
    expect(homeTabs("in")).toBe(HOME_TABS);
    expect(requirementIntentsFor("in")).toBe(REQUIREMENT_INTENTS);
    expect(bedroomText(2, "in")).toBe("2 BHK");
    expect(bedroomListText([1, 2], " or ", "in")).toBe("1 or 2 BHK");
    expect(spell("Favourites", "in")).toBe("Favourites");
    for (const amount of [900, 25_000, 150_000, 20_000_000]) expect(compactMoney(amount, "in")).toBe(formatCompactInr(amount));
    expect(savedSearchMoney(4_500_000, "in")).toBe("₹45L");
    expect(savedSearchMoney(1_500, "in")).toBe("₹1.5K");
    expect(budgetChoices("apartment", "rent", "in")).toEqual(budgetPresetsFor("apartment", "rent"));
  });

  it("keeps payments, phone codes, India content and the ticked consent box", () => {
    expect(MARKETS.in).toMatchObject({ paymentsEnabled: true, phoneOtpAvailable: true, indiaContent: true, contactConsentPreTicked: true });
  });
});

describe("the US", () => {
  it("sells in the iPhone app and not the Android one, and has no phone codes, India content or ticked consent box", () => {
    // The website sells; each app reads `appMarket`, which goes by that app's own switch.
    expect(appMarket("us", "ios")).toMatchObject({ paymentsEnabled: true, phoneOtpAvailable: false, indiaContent: false, contactConsentPreTicked: false });
    expect(appMarket("us", "android")).toMatchObject({ paymentsEnabled: false, phoneOtpAvailable: false, indiaContent: false, contactConsentPreTicked: false });
  });

  it("offers its own categories: no PG or coworking, with condo, townhouse, multi-family, land and room", () => {
    const tabs = homeTabs("us");
    expect(tabs.map((t) => t.value)).toEqual(["all", "buy", "rentLease", "commercial"]);
    const offered = tabs.filter((t) => t.subFilter.paramKey === "propertyType").flatMap((t) => t.subFilter.options.map((o) => o.value));
    expect(offered).toEqual(expect.arrayContaining(["condo", "townhouse", "multifamily", "plot", "room"]));
    expect(tabs.flatMap((t) => t.subFilter.options).find((o) => o.value === "plot")?.label).toBe("Land");
    expect(homeTabs("in").flatMap((t) => t.subFilter.options.map((o) => o.value))).not.toContain("multifamily");
    // Every category offered is one the market can post.
    for (const value of offered) expect(MARKETS.us.categories).toContain(value);
  });

  it("asks about requirements only for what it can post", () => {
    expect(requirementIntentsFor("us").map((i) => i.value)).toEqual(["buy", "rentLease"]);
    for (const intent of requirementIntentsFor("us")) {
      for (const category of requirementCategoriesFor(intent.value, "us")) expect(MARKETS.us.categories).toContain(category);
    }
  });

  it("writes beds, dollars and American spelling, and offers no rupee budget bands", () => {
    expect(bedroomText(5, "us")).toBe("5+ bed");
    expect(spell("Favourites", "us")).toBe("Favorites");
    expect([compactMoney(900, "us"), compactMoney(2_500, "us"), compactMoney(1_250_000, "us")]).toEqual(["$900", "$2.5k", "$1.25M"]);
    expect(savedSearchMoney(450_000, "us")).toBe("$450k");
    expect(budgetChoices("apartment", "rent", "us")).toEqual({ unit: budgetPresetsFor("apartment", "rent").unit, presets: [] });
  });
});
