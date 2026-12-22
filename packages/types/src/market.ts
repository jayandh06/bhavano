import type { AreaUnit } from "./areaUnit";
import type { ListingCategory } from "./index";
import type { OtpChannel } from "./loginSettings";

/**
 * A market is one country Bhavano serves: its currency, locale, time zone, units, phone rules and which
 * categories exist. Everything that used to be a hardcoded India assumption (`Asia/Kolkata`, `en-IN`,
 * `country:in`, the 10-digit phone rule, the rupee symbol) reads it from here instead.
 *
 * India is the default and its values reproduce today's behaviour exactly, so reading the market config
 * never changes what India sees. The US entry is the launch configuration for bhavano.com/us; nothing
 * consumes it until the US stack exists. See docs/plans/us-market-expansion.md and
 * docs/plans/us-market-audit-india-assumptions.md.
 */
export type MarketId = "in" | "us";

export interface MarketConfig {
  id: MarketId;
  /** ISO 3166-1 alpha-2, upper case: Google Places `components=country:`, structured data `addressCountry`,
   * the `ipCountry` stored on a Visit. */
  countryCode: "IN" | "US";
  name: string;
  /** URL path prefix the market lives under on www.bhavano.com. India stays at the root (""), so its URLs
   * never change; the US lives under "/us". */
  pathPrefix: "" | "/us";
  /** ISO 4217. */
  currency: "INR" | "USD";
  currencySymbol: string;
  /** BCP 47 locale for number, date and currency formatting. */
  locale: "en-IN" | "en-US";
  /** IANA time zone used for scheduled jobs, "today" boundaries and displayed times. The US spans several
   * zones; this is the zone of the market's business day, not of each viewer. */
  timeZone: string;
  /** Whether prices may be written with lakh/crore words (India only). */
  priceInIndianWords: boolean;
  /** Units offered for a listing's area, first is the default. */
  areaUnits: AreaUnit[];
  /** Calling code without "+". */
  phoneDialCode: string;
  /** National-number pattern a phone input must match (digits only, after the dial code is removed). */
  phoneNationalPattern: RegExp;
  /** Digits in a national number (10 in both India and the US). */
  phoneNationalLength: number;
  /** Prefix people dial before a national number at home and that is dropped on input ("0" in India, none in the US). */
  phoneTrunkPrefix: string;
  /** How validation errors name the number, e.g. "phone must be a 10-digit Indian mobile number". */
  phoneLabel: string;
  /** Placeholder for a phone input: "10-digit mobile number" in India. */
  phonePlaceholder: string;
  /** Phone numbers are the login identity here. False means email or social login leads. */
  phoneLoginPrimary: boolean;
  /** Publishing an ad needs a phone number proven by a one-time code. False where no code can be sent: the US has no SMS provider yet. */
  publishRequiresVerifiedPhone: boolean;
  /** The posting form asks for an account at Preview. False: only at Publish (US, docs/plans/us-fix-first.md). */
  postPreviewNeedsLogin: boolean;
  /** Preview opens with Featured already chosen. False: the seller adds it, so the first total is the platform fee alone
   * (US, docs/plans/us-listing-fee-5-dollars.md). Where Admin makes Featured compulsory it is always chosen. */
  preselectFeatured: boolean;
  /** A visitor can write to an owner with a name and a confirmed email, no account. */
  guestEnquiries: boolean;
  /** One-time codes can be sent to a phone here: phone sign-in and adding a phone to an account. */
  phoneOtpAvailable: boolean;
  /** The ways a sign-in code may be sent in this market, in the order tried. The server narrows it to what it can send (`GET /auth/login-methods`),
   * and an empty list means no phone sign-in. The US has WhatsApp only until it has an SMS service. */
  otpChannels: readonly OtpChannel[];
  /** Anything can be bought here (Featured ads, plans, contact credits), on the website and by the server. */
  paymentsEnabled: boolean;
  /** The iPhone app may sell too, through Apple. Apart from `paymentsEnabled` because the app stores have their own payment rules: a
   * market can sell on its website while an app offers nothing. Apple purchases go by this. The apps read it through `appMarket`. */
  iosPaymentsEnabled: boolean;
  /** The Android app may sell. Neither app's switch depends on the other's. */
  androidPaymentsEnabled: boolean;
  /** Every Android app sale follows Google's alternative billing programme: Google's steps in the app, and a report of the sale and
   * of any refund to Google. See docs/plans/us-android-payments.md. */
  androidReportsToGoogle: boolean;
  /** Featured ads and Instant Alerts send WhatsApp and SMS alerts here. Where false, nothing offers or promises them. */
  phoneAlerts: boolean;
  /** The poster of a home may state its assigned schools. Off until a US lawyer has checked the wording (Fair Housing);
   * see docs/plans/us-assigned-schools.md. */
  assignedSchools: boolean;
  /** India-only content is offered: calculators, blog and guides, RERA, Indian languages, in-app legal text. */
  indiaContent: boolean;
  /** The "owners and agents may call or message me" box starts ticked. Off where a ticked box may not count as consent to calls and texts. */
  contactConsentPreTicked: boolean;
  /** Categories that exist in this market. */
  categories: ListingCategory[];
  /** Listing and requirement field keys this market does not offer. The US drops the fields that state a preference for
   * (or against) a kind of tenant: family or bachelor, vegetarians only, gender, food. Those read as discrimination
   * under the Fair Housing Act. It also drops India-only questions (RERA, water source and so on). India has none.
   * See docs/plans/us-market-audit-india-assumptions.md (item 13) and docs/plans/us-listing-model.md. */
  hiddenFieldKeys: readonly string[];
  /** Search engines may index this market's pages. False until the market is launched. */
  indexable: boolean;
}

export const MARKETS: Record<MarketId, MarketConfig> = {
  in: {
    id: "in",
    countryCode: "IN",
    name: "India",
    pathPrefix: "",
    currency: "INR",
    currencySymbol: "₹",
    locale: "en-IN",
    timeZone: "Asia/Kolkata",
    priceInIndianWords: true,
    areaUnits: ["sqft", "sqm", "acre", "hectare", "cent"],
    phoneDialCode: "91",
    phoneNationalPattern: /^[6-9]\d{9}$/,
    phoneNationalLength: 10,
    phoneTrunkPrefix: "0",
    phoneLabel: "10-digit Indian mobile number",
    phonePlaceholder: "10-digit mobile number",
    phoneLoginPrimary: true,
    publishRequiresVerifiedPhone: true,
    postPreviewNeedsLogin: true,
    preselectFeatured: true,
    guestEnquiries: false,
    phoneOtpAvailable: true,
    otpChannels: ["whatsapp", "sms"],
    paymentsEnabled: true,
    iosPaymentsEnabled: true,
    androidPaymentsEnabled: true,
    androidReportsToGoogle: false,
    phoneAlerts: true,
    assignedSchools: false,
    indiaContent: true,
    contactConsentPreTicked: true,
    categories: ["house", "apartment", "villa", "pg", "storage", "coworking", "furniture", "interiors", "plot", "commercial"],
    hiddenFieldKeys: [],
    indexable: true,
  },
  us: {
    id: "us",
    countryCode: "US",
    name: "United States",
    pathPrefix: "/us",
    currency: "USD",
    currencySymbol: "$",
    locale: "en-US",
    // Business-day zone for jobs; per-user zones come later (see the plan).
    timeZone: "America/New_York",
    priceInIndianWords: false,
    areaUnits: ["sqft", "acre"],
    phoneDialCode: "1",
    phoneNationalPattern: /^[2-9]\d{2}[2-9]\d{6}$/,
    phoneNationalLength: 10,
    phoneTrunkPrefix: "",
    phoneLabel: "10-digit US phone number",
    phonePlaceholder: "10-digit phone number",
    phoneLoginPrimary: false,
    publishRequiresVerifiedPhone: false,
    postPreviewNeedsLogin: false,
    preselectFeatured: false,
    guestEnquiries: true,
    phoneOtpAvailable: false,
    otpChannels: ["whatsapp"],
    paymentsEnabled: true,
    iosPaymentsEnabled: true,
    androidPaymentsEnabled: true,
    androidReportsToGoogle: true,
    phoneAlerts: false,
    assignedSchools: true,
    indiaContent: false,
    contactConsentPreTicked: false,
    // Houses, apartments, condos, townhouses, manufactured homes, multi-family buildings, rooms, land ("plot"), storage and commercial space
    // (docs/plans/us-listing-model.md). No villas, PG, coworking or furniture/interiors.
    categories: ["house", "apartment", "storage", "commercial", "condo", "townhouse", "room", "multifamily", "manufactured", "plot"],
    // The first four are Fair Housing; "entranceFacing" is Vastu (an India convention) and is a required field, so leaving it visible would force every US poster to pick a compass direction.
    // The rest are questions US listings don't ask (docs/plans/us-listing-model.md): India's RERA register, water source and fire NOC, its ownership and
    // possession lists, and the brokerage fee fields, whose rules differ by US state and city.
    hiddenFieldKeys: [
      "preferredTenantTypes",
      "vegetariansOnly",
      "gender",
      "foodType",
      "entranceFacing",
      "reraRegistered",
      "reraNumber",
      "waterSource",
      "gasPipeline",
      "ownership",
      "loanAvailable",
      "possessionStatus",
      "balconyCount",
      "fireNoc",
      "brokerageFeeApplicable",
      "brokerageFeeType",
      "brokerageFee",
      "brokerageCommissionPercent",
    ],
    // Opened to search engines 2026-12-03 (docs/plans/us-stack-setup.md).
    indexable: true,
  },
};

/** An upload limit as it should be worded: where nothing is sold (`sells` false), no limit says a Featured ad would raise it. */
export function entitlementFor<T extends { canUpgradeByBoosting: boolean }>(sells: boolean, entitlement: T): T {
  return sells ? entitlement : { ...entitlement, canUpgradeByBoosting: false };
}

/** Whether something that reaches people in either app (a Featured message) may offer a purchase. Such a message cannot be aimed at
 * one kind of phone, so the website and both apps must sell. */
export function bothAppsSell(market: Pick<MarketConfig, "paymentsEnabled" | "iosPaymentsEnabled" | "androidPaymentsEnabled">): boolean {
  return market.paymentsEnabled && market.iosPaymentsEnabled && market.androidPaymentsEnabled;
}

const APP_MARKETS = new Map<MarketId, MarketConfig>();

/** A market as a phone app sees it: `paymentsEnabled` there means that app itself sells ("android" goes by its own switch). The same
 * object each time for a market and answer, so it is safe as a hook dependency. */
export function appMarket(id: MarketId, platform?: string): MarketConfig {
  const market = MARKETS[id];
  const sells = platform === "android" ? market.androidPaymentsEnabled : market.iosPaymentsEnabled;
  if (market.paymentsEnabled === sells) return market;
  let seen = APP_MARKETS.get(id);
  if (!seen) {
    seen = { ...market };
    APP_MARKETS.set(id, seen);
  }
  Object.assign(seen, market, { paymentsEnabled: sells });
  return seen;
}

/** The market every existing deployment and every caller that names none uses. */
export const DEFAULT_MARKET_ID: MarketId = "in";

export function isMarketId(value: unknown): value is MarketId {
  return value === "in" || value === "us";
}

/** The config for a market id, falling back to India for anything unknown or missing so an unset or
 * mistyped value can never change India's behaviour. */
export function getMarket(id?: string | null): MarketConfig {
  return isMarketId(id) ? MARKETS[id] : MARKETS[DEFAULT_MARKET_ID];
}

/** Which market a URL path belongs to: "/us" and "/us/..." are the US, everything else (including "/usa-tools" or
 * "/") is India, so no existing India path is ever claimed. */
export function marketFromPath(pathname: string): MarketId {
  const p = pathname.split("?")[0].split("#")[0];
  return p === "/us" || p.startsWith("/us/") ? "us" : DEFAULT_MARKET_ID;
}

/** A path inside the market: India is unchanged, the US is under /us. Input should start with "/". */
export function marketPath(id: MarketId, path: string): string {
  const prefix = MARKETS[id].pathPrefix;
  if (!prefix) return path;
  return path === "/" ? prefix : `${prefix}${path}`;
}

/** The path without its market prefix ("/us/austin-tx/rent" becomes "/austin-tx/rent"). */
export function stripMarketPrefix(pathname: string): string {
  if (marketFromPath(pathname) !== "us") return pathname;
  const rest = pathname.slice("/us".length);
  return rest === "" ? "/" : rest;
}

/** Whole-unit digits grouped the way the market writes them: "12,50,000" in India (lakh/crore), "1,250,000" in the US.
 * Hand-rolled rather than `toLocaleString` so Node, browsers and Hermes all print the same thing. Negative keeps its sign. */
export function groupAmount(id: MarketId, amount: number): string {
  const rounded = Math.round(Math.abs(amount));
  const sign = amount < 0 && rounded > 0 ? "-" : "";
  const digits = String(rounded);
  if (digits.length <= 3) return sign + digits;
  const tail = digits.slice(-3);
  const head = digits.slice(0, -3);
  const grouped = MARKETS[id].priceInIndianWords ? head.replace(/\B(?=(\d{2})+(?!\d))/g, ",") : head.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  // The US groups the tail too: 1250000 -> head "1250" -> "1,250" + ",000".
  return `${sign}${grouped},${tail}`;
}

/** The market's currency symbol and whole-unit amount: "₹12,50,000", "$1,250". Negative: "-$1,250". */
export function formatMoney(id: MarketId, amount: number): string {
  const grouped = groupAmount(id, amount);
  return grouped.startsWith("-") ? `-${MARKETS[id].currencySymbol}${grouped.slice(1)}` : `${MARKETS[id].currencySymbol}${grouped}`;
}

/** Whether a national phone number (digits only, no dial code) is valid in the market. */
export function isValidNationalPhone(id: MarketId, digits: string): boolean {
  return MARKETS[id].phoneNationalPattern.test(digits);
}

/** The national number (digits only) from anything a person types or pastes: with or without the dial code or "+", with
 * spaces, dashes or dots, or with the home trunk prefix ("+91 98765 43210", "09876543210", "(415) 555-2671", "+1 415 555 2671").
 * Null when it is not a valid number in the market. */
export function nationalPhoneDigits(id: MarketId, raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = MARKETS[id];
  let digits = raw.replace(/\D/g, "");
  const n = m.phoneNationalLength;
  if (digits.length === n + m.phoneDialCode.length && digits.startsWith(m.phoneDialCode)) {
    digits = digits.slice(m.phoneDialCode.length);
  } else if (m.phoneTrunkPrefix && digits.length === n + m.phoneTrunkPrefix.length && digits.startsWith(m.phoneTrunkPrefix)) {
    digits = digits.slice(m.phoneTrunkPrefix.length);
  }
  return m.phoneNationalPattern.test(digits) ? digits : null;
}

/** E.164 ("+919876543210", "+14155552671") for a valid number in the market, else null. */
export function toE164(id: MarketId, raw: string | null | undefined): string | null {
  const national = nationalPhoneDigits(id, raw);
  return national ? `+${MARKETS[id].phoneDialCode}${national}` : null;
}

/** Validation message for a bad phone: "phone must be a 10-digit Indian mobile number" for India. */
export function phoneErrorMessage(id: MarketId): string {
  return `phone must be a ${MARKETS[id].phoneLabel}`;
}

/** The units a field's own list allows (`FieldDef.units`, sq ft when it names none), limited to what the market offers.
 * India offers every unit, so its lists come back unchanged; if none are left the market's default unit stands alone. */
export function marketAreaUnits(id: MarketId, units?: readonly AreaUnit[]): AreaUnit[] {
  const offered = MARKETS[id].areaUnits;
  const allowed = (units ?? ["sqft"]).filter((u) => offered.includes(u));
  return allowed.length > 0 ? allowed : [offered[0]];
}

/** Whether listings of this category can be posted in the market. */
export function isMarketCategory(id: MarketId, category: ListingCategory): boolean {
  return MARKETS[id].categories.includes(category);
}

/** Whether a listing or requirement field is offered in the market. */
export function isMarketField(id: MarketId, key: string): boolean {
  return !MARKETS[id].hiddenFieldKeys.includes(key);
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

/** An `Intl.DateTimeFormat` in the market's locale ("en-IN" → "24 Nov 2026", "en-US" → "Nov 24, 2026"), cached by options so
 * module-level helpers can ask for it per call instead of fixing the locale at import. */
export function marketDateFormatter(id: MarketId, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${id}|${JSON.stringify(options)}`;
  let fmt = dateFormatters.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(MARKETS[id].locale, options);
    dateFormatters.set(key, fmt);
  }
  return fmt;
}
