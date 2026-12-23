import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, BackHandler, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type ScrollViewInstance, type ViewInstance } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useFocusEffect, useRouter } from "expo-router";
import { PHOTO_LIMITS } from "@bhavano/types/photoLimits";
import { audienceFor } from "@bhavano/types/audience";
import { featuredBenefits } from "@bhavano/types/featuredBenefits";
import { goLiveTimeText } from "@bhavano/types/goLive";
import * as ImagePicker from "expo-image-picker";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import type {
  BoostPlanSelection,
  City,
  CreatedVideoInput,
  ListingCategory,
  ListingDetailDto,
  ReverseGeocodeResultDto,
  SellerType,
  TransactionType,
} from "@bhavano/types";
import { buildDisplayBoostPricing, defaultBoostDuration, offeredBoostDurations } from "@bhavano/types/boostPricing";
import {
  fromBrokerDefault,
  hasFromBrokerField,
  POSTED_BY_FORM_LABEL,
  POSTED_BY_FORM_OPTIONS,
  sellerTypeFromBroker,
} from "@bhavano/types/sellerType";
import type { BoostPriceSettings } from "@bhavano/types/boostPricing";
import type { BoostEffectivenessDto } from "@bhavano/types/boostEffectiveness";
import type { InstantAlertsPriceSettings } from "@bhavano/types/instantAlertsPricing";
import {
  brokerageFeeNote,
  CATEGORY_FIELD_CONFIG,
  categoryFieldsFor,
  defaultAttributesFor as unansweredAttributesFor,
  fieldIsVisible,
  groupFieldsBySection,
  groupSectionFields,
  listingCompleteness,
  pruneHiddenAttributes,
  SECTION_LABELS,
  SECTION_ORDER,
  type FieldSection,
  sectionOrderFor,
} from "@bhavano/types/categoryFields";
import { marketPostCategoryGroups, marketPostCategories } from "@bhavano/types/postCategories";
import {
  AREA_NAME_MAX_LENGTH,
  clampPrice,
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
} from "@bhavano/types/listingLimits";
import { listingPriceIssue } from "@bhavano/types/priceBounds";
import { allowsPerUnitPrice, postableTransactionTypes } from "@bhavano/types/postingRules";
import { getPriceQualifierOptions, PRICE_ON_REQUEST_CATEGORIES, showsAnnualRate } from "@bhavano/types/priceQualifiers";
import { AREA_UNIT_LABELS, areaUnitShortLabel, formatArea, type AreaUnit } from "@bhavano/types/areaUnit";
import { MAX_VIDEO_BYTES, resolveVideoEntitlement } from "@bhavano/types/videoLimits";
import { runWithConcurrency } from "@bhavano/types/concurrencyPool";
import { useAppTheme } from "../../theme/ThemeContext";
import { tokenKey, useHomeSheets } from "../../context/HomeSheetsProvider";
import { Icon, isIconName, type IconName } from "../Icon";
import { useQueryClient } from "@tanstack/react-query";
import { AlertChannelPicker, type AlertChannelChoice } from "./AlertChannelPicker";
import { saveAlertPreferences } from "../../lib/bffClient";
import { withPrimaryChannel, type OwnerAlertPreferenceDto } from "@bhavano/types/ownerAlerts";
import { CompletenessMeter } from "./CompletenessMeter";
import {
  fetchLastListingDetails,
  BffError,
  createListing,
  savePreviewListing,
  fetchAiGenerateUsage,
  fetchAiWriterAvailability,
  fetchPlanPricing,
  fetchSeekerContactSettings,
  friendlyErrorMessage,
  generateListingCopy,
  updateListing,
  uploadPhoto,
  uploadVideo,
} from "../../lib/bffClient";
import { INDIAN_LANGUAGE_LABELS, INDIAN_LANGUAGES, type AiGenerateUsageDto, type IndianLanguage } from "@bhavano/types/listingCopyAssist";
import { getAnalyticsSessionId, recordAppPageView } from "../../lib/analyticsSession";
import { detailsPartOfTarget, issueCountForFields, postDetailsIssues, previewButtonLabel } from "@bhavano/types/postDetailsIssues";
import { reuseAttributes, type LastListingDetailsDto } from "@bhavano/types/listingReuse";
import { pinSettledDetail, recordPinMove, type PinTrack } from "@bhavano/types/pinTrack";
import { postFieldEventPath, type PinSetMethod, type PostFieldEvent } from "@bhavano/types/postFieldEvents";
import { GUIDED_SUMMARY, NEW_GUIDED_PROGRESS, type GuidedProgress } from "@bhavano/types/guidedPost";
import { optionalPostQuestions, questionForTarget, requiredPostQuestions } from "@bhavano/types/postQuestions";
import { suggestListingTitle } from "@bhavano/types/listingTitleSuggestion";
import { suggestListingDescription } from "@bhavano/types/listingDescriptionSuggestion";
import { appPostFormLabel, fetchPostForm, rememberedPostForm, type AppPostForm } from "../../lib/postForm";
import { checkPickedPhoto, PhotoUploadError } from "../../lib/pickedPhoto";
import { logPostAdSuccess, logPostError, logPostLoginRequired, logPostStepView } from "../../lib/firebaseAnalytics";
import {
  clearPostAdDraft,
  loadPostAdDraft,
  markPostAdDraftLeft,
  savePostAdDraft,
  type PostAdDraft,
} from "../../lib/postAdDraft";
import { startBoostCheckout } from "../../lib/boostCheckout";
import { startListingPublishCheckout } from "../../lib/listingPublishCheckout";
import { listingPublishCheckoutTotalRupees, listingPublishRequiresCheckout } from "@bhavano/types/listingPublishPricing";
import { appleBoostTierFor, appleFeeAndBoostProductId } from "@bhavano/types/appleProducts";
import { platformFeeApplies } from "@bhavano/types/platformFeePricing";
import type { PlatformFeeSettings } from "@bhavano/types/platformFeePricing";
import { fetchListingById, fetchMyListing, releasePostedConfirmation } from "../../lib/bffClient";
import { BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
import { LocationSpotPicker } from "./LocationSpotPicker";
import { GuidedPostFlow } from "./GuidedPostFlow";
import { ErrorBoundary } from "../ErrorBoundary";
import { ScreenHeader } from "./ScreenHeader";
import { ACTIVE_PROMO_CODE } from "@bhavano/types/promoCode";
import { BoostBundleCard } from "./BoostBundleCard";
import { BoostPlanSelector } from "./BoostPlanSelector";
import { BoostRecoveryDialog } from "./BoostRecoveryDialog";
import { ListingPreviewCard } from "./ListingPreviewCard";
import { OwnerWhatsAppShare } from "./OwnerWhatsAppShare";
import { PostFeedbackForm } from "./PostFeedbackForm";
import { PerUnitTotalHint, PriceWordsHint } from "./PriceWithWords";
import { iosPurchases } from "../../lib/iosPurchasesClient";
import type { IosPurchaseRequest } from "../../lib/iosPurchases";
import { IosBoostSheet } from "./IosPurchaseSheets";
import { useMarket } from "../../lib/market";
import { useSchoolLists } from "../../lib/useSchoolLists";
import { SchoolSection } from "./SchoolSection";
import { formatMoney, marketAreaUnits, type MarketId, entitlementFor } from "@bhavano/types/market";
import { AnnualRateInput } from "./AnnualRateInput";

type FieldConfig = (typeof CATEGORY_FIELD_CONFIG)[ListingCategory][number];

type SavedDraft = NonNullable<Awaited<ReturnType<typeof loadPostAdDraft>>>;

/** Same red as the website's RequiredLabel (`#b3413a`) — a mandatory field's label here used to
 * end in a plain, same-color " *", which read as part of the word rather than a requirement
 * marker the way the website's colored one does. */
function RequiredMark() {
  return <Text style={{ color: "#b3413a" }}> *</Text>;
}

/** "Required" in words (not just the asterisk) on the big blocks, turning into a green tick once satisfied: photos, title and
 * description were most of the Preview taps that got blocked. Same idea as the website's RequiredPill. */
function RequiredPill({ done, text = "Required" }: { done?: boolean; text?: string }) {
  return done ? (
    <Text style={{ color: "#2f7d4f", fontWeight: "700", fontSize: 12 }}>  ✓ Added</Text>
  ) : (
    <Text style={{ color: "#b3413a", fontWeight: "700", fontSize: 12 }}>  {text}</Text>
  );
}

/** "saved today" / "saved yesterday" / "saved 3 days ago" (drafts expire after 7 days). */
function draftAgeLabel(savedAt: number): string {
  const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((startOfDay(Date.now()) - startOfDay(savedAt)) / 86_400_000);
  return days <= 0 ? "saved today" : days === 1 ? "saved yesterday" : `saved ${days} days ago`;
}

/** Short two- or three-option fields stay inline as a segmented control — seeing every choice at
 * once is worth the row it costs. Anything longer (facing has eight) wraps chips over three rows
 * and pushes the rest of the form off screen, so it collapses to a single row that opens a picker
 * sheet instead. */
function isSegmented(field: FieldConfig): boolean {
  return (
    field.type === "select" &&
    !!field.options &&
    field.options.length <= 3 &&
    field.options.every((o) => o.label.length <= 12)
  );
}

/** Small whole numbers get a stepper rather than a keyboard: no keypad, no way to type "abc" or
 * a negative, and the value is visible without tapping in.
 *
 * Two ways in. `stepper: true` in the shared field config is the explicit one, and covers
 * bedrooms and bathrooms — which the naming rule below misses, since neither ends in "Count"
 * despite being exactly the same kind of question. The suffix rule stays for the furnishing and
 * amenity counts, which are numerous and would be tedious to flag one by one. */
function isCounter(field: FieldConfig): boolean {
  return field.type === "number" && (field.stepper === true || field.key.endsWith("Count"));
}

/** Upper bound from the field's own `maxDigits` (the config already carries it), defaulting to two
 * digits: nobody lists 100 balconies, and an unbounded field invites a typo that ships. */
function maxCountFor(field: FieldConfig): number {
  return 10 ** (field.maxDigits ?? 2) - 1;
}

/** Optional counters start at 0 and yes/no toggles at "no", so the form opens in a stated state
 * instead of a page of blanks the seller must confirm one by one. Required counters (bedrooms,
 * bathrooms) are `startsBlank`, so they are asked for. Only fields the seller
 * has not touched are seeded — selectCategory clears attributes first, so this never overwrites. */
function defaultAttributesFor(category: ListingCategory, marketId: MarketId): Record<string, string | string[]> {
  const defaults: Record<string, string | string[]> = {};
  for (const field of categoryFieldsFor(category, marketId)) {
    // Not a counter whose minimum is above 0 (total floors): a seeded "0" is below it, and the BFF
    // rejected every post that left it untouched. Those start blank instead.
    if (isCounter(field)) {
      if ((field.min ?? 0) === 0 && !field.startsBlank) defaults[field.key] = "0";
    }
    // Multi-selects open on their first option (Family, for preferred tenant type) rather than
    // empty — the common answer, and it stops a required multi-select blocking submission before
    // the seller has looked at it. Still fully deselectable.
    // Outside India only a required one is seeded: an unasked "Cats allowed" would state something the seller never said.
    else if (field.type === "multi-select" && field.options?.[0]) {
      if (marketId === "in" || field.required) defaults[field.key] = [field.options[0].value];
    }
    // Not "Posted by Broker / Agent": a preset "No" would label every agent's listing "Owner".
    // It starts from the account's answer instead (fromBrokerDefault), or blank.
    else if (field.key !== "fromBroker" && field.options?.some((o) => o.value === "no") && field.options.length === 2) {
      defaults[field.key] = "no";
    }
  }
  return defaults;
}

/** Keyboards can be bypassed — paste, autofill, and hardware keyboards all reach a number-pad
 * field — so digits are enforced on the value, not just requested via keyboardType. Mirrors the
 * web wizard's sanitizeWholeNumber + clampDigits. */
function digitsOnly(value: string): string {
  return value.replace(/[^0-9]/g, "");
}

/** Truncates to the field's own `maxDigits`, so a percent field can't take a third digit. */
function clampDigits(value: string, maxDigits: number | undefined): string {
  return maxDigits === undefined ? value : value.slice(0, maxDigits);
}

/** Unlike every other numeric field here (counts, prices — always whole numbers), an area value
 * is routinely a decimal ("2.5 acres") — keeps digits and at most one decimal point. */
function sanitizeAreaInput(value: string): string {
  const cleaned = value.replace(/[^0-9.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot === -1) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "");
}

/** A `decimal` number field (brokerage %): an area-style decimal cut to 2 places, the shape the
 * BFF accepts. */
function sanitizePercentInput(value: string): string {
  const [whole, fraction] = sanitizeAreaInput(value).split(".");
  return fraction === undefined ? whole : `${whole}.${fraction.slice(0, 2)}`;
}

/** A price is what the listing is for; 0 or blank is not a listing — except for pg/coworking,
 * where "Contact for price" (0) is a legitimate posting, see PRICE_ON_REQUEST_CATEGORIES's own
 * doc comment. Kept as its own predicate so the Review gate and the inline message can never
 * disagree about what counts as valid. */
function priceIsValid(price: string, category: ListingCategory | null): boolean {
  return Number(price) > 0 || (category !== null && PRICE_ON_REQUEST_CATEGORIES.has(category));
}

/** Wide enough for any realistic rupee amount, narrow enough that a stuck key can't produce a
 * number the BFF then has to reject. */

const MAX_PHOTOS = 6;
// Matches MIN_PHOTOS in packages/types/src/photoLimits.ts — enforced again server-side
// (ListingsService.create), so this is a pre-submit UX check, not the only gate.
const MIN_PHOTOS = 3;
const ALLOWED_VIDEO_MIME_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/3gpp", "video/x-matroska"];

interface SelectedVideo {
  uri: string;
  /** Read from the picker's own asset metadata — RN has no client-side ffprobe equivalent, but
   * unlike the website's browser-`<video>` trick this is never `undefined` in practice; still
   * only a courtesy check either way, since the server verifies via ffprobe regardless. */
  durationSec?: number;
}

const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  sell: "Sell",
  buy: "Buy",
  rent: "Rent out",
  lease: "Lease out",
};

/** The parts of the ad a seller may want to change from Preview, as on the website. "details" is everything else. */
const PREVIEW_EDIT_TARGETS = [
  { target: "photos", label: "Photos" },
  { target: "location", label: "Location" },
  { target: "price", label: "Price" },
  { target: "details", label: "Details" },
  { target: "title", label: "Title" },
  { target: "description", label: "Description" },
] as const;

type PreviewEditTarget = (typeof PREVIEW_EDIT_TARGETS)[number]["target"] | "owner_type";

type Step = "category" | "transactionType" | "details" | "review" | "offer" | "success";

/** The first screen asks what the seller wants to do, then what they are listing. The old separate
 * "transactionType" step is gone (a draft saved on it resumes on this screen); it stays in the Step type only
 * so old drafts and funnel rows are still understood. "buy" is never postable. */
const INTENT_OPTIONS: TransactionType[] = ["sell", "rent", "lease"];

// Mirrors web PostAdWizard.tsx's own STEP_SYNTHETIC_PATH — kept in sync by hand, same as every
// other web/mobile pair of these constants in this app.
const STEP_SYNTHETIC_PATH: Record<Step, string | null> = {
  category: "/post/category",
  transactionType: "/post/transaction-type",
  details: "/post/details",
  review: "/post/preview",
  offer: "/post/offer",
  success: null,
};

/** The Post ad button's status text while `pending` — see docs/plans/posting-speed-and-progress.md.
 * Only ever says something about the photo / video upload, the one slow part worth watching. Null before the
 * first progress update (validating the session) and once everything is uploaded and the listing is being
 * created, where the button keeps its normal label instead of a vague "Posting…". */
function postAdButtonProgressText(
  progress: { phase: "photos" | "video" | "creating"; current: number; total: number; fraction?: number } | null,
): string | null {
  if (!progress) return null;
  if (progress.phase === "photos") return `Uploading photo ${progress.current} of ${progress.total}…`;
  if (progress.phase === "video") {
    const pct = progress.fraction !== undefined ? ` ${Math.round(progress.fraction * 100)}%` : "";
    return progress.total > 1 ? `Uploading video ${progress.current} of ${progress.total}…${pct}` : `Uploading video…${pct}`;
  }
  return null;
}

export function PostAdWizard({
  cities,
  defaultCityId,
  accessToken,
  entry = "bottom_tab",
  forcedForm = null,
}: {
  cities: City[];
  defaultCityId?: string;
  /** Undefined for a logged-out visitor, who now gets the whole form — see `onSubmit`, matching
   * the website's own PostAdWizard. */
  accessToken?: string;
  /** Which on-site control sent this visitor here — see
   * docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md. Threaded into every step's
   * analytics event, same as web's own `entry` prop. */
  entry?: string;
  /** From a `?form=` link, for testing; otherwise the install's share of the rollout decides. */
  forcedForm?: AppPostForm | null;
}) {
  const market = useMarket();
  const { colors } = useAppTheme();
  // Admin has seeker contact on: the Featured list then says Featured owners see interested people's numbers. Off until the lookup says otherwise.
  const [leadContactOn, setLeadContactOn] = useState(false);
  useEffect(() => {
    let alive = true;
    fetchSeekerContactSettings()
      .then((s) => alive && setLeadContactOn(s.enabled))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const { requireLogin, ensureVerifiedPhone, profile } = useHomeSheets();
  const router = useRouter();
  const [listingId, setListingId] = useState(() => Crypto.randomUUID());
  // Files already stored for this id, so the save on Preview and the Post that follows upload each one once.
  const uploadedPhotosRef = useRef(new Map<string, { photoNo: number; hash: string; ext: string }>());
  const uploadedVideosRef = useRef(new Map<string, CreatedVideoInput>());
  // The save made on reaching Preview runs behind the screen; Post waits for it so the two never overlap.
  const previewSaveRef = useRef<Promise<void>>(Promise.resolve());
  const [savedAtPreview, setSavedAtPreview] = useState(false);

  // Same rule as the website's /post/page.tsx: at wizard time the listing doesn't exist yet to be
  // boosted, so only an active Agent Pro subscription can elevate the tier — falls back to the
  // default (unelevated) tier for a logged-out visitor exactly like the website does.
  const videoEntitlement = useMemo(
    () => entitlementFor(market.paymentsEnabled, resolveVideoEntitlement(profile ?? { agentProUntil: null })),
    [profile, market.paymentsEnabled],
  );

  const [step, setStep] = useState<Step>("category");
  // Guided questions or the three-part form (docs/plans/mobile-guided-posting.md). Read while the seller is choosing what to post, then
  // fixed, so nobody waits for the answer and the form never changes midway. No answer means the three-part form.
  const nextFormRef = useRef<AppPostForm>(forcedForm ?? "full");
  const formRef = useRef<AppPostForm | null>(null);
  const [form, setForm] = useState<AppPostForm | null>(null);
  function fixForm(): AppPostForm {
    if (!formRef.current) {
      formRef.current = nextFormRef.current;
      setForm(formRef.current);
    }
    return formRef.current;
  }
  const [guided, setGuided] = useState<GuidedProgress>(NEW_GUIDED_PROGRESS);
  /** A "Change" link on Preview led to one guided question; finishing it goes straight back. */
  const [guidedBackToPreview, setGuidedBackToPreview] = useState(false);
  useEffect(() => {
    if (step !== "details") setGuidedBackToPreview(false);
  }, [step]);
  const guidedActive = form === "guided" && !guided.fullForm;
  // The "details" step mounts everything at once — city picker, the whole grouped attribute
  // grid, price fields, photo/video pickers — commonly 30+ native views in a single Fabric
  // commit. On Android that has crashed with "IllegalStateException: addViewAt: Failed to
  // insert view [...] into parent [...] at index N", a different index each time (a race, not a
  // fixed bug in one view), which is the known signature of Android's Fabric child-index
  // bookkeeping losing a race against a very large batch of view insertions landing together.
  // Rendering the step's container in one commit and its actual content one tick later — into an
  // already-settled parent, exactly like LocationMapPicker's own deferred MapView mount below —
  // splits that one huge batch into two much smaller ones.
  const [detailsReady, setDetailsReady] = useState(false);
  useEffect(() => {
    if (step !== "details") {
      setDetailsReady(false);
      return;
    }
    // requestAnimationFrame, not a bare state update: a plain setState here can still flush in
    // the same native frame as the commit that triggered this effect, since nothing forces
    // Android's Choreographer to actually process a frame boundary in between — which is
    // exactly why this alone didn't stop the crash the first time. rAF hands control back to
    // the native event loop before the callback runs, guaranteeing the small first commit
    // (stepper + placeholder) genuinely finishes as its own frame before the big one starts.
    const raf = requestAnimationFrame(() => setDetailsReady(true));
    return () => cancelAnimationFrame(raf);
  }, [step]);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Mirrors the web wizard's StepTracker — scroll reset, a `post_step_view` Firebase event, and a
  // synthetic PageView for every step (not just Preview, as before this doc), which keeps the
  // route at /post so SoftNavAppPageViews never sees any of it. `entry` rides along on every one,
  // same reasoning as web's own StepTracker. `/post/success` is NOT written from here —
  // createListing sends this session's id, and the BFF records it itself once the listing
  // actually goes live, which survives a dropped request that a fire-and-forget call from here
  // would not. See docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    void logPostStepView({ step, entry });
    const path = STEP_SYNTHETIC_PATH[step];
    // Not known yet on the first look at the category step; the funnel reads a session's form from its Details step.
    const formPart = formRef.current ? `&form=${appPostFormLabel(formRef.current, forcedForm !== null)}` : "";
    // `loggedIn` rides along too — mirrors web StepTracker's own addition. Approximated from the
    // `accessToken` prop rather than re-reading SecureStore, same as every other `loggedIn` check
    // in this component.
    if (path) void recordAppPageView(`${path}?from=${encodeURIComponent(entry)}&loggedIn=${accessToken ? 1 : 0}${formPart}${forcedForm === null ? "&map=move" : ""}`);
  }, [step, entry, accessToken, forcedForm]);
  const [category, setCategory] = useState<ListingCategory | null>(null);
  const [transactionType, setTransactionType] = useState<TransactionType | null>(null);

  const [cityId, setCityId] = useState(defaultCityId ?? cities[0]?.id ?? "");
  const optionSheetRef = useRef<BottomSheetModal>(null);
  const [openField, setOpenField] = useState<FieldConfig | null>(null);
  /** Cities the map pin resolved that aren't in the `cities` prop. Kept separate rather than
   * copying the prop into state, so a later prop update can't be silently shadowed. */
  const [pinResolvedCities, setPinResolvedCities] = useState<City[]>([]);
  const [pinLookupNote, setPinLookupNote] = useState<string | null>(null);
  // The pin landed outside every city we list: the seller then picks the nearest city (the area still
  // comes from the pin, never typed).
  const [pinNoCity, setPinNoCity] = useState(false);
  const [pinLookingUp, setPinLookingUp] = useState(false);
  /** The pin is set, but its city and area could not be looked up. */
  const [pinLookupFailed, setPinLookupFailed] = useState(false);
  /** Set by a pin the seller just placed: a restored pin looked up again, or a retry, is not a move. */
  const pinPlacedRef = useRef(false);
  const pinTrackRef = useRef<PinTrack | null>(null);
  const cityOptions = useMemo(
    () => [...cities, ...pinResolvedCities.filter((p) => !cities.some((c) => c.id === p.id))],
    [cities, pinResolvedCities],
  );
  const [price, setPrice] = useState("");
  const [priceQualifier, setPriceQualifier] = useState("");
  // "Whole price vs price per unit" — see web's identical toggle in PostAdWizard.tsx for the
  // full reasoning. Only offered for a sell/lease listing whose category has an area field.
  const [priceMode, setPriceMode] = useState<"total" | "perUnit">("total");
  /** What the seller, a draft or the AI writer put in the title box. In the guided questions the box shows a title written from the answers
   * until there is one (`suggestedTitle`, below). */
  const [ownTitle, setOwnTitle] = useState("");
  const [titleIsOwn, setTitleIsOwn] = useState(false);
  /** Set the title from code. Empty hands the box back to the suggestion. */
  function setTitle(value: string) {
    setOwnTitle(value);
    setTitleIsOwn(value.trim() !== "");
  }
  /** Typed, even when emptied: clearing the box to write a new title must not bring the suggestion back. */
  function typeTitle(value: string) {
    setOwnTitle(value.slice(0, TITLE_MAX_LENGTH));
    setTitleIsOwn(true);
  }
  const [areaQuery, setAreaQuery] = useState("");
  const [areaId, setAreaId] = useState<string | null>(null);
  // Other names Google gave for the pin; one tap swaps a wrong guess. Cleared on manual edits.
  const [areaAlternatives, setAreaAlternatives] = useState<string[]>([]);
  /** Works like the title: the seller's own text, or one written around what they said they love about the place (`sellerNote`). */
  const [ownDescription, setOwnDescription] = useState("");
  const [descriptionIsOwn, setDescriptionIsOwn] = useState(false);
  const [sellerNote, setSellerNote] = useState("");
  function setDescription(value: string) {
    setOwnDescription(value);
    setDescriptionIsOwn(value.trim() !== "");
  }
  function typeDescription(value: string) {
    setOwnDescription(value.slice(0, DESCRIPTION_MAX_LENGTH));
    setDescriptionIsOwn(true);
  }
  // AI "Generate" assist for title/description — see docs/plans/ai-listing-copy-assist.md.
  const [generatingTitle, setGeneratingTitle] = useState(false);
  const [generatingDescription, setGeneratingDescription] = useState(false);
  const [aiGenerateError, setAiGenerateError] = useState<string | null>(null);
  // This step's own choice, not secondLanguageChoice below (the Featured-regenerate banner's own
  // picker) — that one is additive (English + a toggle to a second version); this one *replaces*
  // English and applies to both Title and Description, read fresh on every Generate tap.
  const [generationLanguage, setGenerationLanguage] = useState<IndianLanguage | "">("");
  const [generationLanguagePickerOpen, setGenerationLanguagePickerOpen] = useState(false);
  // See web's identical state for the full reasoning — shown next to the language picker so a
  // seller knows their daily cap before hitting it.
  const [aiUsage, setAiUsage] = useState<AiGenerateUsageDto | null>(null);
  // Nothing about the AI writer is shown until the server says it has one.
  const [aiWriterAvailable, setAiWriterAvailable] = useState(false);
  const [secondLanguageChoice, setSecondLanguageChoice] = useState<IndianLanguage | "">("");
  const [secondLanguageDescription, setSecondLanguageDescription] = useState<string | null>(null);
  const [activeDescriptionLang, setActiveDescriptionLang] = useState<"en" | IndianLanguage>("en");
  const [showRegenerateBanner, setShowRegenerateBanner] = useState(false);
  const [regeneratedDescriptionReady, setRegeneratedDescriptionReady] = useState(false);
  const [regenerateApplying, setRegenerateApplying] = useState(false);
  const [regenerateApplied, setRegenerateApplied] = useState(false);
  const [languagePickerOpen, setLanguagePickerOpen] = useState(false);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  // string[] for multi-select fields (preferredTenantTypes); the attributes column is JSONB and
  // typed Record<string, unknown> on the wire, so an array round-trips as-is.
  const [attributes, setAttributes] = useState<Record<string, string | string[]>>({});
  // Asked only while the profile has no answer and this listing's own "Posted by Broker / Agent"
  // field is blank. Once the profile has an answer, that field is pre-selected from it instead.
  const [postedAs, setPostedAs] = useState<SellerType | null>(null);
  const [sellerTypeMissing, setSellerTypeMissing] = useState(false);
  const categoryHasPostedBy = !!category && hasFromBrokerField(category);
  const askSellerType = !profile?.sellerType && !categoryHasPostedBy;
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  // Only for someone who had the guided questions (and may have moved to the full form since): the three-part form asks for both texts.
  const suggestion = {
    category,
    transactionType,
    attributes,
    area: areaQuery,
    // The form starts on the city being browsed. The guided ad names no city before the pin gives one.
    city: pin ? (cityOptions.find((c) => c.id === cityId)?.name ?? "") : "",
    marketId: market.id,
  };
  const suggestedTitle = form === "guided" ? suggestListingTitle(suggestion) : null;
  const title = titleIsOwn ? ownTitle : (suggestedTitle ?? "");
  const suggestedDescription = form === "guided" ? suggestListingDescription({ note: sellerNote, ...suggestion }) : null;
  const description = descriptionIsOwn ? ownDescription : (suggestedDescription?.slice(0, DESCRIPTION_MAX_LENGTH) ?? "");
  const [videos, setVideos] = useState<SelectedVideo[]>([]);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Drives the submit button's status text during the upload sequence — see
  // docs/plans/posting-speed-and-progress.md. `fraction` is only ever set for the video phase
  // (byte-level progress needs the direct-XHR path video already uses; photos only report which
  // one is in flight, not bytes).
  const [uploadProgress, setUploadProgress] = useState<{
    phase: "photos" | "video" | "creating";
    current: number;
    total: number;
    fraction?: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Messages about the photos just picked (too many, wrong format, too big). Deliberately NOT the
  // wizard's shared `error`: that one is also what the Preview screen prints above the Post button,
  // so a photo-limit note left there read as a problem with the ad being posted, and nothing
  // cleared it after the seller removed photos to get back under the limit. This one is shown only
  // beside the photo picker, and cleared by anything that changes the photos.
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  // 1-based photoNo values the server flagged as already in use elsewhere — see web's identical
  // state for why this is cleared on any photo list mutation.
  const [duplicatePhotoNos, setDuplicatePhotoNos] = useState<number[]>([]);
  const [createdListing, setCreatedListing] = useState<ListingDetailDto | null>(null);
  // Captured from onSubmit's own resolved token (accessToken prop, or the SecureStore fallback
  // right after a just-completed login) rather than reusing the prop directly — the two can be
  // momentarily out of sync immediately after requireLogin's onSuccess re-runs onSubmit, and
  // BoostBundleCard needs a token that's definitely valid the instant the success step appears.
  const [postAccessToken, setPostAccessToken] = useState<string | undefined>(accessToken);
  // Android only — see BoostBundleCard's own comment for why Android gets one combined card
  // instead of iOS's redirect-to-website buttons below, which have nothing to activate in-app.
  const [bundleActivating, setBundleActivating] = useState(false);
  // Featured is confirmed by a payment webhook a few seconds after the buyer pays, so the ad held
  // here still says "not boosted" at that moment. While the banner is up and the ad is not yet seen
  // as boosted, the effect below re-reads it until it is (or gives up after ~25 s).
  const [featuredPending, setFeaturedPending] = useState(false);
  // Phones stack the confirmation (preview, then Featured picker); tablets put them side by side.
  const { width: windowWidth } = useWindowDimensions();
  const confirmationSideBySide = windowWidth >= 700;
  // iOS only — fetched for display alongside the redirect-to-website buttons below so their
  // price shows up front, matching the desktop success screen and Android's BoostBundleCard.
  // Read-only preview call, no checkout: Apple's Guideline 3.1.1 (see the buttons' own comment)
  // is about processing a paid transaction in-app, not about showing what something costs before
  // sending the buyer to the website to actually pay.
  const [iosBoostOpen, setIosBoostOpen] = useState(false);
  const [iosBoostDone, setIosBoostDone] = useState(false);
  // Public, no-login-required settings (GET /plans/pricing) — read as soon as the wizard mounts,
  // not gated on being logged in, since the Preview-step selector below has to work before the
  // "Post ad" tap that's this wizard's usual, deliberate point of first asking for an account
  // (see onSubmit's own comment). previewBoostPricing (used everywhere else pricing is shown) is
  // AuthGuard-protected and would force a premature login — see
  // docs/plans/boost-instant-alerts-preview-selector.md.
  const [planPricingSettings, setPlanPricingSettings] = useState<{
    boost: BoostPriceSettings;
    instantAlerts: InstantAlertsPriceSettings;
    platformFee: PlatformFeeSettings;
    activeDiscountPercent: number | null;
    boostEffectiveness: BoostEffectivenessDto | null;
  } | null>(null);
  const [publishCheckoutError, setPublishCheckoutError] = useState<string | null>(null);
  // A boost/instant-alerts choice made ahead of time on the review step — null means the
  // advertiser explicitly skipped it (see selectCategory's pre-fill and BoostPlanSelector's own
  // "Skip" affordance). Read through `boostIntent` below.
  const [selectedBoostPlan, setSelectedBoostPlan] = useState<BoostPlanSelection | null>(null);
  /** The seller has made their own Featured choice (another duration, or skipped). Until then Preview starts at Featured
   * 15 days, as on the website (owner's decision, 2026-12-05; docs/plans/consolidate-fee-and-featured-placement.md). */
  const featuredChoiceMadeRef = useRef(false);
  function chooseBoostPlan(plan: BoostPlanSelection | null) {
    featuredChoiceMadeRef.current = true;
    setSelectedBoostPlan(plan);
  }
  // Shown by BoostPlanSelector's onSkipAttempt the moment Skip is tapped, before the skip is
  // actually committed — see BoostRecoveryDialog.tsx. selectedBoostPlan is untouched while this is
  // open; Cancel is the deferred commit, Apply Feature just closes with the selection intact.
  const [showBoostRecovery, setShowBoostRecovery] = useState(false);
  const [boostCheckoutPending, setBoostCheckoutPending] = useState(false);
  // null until a checkout attempt (auto-fired right after posting, or a manual retry) resolves.
  // Drives the narrow "Finish boosting this listing" retry prompt on the success step — see that
  // block's own comment for why this can't just reuse BoostBundleCard's `bundleActivating`.
  const [boostCheckoutOutcome, setBoostCheckoutOutcome] = useState<"succeeded" | "failed" | null>(null);
  const boostAutoFiredRef = useRef(false);
  /** The ad whose fee and Featured were bought together here, so a retry never charges for either again. */
  const paidTogetherRef = useRef<string | null>(null);
  // Draft autosave (lib/postAdDraft.ts): nothing is saved until the restore attempt has run, so
  // an empty first render can't overwrite a saved draft; and nothing after the listing exists.
  const draftSavingRef = useRef(false);
  const userStartedRef = useRef(false);
  const [draftRestored, setDraftRestored] = useState(false);
  // A draft from an earlier visit waits on the category step until the seller chooses to continue
  // it or start a new ad — resuming it unasked dropped people mid-form without realising why.
  const [offeredDraft, setOfferedDraft] = useState<SavedDraft | null>(null);

  function applyDraft(draft: PostAdDraft) {
    const savedCity = draft.city;
    if (savedCity && !cities.some((c) => c.id === savedCity.id)) {
      setPinResolvedCities((prev) => (prev.some((c) => c.id === savedCity.id) ? prev : [...prev, savedCity]));
    }
    setCategory(draft.category);
    setTransactionType(draft.transactionType);
    setPrice(draft.price);
    setPriceQualifier(draft.priceQualifier);
    setPriceMode(draft.priceMode);
    setTitle(draft.title);
    if (draft.cityId) setCityId(draft.cityId);
    setAreaQuery(draft.areaQuery);
    setAreaId(draft.areaId);
    setDescription(draft.description ?? "");
    setSellerNote(draft.sellerNote ?? "");
    setGuided({ ...NEW_GUIDED_PROGRESS, ...draft.guided });
    setPin(draft.pin);
    setAttributes(draft.attributes);
    setPhotoUris(draft.photoUris);
    // A draft with no id predates this form and carries a Featured default its seller may never have seen. One that was on
    // Preview holds the seller's own choice there, a skip included, so the 15-day default does not come back over it.
    featuredChoiceMadeRef.current = !!draft.listingId && draft.step === "review";
    setSelectedBoostPlan(draft.listingId ? draft.selectedBoostPlan : null);
    if (draft.listingId) setListingId(draft.listingId);
    // The preview is only shown after the account check in onPreview, so resume one step back.
    if (draft.step === "details" || draft.step === "review") fixForm();
    setStep(draft.step === "review" ? "details" : draft.step === "transactionType" ? "category" : draft.step);
  }

  // Releases the held-back "your ad is posted" message once the live screen is reached (Featured
  // paid, skipped or the payment sheet closed). Once per created ad; the server also sends it
  // after a delay if this is never reached.
  const releasedConfirmationFor = useRef<string | null>(null);
  useEffect(() => {
    const token = accessToken ?? postAccessToken;
    if (step !== "success" || !createdListing || !token) return;
    if (releasedConfirmationFor.current === createdListing.id) return;
    releasedConfirmationFor.current = createdListing.id;
    void releasePostedConfirmation(token, createdListing.id).catch(() => undefined);
  }, [step, createdListing, accessToken, postAccessToken]);

  useEffect(() => {
    const token = accessToken ?? postAccessToken;
    if (!showRegenerateBanner || step !== "success" || !createdListing || !token || createdListing.isBoosted) {
      setFeaturedPending(false);
      return;
    }
    setFeaturedPending(true);
    let cancelled = false;
    let tries = 0;
    const timer = setInterval(async () => {
      tries += 1;
      const fresh = await fetchMyListing(token, createdListing.id).catch(() => null);
      if (cancelled) return;
      if (fresh?.isBoosted) {
        setCreatedListing(fresh);
        setFeaturedPending(false);
        clearInterval(timer);
      } else if (tries >= 10) {
        setFeaturedPending(false);
        clearInterval(timer);
      }
    }, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // Only the ad's id and boosted flag matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showRegenerateBanner, step, createdListing?.id, createdListing?.isBoosted]);

  useEffect(() => {
    let cancelled = false;
    let heard = false;
    if (!forcedForm) {
      void fetchPostForm()
        .then((next) => {
          heard = true;
          nextFormRef.current = next;
        })
        .catch(() => undefined);
    }
    // The last known form with the draft, so one picked up by itself opens the way it was left.
    void Promise.all([loadPostAdDraft(), rememberedPostForm()]).then(([saved, remembered]) => {
      if (cancelled) return;
      if (!forcedForm && !heard) nextFormRef.current = remembered;
      if (saved && !userStartedRef.current) {
        if (saved.resume) {
          applyDraft(saved.draft);
          setDraftRestored(true);
        } else {
          setOfferedDraft(saved);
        }
      }
      draftSavingRef.current = true;
    });
    return () => {
      cancelled = true;
    };
    // Runs once on mount; `cities` is only read to decide where a restored city goes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => markPostAdDraftLeft(), []);

  function continueOfferedDraft() {
    if (!offeredDraft) return;
    userStartedRef.current = true;
    applyDraft(offeredDraft.draft);
    setOfferedDraft(null);
  }

  /** Only one draft is kept, and the new ad's autosave would replace it anyway — cleared now so
   * its photos can't come back attached to the new ad. */
  function discardOfferedDraft() {
    if (!offeredDraft) return;
    setOfferedDraft(null);
    void clearPostAdDraft();
  }

  useEffect(() => {
    if (!draftSavingRef.current || !category || step === "success" || step === "offer") return;
    const timer = setTimeout(() => {
      if (!draftSavingRef.current) return;
      void savePostAdDraft({
        step,
        listingId,
        category,
        transactionType,
        price,
        priceQualifier,
        priceMode,
        title: titleIsOwn ? ownTitle : "",
        cityId,
        city: cityOptions.find((c) => c.id === cityId) ?? null,
        areaQuery,
        areaId,
        description: descriptionIsOwn ? ownDescription : "",
        sellerNote,
        guided: form === "guided" ? guided : undefined,
        pin,
        attributes,
        photoUris,
        selectedBoostPlan,
      });
      setDraftSavedAt(Date.now());
    }, 400);
    return () => clearTimeout(timer);
  }, [
    step,
    category,
    transactionType,
    price,
    priceQualifier,
    priceMode,
    ownTitle,
    titleIsOwn,
    cityId,
    cityOptions,
    areaQuery,
    areaId,
    ownDescription,
    descriptionIsOwn,
    sellerNote,
    guided,
    form,
    pin,
    attributes,
    photoUris,
    selectedBoostPlan,
    listingId,
  ]);

  /** A new ad needs a new id, or saving it would overwrite the one already saved. */
  function forgetSavedAd() {
    setListingId(Crypto.randomUUID());
    uploadedPhotosRef.current.clear();
    uploadedVideosRef.current.clear();
    setSavedAtPreview(false);
  }

  function startOver() {
    void clearPostAdDraft();
    forgetSavedAd();
    setDetailsPart(0);
    setPhotoUris([]);
    setCategory(null);
    setTransactionType(null);
    setPrice("");
    setPriceQualifier("");
    setPriceMode("total");
    setTitle("");
    setCityId(defaultCityId ?? cities[0]?.id ?? "");
    setAreaQuery("");
    setAreaId(null);
    setDescription("");
    setSellerNote("");
    setGuided(NEW_GUIDED_PROGRESS);
    setPin(null);
    setAttributes({});
    featuredChoiceMadeRef.current = false;
    setSelectedBoostPlan(null);
    setPinLookupNote(null);
    setError(null);
    setPhotoNotice(null);
    setDraftRestored(false);
    setStep("category");
  }

  useEffect(() => {
    let cancelled = false;
    fetchPlanPricing()
      .then((result) => {
        if (!cancelled) setPlanPricingSettings(result);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Asked again when the country changes: each one has its own server. If the question fails (an older
  // server), offer the writer; generating still answers with its own message.
  useEffect(() => {
    let cancelled = false;
    setAiWriterAvailable(false);
    fetchAiWriterAvailability()
      .then((result) => {
        if (!cancelled) setAiWriterAvailable(result.available);
      })
      .catch(() => {
        if (!cancelled) setAiWriterAvailable(true);
      });
    return () => {
      cancelled = true;
    };
  }, [market.id]);

  // Re-fetches on token too, not just once on reaching the step — see web's identical effect for
  // why (a seller usually isn't logged in yet here, so the first attempt comes back empty).
  useEffect(() => {
    const activeToken = accessToken ?? postAccessToken;
    if (step !== "details" || !activeToken) return;
    let cancelled = false;
    fetchAiGenerateUsage(activeToken)
      .then((usage) => {
        if (!cancelled) setAiUsage(usage);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [step, accessToken, postAccessToken]);

  const previewBoostDisplay = useMemo(() => {
    // No payments, no Featured offer anywhere in the flow.
    if (!market.paymentsEnabled || !category || !planPricingSettings) return null;
    // Only once the seller has actually entered a number — see web PostAdWizard's identical
    // comment on this same guard.
    const value = Number(price);
    const priceContext =
      transactionType && price && Number.isFinite(value) && value > 0 ? { transactionType, value } : undefined;
    return buildDisplayBoostPricing(
      category,
      planPricingSettings.boost,
      planPricingSettings.activeDiscountPercent,
      priceContext,
    );
  }, [category, planPricingSettings, transactionType, price, market.paymentsEnabled]);

  // Preview is the only screen that asks for money: the platform fee where there is one, and Featured as an optional
  // extra, pre-selected at 15 days since 2026-12-05. docs/plans/consolidate-fee-and-featured-placement.md
  // The iPhone sells Featured only where there is an App Store product for the category.
  const showBoostOnReview = !!previewBoostDisplay && !!category && (Platform.OS !== "ios" || !!appleBoostTierFor(category));
  const platformFeeDue = !!(
    category &&
    planPricingSettings &&
    !planPricingSettings.platformFee.allowLivePublishWithPendingPayment &&
    platformFeeApplies(category, planPricingSettings.platformFee)
  );
  const showPublishPanelOnReview = !!previewBoostDisplay && !!planPricingSettings && (showBoostOnReview || platformFeeDue);
  const boostIntent = showBoostOnReview ? selectedBoostPlan : null;

  // Featured starts selected at the default duration (15 days where offered) until the seller makes their own choice, except
  // where the market leaves it to them (`preselectFeatured`); when Admin → Plans requires Featured it is selected whatever happened before.
  useEffect(() => {
    if (!previewBoostDisplay || selectedBoostPlan) return;
    if ((featuredChoiceMadeRef.current || !market.preselectFeatured) && previewBoostDisplay.allowSkippingBoost !== false) return;
    const duration = defaultBoostDuration(offeredBoostDurations(previewBoostDisplay)) as BoostPlanSelection["duration"];
    setSelectedBoostPlan({ duration, includeInstantAlerts: true });
  }, [previewBoostDisplay, selectedBoostPlan, market.preselectFeatured]);

  const publishTotalRupees =
    showPublishPanelOnReview && category && planPricingSettings && !planPricingSettings.platformFee.allowLivePublishWithPendingPayment
      ? listingPublishCheckoutTotalRupees(category, planPricingSettings.platformFee, previewBoostDisplay, boostIntent)
      : 0;

  // BoostPlanSelector's onSkipAttempt — makes the case before the skip is committed, not after.
  function handleBoostSkipAttempt() {
    setShowBoostRecovery(true);
  }

  // Dialog's Cancel — the deferred commit the Skip tap didn't make directly.
  function handleBoostRecoveryCancel() {
    setShowBoostRecovery(false);
    chooseBoostPlan(null);
    // A prior "Post ad" attempt can have left pending_checkout payment failed here (platform fee
    // + the boost just skipped, bundled into one checkout) — see web's identical comment in
    // PostAdWizard.tsx's handleBoostRecoverySkip. Clearing it lets "Post ad" start a clean retry.
    setPublishCheckoutError(null);
  }

  // Dialog's Apply Feature — selectedBoostPlan was never cleared, so there's nothing to restore.
  function handleBoostRecoveryApplyFeature() {
    setShowBoostRecovery(false);
  }

  async function waitForListingLive(listingId: string, token: string): Promise<boolean> {
    for (let i = 0; i < 20; i++) {
      const listing = await fetchListingById(listingId, token);
      if (listing.publishState === "live") return true;
      await new Promise((r) => setTimeout(r, 1500));
    }
    return false;
  }

  /** One App Store purchase that should publish the held ad: true once it is live. */
  async function buyToPublishOnIos(
    request: IosPurchaseRequest,
    listingId: string,
    token: string,
    onPaid?: () => void,
  ): Promise<boolean> {
    const result = await iosPurchases.purchase(request);
    if (result.outcome === "cancelled") {
      setPublishCheckoutError("Payment was cancelled — your ad is not live yet. Try again.");
      return false;
    }
    if (result.outcome === "pending") {
      setPublishCheckoutError("Your payment is waiting for approval. Your ad will go live once it is approved.");
      return false;
    }
    if (result.outcome === "error") {
      setPublishCheckoutError(`Payment failed — ${result.message} Try again.`);
      return false;
    }
    onPaid?.();
    if (!(await waitForListingLive(listingId, token))) {
      setPublishCheckoutError("Payment received — still confirming publish. Please retry in a moment.");
      return false;
    }
    return true;
  }

  /** Whether the App Store sells the fee and these Featured days as one product. */
  async function soldTogether(days: BoostPlanSelection["duration"]): Promise<boolean> {
    const tier = category ? appleBoostTierFor(category) : null;
    if (!tier) return false;
    const productId = appleFeeAndBoostProductId(tier, days);
    const prices: Record<string, string> = await iosPurchases.prices([productId]).catch(() => ({}));
    return !!prices[productId];
  }

  async function finishPublishCheckout(listing: ListingDetailDto, token: string): Promise<boolean> {
    setPublishCheckoutError(null);
    if (Platform.OS === "ios") {
      // The ad is held in pending_checkout until paid, same as Android/web. iOS pays through In-App Purchase only (linking to
      // the website isn't allowed — Guideline 3.1.1), and Apple sells one product per purchase, so the fee with Featured is its
      // own product. Without it: the platform fee first, which publishes the ad, then Featured. See docs/plans/ios-in-app-purchase.md.
      const feeSettings = planPricingSettings?.platformFee;
      const feeApplies = !!(
        category && feeSettings && !feeSettings.allowLivePublishWithPendingPayment && platformFeeApplies(category, feeSettings)
      );
      const boost = boostIntent
        ? ({ type: "boost", listingId: listing.id, boostDays: boostIntent.duration } as const)
        : null;
      if (feeApplies) {
        // A retry after the fee went through must not charge it again.
        const alreadyLive = (await fetchListingById(listing.id, token)).publishState === "live";
        if (boost && paidTogetherRef.current === listing.id) {
          if (!alreadyLive && !(await waitForListingLive(listing.id, token))) {
            setPublishCheckoutError("Payment received — still confirming publish. Please retry in a moment.");
            return false;
          }
          setIosBoostDone(true);
          setShowRegenerateBanner(true);
          return true;
        }
        if (!alreadyLive && boost && (await soldTogether(boost.boostDays))) {
          const request = { type: "listing_fee_boost", listingId: listing.id, boostDays: boost.boostDays } as const;
          if (!(await buyToPublishOnIos(request, listing.id, token, () => (paidTogetherRef.current = listing.id)))) return false;
          setIosBoostDone(true);
          setShowRegenerateBanner(true);
          return true;
        }
        if (!alreadyLive && !(await buyToPublishOnIos({ type: "listing_fee", listingId: listing.id }, listing.id, token))) return false;
        // The ad is live now, so a Featured purchase that doesn't go through leaves it posted; Featured stays on offer.
        if (boost && (await iosPurchases.purchase(boost)).outcome === "purchased") {
          setIosBoostDone(true);
          setShowRegenerateBanner(true);
        }
        return true;
      }
      if (!boost) {
        setPublishCheckoutError("This ad needs a payment that can't be made in the iPhone app yet, so it can't be published here.");
        return false;
      }
      if (!(await buyToPublishOnIos(boost, listing.id, token))) return false;
      setIosBoostDone(true);
      setShowRegenerateBanner(true);
      return true;
    }
    const checkout = await startListingPublishCheckout({
      accessToken: token,
      listingId: listing.id,
      boostSelection: boostIntent,
    });
    if (checkout.outcome === "cancelled") {
      setPublishCheckoutError("Payment was cancelled — your ad is not live yet.");
      return false;
    }
    if (checkout.outcome === "error") {
      setPublishCheckoutError(checkout.message);
      return false;
    }
    if (checkout.outcome === "paid") {
      const live = await waitForListingLive(listing.id, token);
      if (!live) {
        setPublishCheckoutError("Payment received — still confirming publish. Please retry in a moment.");
        return false;
      }
    }
    return true;
  }

  // Fires once, right after the listing actually exists, using whatever was chosen on the review
  // step. Android/web: the real in-app checkout. iOS: never an in-app checkout (Apple Guideline
  // 3.1.1) — instead the same website redirect the existing always-visible iOS buttons below use,
  // just opened automatically instead of waiting for a tap.
  useEffect(() => {
    if (boostAutoFiredRef.current) return;
    if (!createdListing || !postAccessToken || !boostIntent) return;
    if (createdListing.publishState === "pending_checkout") return;
    boostAutoFiredRef.current = true;

    if (Platform.OS === "ios") {
      setBoostCheckoutPending(true);
      void iosPurchases
        .purchase({ type: "boost", listingId: createdListing.id, boostDays: boostIntent.duration })
        .then((result) => {
          setBoostCheckoutPending(false);
          const succeeded = result.outcome === "purchased";
          setBoostCheckoutOutcome(succeeded ? "succeeded" : "failed");
          if (succeeded) {
            setIosBoostDone(true);
            setShowRegenerateBanner(true);
          }
        });
      return;
    }

    setBoostCheckoutPending(true);
    startBoostCheckout({
      accessToken: postAccessToken,
      listingId: createdListing.id,
      duration: boostIntent.duration,
      includeInstantAlerts: boostIntent.includeInstantAlerts,
      discountCode: ACTIVE_PROMO_CODE,
    }).then((result) => {
      setBoostCheckoutPending(false);
      const succeeded = result.outcome === "activated" || result.outcome === "paid";
      setBoostCheckoutOutcome(succeeded ? "succeeded" : "failed");
      if (succeeded) setShowRegenerateBanner(true);
    });
  }, [createdListing, postAccessToken, boostIntent]);

  // Manual retry for the narrow success-step prompt — same call the auto-fire above makes,
  // re-run against the same pre-made selection (a fresh Razorpay order, same as re-tapping
  // BoostBundleCard's own button already does today).
  function retryBoostCheckout() {
    if (!createdListing || !postAccessToken || !selectedBoostPlan) return;
    setBoostCheckoutPending(true);
    setBoostCheckoutOutcome(null);
    startBoostCheckout({
      accessToken: postAccessToken,
      listingId: createdListing.id,
      duration: selectedBoostPlan.duration,
      includeInstantAlerts: selectedBoostPlan.includeInstantAlerts,
      discountCode: ACTIVE_PROMO_CODE,
    }).then((result) => {
      setBoostCheckoutPending(false);
      const succeeded = result.outcome === "activated" || result.outcome === "paid";
      setBoostCheckoutOutcome(succeeded ? "succeeded" : "failed");
      if (succeeded) setShowRegenerateBanner(true);
    });
  }

  function selectCategory(next: ListingCategory) {
    userStartedRef.current = true;
    discardOfferedDraft();
    // Guided: "change" beside what you are posting leads here, and picking the same thing again must not throw the answers away.
    if (formRef.current === "guided" && next === category && transactionType) {
      setStep("details");
      return;
    }
    setCategory(next);
    // The guided questions count only what was answered, so nothing but counters starts filled in.
    const starting = fixForm() === "guided" ? unansweredAttributesFor(next, market.id) : defaultAttributesFor(next, market.id);
    setAttributes({ ...starting, ...fromBrokerDefault(next, profile?.sellerType ?? null) });
    setGuided((prev) => ({ ...NEW_GUIDED_PROGRESS, fullForm: prev.fullForm }));
    // A category swap can invalidate "price per unit" (the new category might have no area field
    // at all, or a different one) — reset to the plain default.
    setPriceMode("total");
    // A choice made for another category does not carry over; Preview starts at the default again.
    featuredChoiceMadeRef.current = false;
    setSelectedBoostPlan(null);
    const postable = postableTransactionTypes(next, market.id);
    // The intent may already be chosen (intent-first), or the category may allow only one thing (PG, plot,
    // interiors), in which case there is nothing left to ask. Otherwise stay on this screen and wait for the
    // intent, with the category highlighted.
    const intent = transactionType && postable.includes(transactionType) ? transactionType : postable.length === 1 ? postable[0] : null;
    if (intent) {
      setTransactionType(intent);
      setPriceQualifier(getPriceQualifierOptions(next, intent, market.id)[0]?.value ?? "");
      if (!allowsPerUnitPrice(intent, market.id)) setPriceMode("total");
      setStep("details");
    } else {
      setTransactionType(null);
      setPriceQualifier("");
    }
  }

  function selectTransactionType(next: TransactionType) {
    if (formRef.current === "guided" && transactionType && next !== transactionType) {
      // A month's rent is not a sale price: ask again.
      setPrice("");
      setGuided((prev) => ({ ...NEW_GUIDED_PROGRESS, fullForm: prev.fullForm }));
    }
    setTransactionType(next);
    setPriceQualifier(category ? getPriceQualifierOptions(category, next, market.id)[0]?.value ?? "" : "");
    // Price-per-unit is sell/lease only — switching to rent must not carry a stale "perUnit"
    // mode forward into a combination the server would reject.
    if (!allowsPerUnitPrice(next, market.id)) setPriceMode("total");
    if (category && postableTransactionTypes(category, market.id).includes(next)) {
      setStep("details");
    } else if (category) {
      // The chosen category cannot be posted this way (rent a plot): ask again rather than carry it forward.
      setCategory(null);
      setPriceQualifier("");
    }
  }

  async function pickPhotos() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const room = MAX_PHOTOS - photoUris.length;
    if (room <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsMultipleSelection: true,
      selectionLimit: room,
      // iOS otherwise hands over the original file, so a normal iPhone photo arrives as HEIC.
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (result.canceled) return;

    setPhotoNotice(null);
    setDuplicatePhotoNos([]);
    const accepted: string[] = [];
    const refused: string[] = [];
    for (const asset of result.assets) {
      const checked = await checkPickedPhoto(asset, Platform.OS);
      if (checked.ok) {
        accepted.push(checked.uri);
        continue;
      }
      refused.push(checked.message);
      reportFieldEvent("photo_rejected", { field: checked.reason });
    }
    if (refused.length > 0) setPhotoNotice(refused.join("\n"));
    setPhotoUris((prev) => [...prev, ...accepted]);
  }

  function removePhoto(uri: string) {
    setPhotoNotice(null);
    setDuplicatePhotoNos([]);
    setPhotoUris((prev) => prev.filter((u) => u !== uri));
  }

  async function pickVideo() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    setVideoError(null);
    if (videos.length >= videoEntitlement.maxVideos) return;

    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], quality: 0.8 });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset) return;

    if (asset.mimeType && !ALLOWED_VIDEO_MIME_TYPES.includes(asset.mimeType)) {
      setVideoError(`"${asset.fileName ?? "That video"}" isn't a supported format.`);
      return;
    }
    if (asset.fileSize && asset.fileSize > MAX_VIDEO_BYTES) {
      setVideoError(`"${asset.fileName ?? "That video"}" is over the ${Math.round(MAX_VIDEO_BYTES / (1024 * 1024))}MB limit.`);
      return;
    }
    // Courtesy check only — ffprobe on the server is the real authority (see SelectedVideo's own
    // doc comment), so an indeterminate duration never blocks the file.
    const durationSec = asset.duration ? asset.duration / 1000 : undefined;
    if (durationSec !== undefined && durationSec > videoEntitlement.maxDurationSec) {
      setVideoError(
        videoEntitlement.canUpgradeByBoosting
          ? `That video is longer than ${videoEntitlement.maxDurationSec}s. Feature this listing after posting to add longer videos.`
          : `That video is longer than the ${videoEntitlement.maxDurationSec}s limit.`,
      );
      return;
    }
    setVideos((prev) => [...prev, { uri: asset.uri, durationSec }]);
  }

  function removeVideo(uri: string) {
    setVideos((prev) => prev.filter((v) => v.uri !== uri));
  }

  function onCityChange(newCityId: string) {
    setCityId(newCityId);
    setAreaQuery("");
    setAreaId(null);
  }

  function countLabel(field: FieldConfig): string {
    const raw = attributes[field.key];
    // A dash where nothing will be saved: a minimum above 0, or a counter that starts blank.
    if (typeof raw !== "string" || raw === "") return (field.min ?? 0) > 0 || field.startsBlank ? "-" : "0";
    return String(Number(raw) || 0);
  }

  function bumpCount(field: FieldConfig, delta: number) {
    setAttributes((prev) => {
      const raw = prev[field.key];
      const min = field.min ?? 0;
      // Down on a blank counter answers with the lowest value where a blank shows as a dash (0 bedrooms for a studio).
      if ((typeof raw !== "string" || raw === "") && delta < 0) return field.startsBlank ? { ...prev, [field.key]: String(min) } : prev;
      const current = typeof raw === "string" ? Number(raw) || 0 : 0;
      const next = Math.min(maxCountFor(field), Math.max(min, current + delta));
      return { ...prev, [field.key]: String(next) };
    });
  }

  function toggleMulti(key: string, value: string) {
    setAttributes((prev) => {
      const current = Array.isArray(prev[key]) ? (prev[key] as string[]) : [];
      return {
        ...prev,
        [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
      };
    });
  }

  /** One field's label + control, as a `styles.attrCell` (two fit per row — see the grid's own
   * comment). Returns an array rather than a single node so an `area` field with more than one
   * allowed unit (Plot/Commercial only) can render as two cells side by side — the number input
   * and, right beside it, its own Unit dropdown — instead of squeezing a unit picker inside the
   * same cell as the number, which is what pushed Dimensions/Facing out of a clean two-per-row
   * layout. The Unit dropdown reuses the same collapsed-select sheet every other select/multi-
   * select field opens, via a synthetic field whose `key` is the real field's own sibling
   * `${field.key}Unit` attribute — the sheet reads/writes that key with no special-casing. */
  function renderFieldCells(field: FieldConfig): ReactNode[] {
    const segmented = isSegmented(field);
    const counter = isCounter(field);
    const selectedOption = field.options?.find((o) => o.value === attributes[field.key]);
    const chosen = Array.isArray(attributes[field.key]) ? (attributes[field.key] as string[]) : [];
    const summaryLabel =
      field.type === "multi-select"
        ? field.options
            ?.filter((o) => chosen.includes(o.value))
            .map((o) => o.label)
            .join(", ") || null
        : (selectedOption?.label ?? null);

    const cells: ReactNode[] = [
      <View
        key={field.key}
        ref={anchor(`attr:${field.key}`)}
        collapsable={false}
        style={field.key === "fromBroker" ? styles.attrCellFull : styles.attrCell}
      >
        {/* One line, like the website: a label wrapping to two lines pushed its control below the one beside it. */}
        <Text style={[styles.label, { color: colors.textSoft }]} numberOfLines={1}>
          {field.key === "fromBroker" ? POSTED_BY_FORM_LABEL : field.label}
          {field.required && <RequiredMark />}
        </Text>
        {field.type === "area" ? (
          <TextInput
            value={typeof attributes[field.key] === "string" ? (attributes[field.key] as string) : ""}
            onChangeText={(v) => setAttributes((prev) => ({ ...prev, [field.key]: sanitizeAreaInput(v) }))}
            onFocus={() => (lastTouchedRef.current = `attr:${field.key}`)}
            onBlur={() => fieldTouched(field.key)}
            keyboardType="decimal-pad"
            placeholder={field.placeholder}
            placeholderTextColor={colors.muted}
            style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
          />
        ) : counter ? (
          <View style={[styles.counter, { borderColor: colors.border }]}>
            <Pressable
              onPress={() => bumpCount(field, -1)}
              hitSlop={8}
              style={[styles.counterButton, { borderRightWidth: 1, borderRightColor: colors.border }]}
            >
              {/* Plain ASCII hyphen, not the Unicode minus (−) this used to be — same
                * "not every font has this glyph" risk as the stepper arrow above, ASCII
                * is guaranteed to render everywhere. */}
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }}>-</Text>
            </Pressable>
            {/* Typing directly used to be impossible — the buttons were the only way in, which
              * made setting e.g. "4 bedrooms" four taps instead of one. Same digits-only +
              * clampDigits sanitizing as the plain number TextInput below, not a hard min/max
              * clamp while typing (that would make typing "15" impossible one keystroke at a
              * time if min were, say, 2) — out-of-range values are still caught at submit by
              * listingAttributesIssue, same as every other numeric field. */}
            <TextInput
              value={countLabel(field) === "-" ? "" : countLabel(field)}
              onChangeText={(v) =>
                setAttributes((prev) => ({ ...prev, [field.key]: clampDigits(digitsOnly(v), field.maxDigits ?? 2) }))
              }
              onFocus={() => (lastTouchedRef.current = `attr:${field.key}`)}
              onBlur={() => fieldTouched(field.key)}
              keyboardType="number-pad"
              selectTextOnFocus
              placeholder="-"
              placeholderTextColor={colors.muted}
              style={{ color: colors.text, fontSize: 15, fontWeight: "700", flex: 1, textAlign: "center", padding: 0 }}
            />
            <Pressable
              onPress={() => bumpCount(field, 1)}
              hitSlop={8}
              style={[styles.counterButton, { borderLeftWidth: 1, borderLeftColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }}>+</Text>
            </Pressable>
          </View>
        ) : segmented ? (
          <View style={[styles.segmented, { borderColor: colors.border }]}>
            {(field.key === "fromBroker" ? POSTED_BY_FORM_OPTIONS : (field.options ?? [])).map((opt, i) => {
              const selected = attributes[field.key] === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    setAttributes((prev) => ({ ...prev, [field.key]: opt.value }));
                    fieldTouched(field.key);
                  }}
                  style={[
                    styles.segment,
                    i > 0 && { borderLeftWidth: 1, borderLeftColor: colors.border },
                    selected && { backgroundColor: colors.green },
                  ]}
                >
                  <Text
                    style={{ color: selected ? colors.onGreen : colors.text, fontSize: 12.5, fontWeight: "700" }}
                    numberOfLines={1}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : field.type === "multi-select" || field.type === "select" ? (
          <Pressable
            onPress={() => {
              setOpenField(field);
              optionSheetRef.current?.present();
            }}
            style={[styles.readOnlyRow, { borderColor: colors.border, backgroundColor: colors.surface, marginBottom: 0 }]}
          >
            <Text
              style={{ color: summaryLabel ? colors.text : colors.muted, fontSize: 13.5, flex: 1 }}
              numberOfLines={1}
            >
              {summaryLabel ?? "Select…"}
            </Text>
            <Icon name="chevronDown" size={13} color={colors.muted} />
          </Pressable>
        ) : (
          <TextInput
            value={typeof attributes[field.key] === "string" ? (attributes[field.key] as string) : ""}
            onChangeText={(v) =>
              setAttributes((prev) => ({
                ...prev,
                [field.key]:
                  field.type !== "number"
                    ? v
                    : field.decimal
                      ? sanitizePercentInput(v)
                      : clampDigits(digitsOnly(v), field.maxDigits),
              }))
            }
            onFocus={() => (lastTouchedRef.current = `attr:${field.key}`)}
            onBlur={() => fieldTouched(field.key)}
            keyboardType={field.type === "number" ? (field.decimal ? "decimal-pad" : "number-pad") : "default"}
            placeholder={field.placeholder}
            placeholderTextColor={colors.muted}
            style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
          />
        )}
        {brokerageNote?.key === field.key && (
          <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 4 }}>{brokerageNote.text}</Text>
        )}
        {msg(`attr:${field.key}`)}
      </View>,
    ];

    const unitOptions = field.type === "area" ? marketAreaUnits(market.id, field.units) : [];
    if (unitOptions.length > 1) {
      const currentUnit = (attributes[`${field.key}Unit`] as AreaUnit | undefined) ?? "sqft";
      const unitField: FieldConfig = {
        key: `${field.key}Unit`,
        label: "Unit",
        type: "select",
        options: unitOptions.map((u) => ({ value: u, label: AREA_UNIT_LABELS[u] })),
      };
      cells.push(
        <View key={`${field.key}-unit`} style={styles.attrCell}>
          <Text style={[styles.label, { color: colors.textSoft }]} numberOfLines={1}>
            Unit
          </Text>
          <Pressable
            onPress={() => {
              setOpenField(unitField);
              optionSheetRef.current?.present();
            }}
            style={[styles.readOnlyRow, { borderColor: colors.border, backgroundColor: colors.surface, marginBottom: 0 }]}
          >
            <Text style={{ color: colors.text, fontSize: 13.5, flex: 1 }} numberOfLines={1}>
              {AREA_UNIT_LABELS[currentUnit]}
            </Text>
            <Icon name="chevronDown" size={13} color={colors.muted} />
          </Pressable>
        </View>,
      );
    }

    return cells;
  }

  /** Google's City/Area resolution is a suggestion, never auto-locked — the user can still
   * change the City chip / Area field manually after the map pre-fills them.
   *
   * Applied directly when the pin resolves to a city. A pin outside every curated catchment does
   * not create a city — the area name is filled in and the seller picks the city. See
   * docs/plans/canonical-city-catchment.md. */
  function onPinChange(nextPin: { lat: number; lng: number }, suggestion: ReverseGeocodeResultDto | null) {
    setPin(nextPin);
    setPinLookingUp(!suggestion);
    setPinLookupFailed(false);
    if (pinPlacedRef.current) pinTrackRef.current = recordPinMove(pinTrackRef.current, nextPin, Date.now());
    pinPlacedRef.current = false;
    if (!suggestion) return;
    setPinNoCity(!suggestion.cityId);
    // Outside every city we list: make the seller choose, rather than keeping a stale default.
    if (!suggestion.cityId) setCityId("");
    if (suggestion.cityId) {
      // The pin can resolve a city outside the `cities` prop (it holds popular cities only), in
      // which case selecting its id used to leave nothing selected in the picker and a blank city
      // on the review step. Carry it alongside, as the web wizard does with its own city list.
      if (!cities.some((c) => c.id === suggestion.cityId)) {
        setPinResolvedCities((prev) =>
          prev.some((c) => c.id === suggestion.cityId)
            ? prev
            : [
                ...prev,
                {
                  id: suggestion.cityId!,
                  name: suggestion.cityName ?? suggestion.resolvedLocality,
                  state: "",
                  lat: nextPin.lat,
                  lng: nextPin.lng,
                  isPopular: false,
                },
              ],
        );
      }
      onCityChange(suggestion.cityId);
      setPinLookupNote(null);
    } else {
      setPinLookupNote(
        suggestion.resolvedLocality
          ? `This place isn't inside a city we list. Pick the city, and we'll save ${suggestion.resolvedLocality} as the area.`
          : "Couldn't confidently match a city here — please pick City and Area below.",
      );
    }
    // `resolvedLocality` always comes back; `areaId` only when Google's locality matched an
    // existing Bhavano Area. Filling the text either way is the point of the pin — gating both on
    // areaId left the field blank for every locality we don't have a row for yet, which reads as
    // "the map did nothing". Without a match the id stays null, so submission sends `areaName` and
    // the area gets created, exactly as typing it by hand would.
    if (suggestion.resolvedLocality) {
      setAreaId(suggestion.areaId ?? null);
      setAreaQuery(suggestion.resolvedLocality);
      setAreaAlternatives(suggestion.areaAlternatives ?? []);
    }
  }

  /** Mirrors the desktop wizard: a field appears only when it applies to this transaction type
   * and its `dependsOn` gate is satisfied. Without this mobile showed both brokerage amount
   * fields at once and showed them even when "Has brokerage fee" was No. */
  const visibleFields =
    category && transactionType
      ? categoryFieldsFor(category, market.id).filter((field) => fieldIsVisible(field, transactionType, attributes, market.id))
      : [];

  // "Whole price vs price per unit" is only offered for a sell/lease listing whose category has
  // an area field — see priceMode's own comment.
  const priceUnitAreaField =
    category && transactionType && allowsPerUnitPrice(transactionType, market.id)
      ? categoryFieldsFor(category, market.id).find((field) => field.type === "area")
      : undefined;
  const currentAreaUnit = (attributes[`${priceUnitAreaField?.key}Unit`] as AreaUnit | undefined) ?? "sqft";
  // Same range check the server makes, on the total — here so it's caught before the preview and
  // before any photo upload, not after tapping Post.
  const pricedPerUnit = priceMode === "perUnit" && !!priceUnitAreaField;
  const priceArea = priceUnitAreaField ? Number(attributes[priceUnitAreaField.key]) : NaN;
  // The listing's total (per-unit prices multiplied out), which the brokerage limits scale with.
  const totalPrice =
    price === "" || (pricedPerUnit && !(priceArea > 0))
      ? null
      : pricedPerUnit
        ? Math.round(Number(price) * priceArea)
        : Number(price);
  const brokerageNote = transactionType ? brokerageFeeNote(transactionType, totalPrice, attributes, market.id) : null;
  const priceIssue =
    category && transactionType && price !== "" && (!pricedPerUnit || priceArea > 0)
      ? listingPriceIssue(
          category,
          transactionType,
          pricedPerUnit ? Math.round(Number(price) * priceArea) : Number(price),
          pricedPerUnit ? { price: Number(price), area: priceArea, unit: currentAreaUnit } : undefined,
          market.id,
        )
      : null;

  // Same merge CategoryFieldsForm.tsx's `sectionExtras` does for the edit screen — the
  // Price/Price-per-unit/qualifier block below is folded into whichever position SECTION_ORDER
  // puts "pricing" at, category by category, rather than pinned above every other section
  // regardless of order. That fixed pin is what used to put "Pricing & fees" ahead of "Plot
  // details" here even after the website was reordered to put Plot details first — the price
  // toggle depends on the area/unit chosen there, so pricing has to render after it, not before.
  // `extraOnlySections` guarantees a "pricing" box exists even for a category with none of its
  // own pricing-section fields (pg/coworking has neither brokerage nor maintenance fee), since
  // the Price/qualifier inputs below must always show somewhere.
  const fieldSections = groupFieldsBySection(visibleFields, market.id);
  // Here rather than in the section itself, which is not on screen while the pin is being placed.
  const schoolLookup = useSchoolLists({
    enabled: visibleFields.some((field) => field.section === "schools"),
    location: pin,
    attributes,
    onAttributesChange: setAttributes,
  });
  const orderIndex = (section: FieldSection | "other") =>
    section === "other" ? SECTION_ORDER.length : sectionOrderFor(market.id).indexOf(section);
  const sections = fieldSections.some((s) => s.section === "pricing")
    ? fieldSections
    : [...fieldSections, { section: "pricing" as const, label: SECTION_LABELS.pricing, fields: [] as FieldConfig[] }].sort(
        (a, b) => orderIndex(a.section) - orderIndex(b.section),
      );

  // Everything the BFF would reject on Post ad, checked here instead, in form order — same list
  // as the web wizard's. `missing` is just not filled in yet; anything else has to change.
  // Every required-field check on this step except title/description, in display order — see
  // web's identical `otherFieldsIssue` for the full reasoning. Single source of truth for both
  // canGenerateCopy below and detailsIssue, which falls through to title/description only once
  // these are all satisfied.
  // Everything still wrong on this step, in form order (shared with the web wizard and tested in
  // packages/types). The first entry is what the one-line "To preview" message used to show; the rest feed the
  // "N left" bar, the jump-to-first-problem on Preview, and the message under each field.
  const issues = postDetailsIssues({
    hasPin: !!pin,
    pinLookingUp,
    pinLookupFailed,
    hasCity: !!cityId,
    areaText: areaQuery,
    areaIsExisting: !!areaId,
    areaMaxLength: AREA_NAME_MAX_LENGTH,
    needsPostedBy: categoryHasPostedBy,
    postedByAnswered: !!sellerTypeFromBroker(attributes.fromBroker),
    category,
    transactionType,
    attributes,
    priceMissing: !priceIsValid(price, category),
    priceIssue,
    totalPrice,
    photoCount: photoUris.length,
    minPhotos: MIN_PHOTOS,
    askSellerType,
    sellerTypeAnswered: !!postedAs,
    assistedProblem: null,
    title,
    titleMin: TITLE_MIN_LENGTH,
    description,
    descriptionMin: DESCRIPTION_MIN_LENGTH,
    marketId: market.id,
  });
  // The AI copy helper writes the title and description, so only the other problems stop it.
  // In the guided questions photos can be put off until after the text, and the writer does not look at them.
  const firstOtherIssue = issues.find((issue) => issue.group === "other" && !(guidedActive && issue.target === "photos")) ?? null;
  const otherFieldsIssue: { text: string; missing: boolean } | null = firstOtherIssue
    ? { text: firstOtherIssue.text, missing: firstOtherIssue.missing }
    : null;
  const detailsIssue: { text: string; missing: boolean } | null = issues[0]
    ? { text: issues[0].text, missing: issues[0].missing }
    : null;

  // Which problems to put a message under: a field's own message once the seller has left it, and every message
  // after a blocked Preview tap.
  const [attemptedPreview, setAttemptedPreview] = useState(false);
  // Details is three short screens (docs/plans/post-details-step-experience.md, Phase 3): where it is and what it
  // looks like, the property's details, then the title and description.
  const [detailsPart, setDetailsPart] = useState<0 | 1 | 2>(0);
  // "Use details from your last ad" (Phase 2), one fetch per category.
  const [lastAd, setLastAd] = useState<LastListingDetailsDto | null>(null);
  const [lastAdCopied, setLastAdCopied] = useState<string[] | null>(null);
  const lastAdFetchedFor = useRef<string | null>(null);
  // Visible autosave (Phase 2): the form is already saved on this device; say so.
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [touchedTargets, setTouchedTargets] = useState<ReadonlySet<string>>(new Set());
  const shownMessages: Record<string, string> = {};
  for (const issue of issues) {
    if ((attemptedPreview || touchedTargets.has(issue.target)) && !(issue.target in shownMessages)) {
      shownMessages[issue.target] = issue.text;
    }
  }
  function markTouched(target: string) {
    setTouchedTargets((prev) => (prev.has(target) ? prev : new Set(prev).add(target)));
  }
  function fieldTouched(fieldKey: string) {
    markTouched(`attr:${fieldKey}`);
    if (fieldKey === "fromBroker") markTouched("posted_by");
    lastTouchedRef.current = `attr:${fieldKey}`;
  }
  /** The red line under a field, when there is something to say about it. */
  function msg(target: string) {
    const text = shownMessages[target] ?? (target.startsWith("attr:fromBroker") ? shownMessages.posted_by : undefined);
    return text ? <Text style={styles.fieldError}>{text}</Text> : null;
  }

  // Scroll to a target: each one has a small anchor view (or its own field cell) registered here.
  const targetRefs = useRef<Record<string, ViewInstance | null>>({});
  /** The first thing in the scroll content (the step indicator), the zero point scrollToTarget measures from. */
  const contentTopRef = useRef<ViewInstance | null>(null);
  const anchor = (target: string) => (el: ViewInstance | null) => {
    targetRefs.current[target] = el;
  };
  function scrollToTarget(target: string) {
    const key = target === "posted_by" ? "attr:fromBroker" : target === "brokerage" ? "price" : target;
    const el = targetRefs.current[key];
    const top = contentTopRef.current;
    if (!el || !top) return;
    // Not el.measureLayout(findNodeHandle(scroller), …): on the new architecture that throws
    // "ref.measureLayout must be called with a ref to a native component", because the scroller
    // here is a wrapper component, not a native view. Measuring both on screen and subtracting
    // gives the same offset from the top of the content, with no native-view requirement.
    top.measureInWindow((_tx, topY) => {
      el.measureInWindow((_x, elY) => {
        scrollRef.current?.scrollTo({ y: Math.max(0, elY - topY - 90), animated: true });
      });
    });
  }

  // Phase 0 of docs/plans/post-details-step-experience.md: where on this step do sellers stall?
  const detailsStartRef = useRef(0);
  const firstTouchSentRef = useRef(false);
  const lastTouchedRef = useRef<string | null>(null);
  const leftViaPreviewRef = useRef(false);
  const categoryRef = useRef<string | null>(null);
  categoryRef.current = category;
  const issuesLeftRef = useRef(0);
  issuesLeftRef.current = issues.length;
  const pinMethodsSentRef = useRef(new Set<PinSetMethod>());
  function reportFieldEvent(event: PostFieldEvent, detail: { field?: string | null; ms?: number; left?: number } = {}) {
    void recordAppPageView(postFieldEventPath(event, { ...detail, category: categoryRef.current }));
  }
  useEffect(() => {
    if (step !== "details") return;
    detailsStartRef.current = Date.now();
    firstTouchSentRef.current = false;
    lastTouchedRef.current = null;
    leftViaPreviewRef.current = false;
    pinMethodsSentRef.current.clear();
    return () => {
      if (leftViaPreviewRef.current) return;
      leftViaPreviewRef.current = true;
      void recordAppPageView(
        postFieldEventPath("details_exit", {
          field: lastTouchedRef.current,
          category: categoryRef.current,
          ms: Date.now() - detailsStartRef.current,
          left: issuesLeftRef.current,
        }),
      );
    };
  }, [step]);
  /** Called on every touch inside the Details form without taking it over, to time the first one. */
  function noteFirstTouch() {
    if (firstTouchSentRef.current) return false;
    firstTouchSentRef.current = true;
    reportFieldEvent("first_touch", { ms: Date.now() - detailsStartRef.current });
    return false;
  }
  /** The seller goes on from the location: how far the pin moved after it first landed, and how often. */
  function reportPinSettled() {
    if (!pinTrackRef.current) return;
    reportFieldEvent("pin_settled", pinSettledDetail(pinTrackRef.current, Date.now()));
    pinTrackRef.current = null;
  }
  function onPinLookupFailed() {
    setPinLookingUp(false);
    setPinLookupFailed(true);
    // The last area belongs to an earlier pin. Empty, a saved draft looks the pin up again when it is reopened.
    setAreaQuery("");
    setAreaId(null);
    setAreaAlternatives([]);
    reportFieldEvent("pin_lookup_failed");
  }
  function onPinMethod(method: PinSetMethod) {
    pinPlacedRef.current = true;
    lastTouchedRef.current = "location";
    if (pinMethodsSentRef.current.has(method)) return;
    pinMethodsSentRef.current.add(method);
    reportFieldEvent("pin_set", { field: method, ms: Date.now() - detailsStartRef.current });
  }
  /** Every missing item across all three screens, opened from the bar at the bottom ("To post, you need"). */
  const [checklistOpen, setChecklistOpen] = useState(false);
  const PART_TITLES = ["Location and photos", "About the property", "Title and description"] as const;
  const partIssues = issues.filter((issue) => detailsPartOfTarget(issue.target) === detailsPart);
  /** Scrolls to a problem, switching to its screen first when it is on another one. */
  function goToTarget(target: string) {
    const part = detailsPartOfTarget(target);
    if (part !== detailsPart) {
      setDetailsPart(part);
      setTimeout(() => scrollToTarget(target), 150);
    } else {
      scrollToTarget(target);
    }
  }
  /** Preview with things left does not do nothing: it takes the seller to the first problem. */
  function onPreviewTap() {
    if (issues.length === 0) {
      reportPinSettled();
      leftViaPreviewRef.current = true;
      void onPreview();
      return;
    }
    if (guidedActive && category && transactionType) {
      // Straight to the question it belongs to, marking only that problem: the rest have not been asked about yet.
      const input = { category, transactionType, attributes, marketId: market.id, askSellerType };
      const question = questionForTarget([...requiredPostQuestions(input), ...optionalPostQuestions(input)], issues[0].target);
      markTouched(issues[0].target);
      setGuided((prev) => ({ ...prev, current: question?.id ?? null }));
    } else {
      setAttemptedPreview(true);
      goToTarget(issues[0].target);
    }
    reportFieldEvent("preview_blocked", { field: issues[0].target, left: issues.length });
  }
  /** A "Change" link on Preview, or a problem found while posting: to that part of Details. */
  const editTargetRef = useRef<PreviewEditTarget | null>(null);
  function editFromPreview(target: PreviewEditTarget) {
    if (guidedActive) {
      const question =
        target === "details" ? GUIDED_SUMMARY : target === "title" || target === "description" ? "copy" : target === "owner_type" ? "poster" : target;
      setGuidedBackToPreview(target !== "details");
      setGuided((prev) => ({ ...prev, current: question }));
    } else {
      setDetailsPart(target === "details" ? 1 : detailsPartOfTarget(target));
      editTargetRef.current = target === "details" ? null : target;
    }
    setStep("details");
  }
  useEffect(() => {
    const target = editTargetRef.current;
    if (!detailsReady || !target) return;
    editTargetRef.current = null;
    const timer = setTimeout(() => scrollToTarget(target), 150);
    return () => clearTimeout(timer);
    // `scrollToTarget` only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailsReady]);
  function onChipTap() {
    const first = partIssues[0] ?? issues[0];
    if (!first) return;
    goToTarget(first.target);
    reportFieldEvent("chip_tapped", { field: first.target, left: issues.length });
  }
  /** Next moves on once this screen is complete; with something left it shows what and takes the seller to it. */
  function onPartNext() {
    if (detailsPart === 2) {
      onPreviewTap();
      return;
    }
    if (partIssues.length === 0) {
      setDetailsPart((detailsPart + 1) as 0 | 1 | 2);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    setAttemptedPreview(true);
    scrollToTarget(partIssues[0].target);
    reportFieldEvent("preview_blocked", { field: partIssues[0].target, left: issues.length });
  }
  function onPartBack() {
    if (detailsPart === 0) {
      setStep("category");
      return;
    }
    setDetailsPart((detailsPart - 1) as 0 | 1 | 2);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  // "Use details from your last ad" (Phase 2). Shown only if it would fill something in, never overwrites typing.
  useEffect(() => {
    if (step !== "details" || !category || !accessToken) return;
    if (lastAdFetchedFor.current === category) return;
    lastAdFetchedFor.current = category;
    void fetchLastListingDetails(accessToken, category)
      .then((result) => {
        if (result) setLastAd(result);
      })
      .catch(() => {
        // Only ever a convenience.
      });
  }, [step, category, accessToken]);
  const lastAdPreview =
    lastAd && category && lastAd.category === category && transactionType && lastAdCopied === null
      ? reuseAttributes(category, transactionType, attributes, lastAd.attributes, market.id)
      : null;
  function useLastAd() {
    if (!lastAdPreview || !category) return;
    const labels = lastAdPreview.copiedKeys
      .map((key) => categoryFieldsFor(category, market.id).find((f) => f.key === key)?.label)
      .filter((l): l is string => !!l);
    setAttributes(lastAdPreview.attributes);
    setLastAdCopied(labels);
    reportFieldEvent("chip_tapped", { field: "reuse_last_ad", left: lastAdPreview.copiedKeys.length });
  }

  // AI Generate's whole purpose is to fill title/description, so requiring them first would be
  // circular — hence `otherFieldsIssue` alone. No listingId sent here: this component's own
  // listingId is a client-generated UUID for upload storage, not a real row yet.
  const canGenerateCopy = !!category && !!transactionType && !otherFieldsIssue;

  // `opts.listingId` switches this to the post-creation "regenerate with Featured" shape — see
  // docs/plans/ai-listing-copy-assist.md.
  async function handleGenerateCopy(field: "title" | "description", opts?: { listingId?: string; secondLanguage?: IndianLanguage }) {
    if (!opts?.listingId && (!canGenerateCopy || !category || !transactionType)) return;

    // Details-step call (no listingId) always generates both fields together now that there's a
    // single combined button for it — see web's identical reasoning. `field` is still threaded
    // through for the listingId/regenerate-banner call below, which stays single-field
    // (description only, Featured-tier) and unrelated to this.
    if (!opts?.listingId) {
      if ((titleIsOwn && ownTitle.trim()) || (descriptionIsOwn && ownDescription.trim())) {
        const confirmed = await new Promise<boolean>((resolve) => {
          Alert.alert(
            "Replace your current Title and Description?",
            "This will overwrite what you've typed with AI-generated versions.",
            [
              { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
              { text: "Replace", onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) },
          );
        });
        if (!confirmed) return;
      }
    } else {
      const existing = field === "title" ? title : description;
      if (existing.trim()) {
        const confirmed = await new Promise<boolean>((resolve) => {
          Alert.alert(
            `Replace your current ${field === "title" ? "Title" : "Description"}?`,
            "This will overwrite what you've typed with an AI-generated version.",
            [
              { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
              { text: "Replace", onPress: () => resolve(true) },
            ],
            // Android back-press dismisses without a button tap — without this the promise above
            // would hang and the field would silently never get replaced.
            { cancelable: true, onDismiss: () => resolve(false) },
          );
        });
        if (!confirmed) return;
      }
    }

    setAiGenerateError(null);

    let activeToken = accessToken ?? postAccessToken;
    if (!activeToken) {
      activeToken = (await SecureStore.getItemAsync(tokenKey())) ?? undefined;
    }
    if (!activeToken) {
      requireLogin({ onSuccess: () => void handleGenerateCopy(field, opts) });
      return;
    }

    const fields: ("title" | "description")[] = opts?.listingId ? [field] : ["title", "description"];
    if (!opts?.listingId) {
      setGeneratingTitle(true);
      setGeneratingDescription(true);
    } else {
      (field === "title" ? setGeneratingTitle : setGeneratingDescription)(true);
    }
    try {
      const result = await generateListingCopy(
        opts?.listingId
          ? { listingId: opts.listingId, fields, secondLanguage: opts.secondLanguage }
          : {
              fields,
              category: category!,
              transactionType: transactionType!,
              price: Number(price) || undefined,
              priceQualifier: priceQualifier || undefined,
              cityName: cities.find((c) => c.id === cityId)?.name,
              areaName: areaQuery.trim() || undefined,
              attributes,
              lat: pin?.lat,
              lng: pin?.lng,
              language: generationLanguage || undefined,
              sellerNote: sellerNote.trim() || undefined,
            },
        activeToken,
      );
      if (result.title) setTitle(result.title.slice(0, TITLE_MAX_LENGTH));
      if (result.description) {
        // Reuses the same `description` state the details-step input binds to — nothing else
        // reads it once the listing already exists (success step), so it doubles as the
        // editable preview buffer for the regenerate-then-Apply flow.
        setDescription(result.description.slice(0, DESCRIPTION_MAX_LENGTH));
        setSecondLanguageDescription(result.descriptionSecondLanguage ?? null);
        setActiveDescriptionLang("en");
        if (opts?.listingId) {
          setRegeneratedDescriptionReady(true);
          setRegenerateApplied(false);
        }
      }
    } catch (error) {
      setAiGenerateError(friendlyErrorMessage(error, "Failed to generate"));
    } finally {
      if (!opts?.listingId) {
        setGeneratingTitle(false);
        setGeneratingDescription(false);
      } else {
        (field === "title" ? setGeneratingTitle : setGeneratingDescription)(false);
      }
      // The BFF's RateLimitGuard records a hit for any request that gets this far (success or
      // not) — see web's identical comment on handleGenerateCopy for the one excluded case.
      setAiUsage((prev) => (prev ? { ...prev, used: Math.min(prev.limit, prev.used + 1), remaining: Math.max(0, prev.remaining - 1) } : prev));
    }
  }

  // See web's identical function for the full reasoning on why this swap, not a new field.
  function switchDescriptionLang(lang: "en" | IndianLanguage) {
    if (lang === activeDescriptionLang || secondLanguageDescription === null) return;
    setDescription(secondLanguageDescription);
    setSecondLanguageDescription(description);
    setActiveDescriptionLang(lang);
  }

  async function applyRegeneratedDescription() {
    if (!createdListing) return;
    const activeToken = accessToken ?? postAccessToken;
    if (!activeToken) return;
    setRegenerateApplying(true);
    try {
      await updateListing(activeToken, createdListing.id, { description });
      setRegenerateApplied(true);
    } catch (error) {
      setAiGenerateError(friendlyErrorMessage(error, "Failed to save"));
    } finally {
      setRegenerateApplying(false);
    }
  }

  /**
   * "Preview Ad" — where the account is first asked for, matching the website's own
   * PostAdWizard. Nothing in this form touches the server before Submit, so the login waits until
   * the details are filled in and the user asks to preview, and `onSuccess` continues straight
   * to the preview. Re-reads SecureStore for the same stale-closure reason as onSubmit below.
   */
  async function onPreview() {
    let activeToken = accessToken;
    if (!activeToken) {
      activeToken = (await SecureStore.getItemAsync(tokenKey())) ?? undefined;
    }
    setPhotoNotice(null);
    setError(null);
    setSellerTypeMissing(false);
    if (!activeToken) {
      void logPostLoginRequired({ step });
      void recordAppPageView(`/post/login-required?step=${encodeURIComponent(step)}`);
      requireLogin({ onSuccess: () => void onPreview() });
      return;
    }
    // The ad is stored on reaching Preview, so the phone it needs is asked for first.
    if (market.paymentsEnabled && !(await ensureVerifiedPhone({ accessToken: activeToken, onSuccess: () => void onPreview() }))) return;
    // The restore notice has done its job once the seller has gone through the details.
    setDraftRestored(false);
    setStep("review");
  }

  /**
   * Submit. Still checks for an account itself: onPreview asked for one, but a session can lapse
   * between previewing and submitting.
   *
   * `accessToken` may still be the `undefined` this component mounted with even once logged in:
   * `requireLogin`'s `onSuccess` (below) fires synchronously right after the login sheet writes
   * the token to SecureStore, before React has re-rendered this component with the new prop —
   * so the resumed call re-reads SecureStore directly rather than trusting a closure that's
   * guaranteed to still be stale at that exact moment.
   */
  // The required alert-channel answer on the review step (AlertChannelPicker); starts permissive so a failed load never blocks posting.
  const queryClient = useQueryClient();
  const [alertChoice, setAlertChoice] = useState<AlertChannelChoice>({ ready: true, primary: null });

  async function onSubmit() {
    setPending(true);
    await previewSaveRef.current;
    setPending(false);
    await submit("post");
  }

  /** "preview" saves the ad, hidden, behind the Preview screen: it asks for nothing and reports only what the seller
   * has to change. "post" is the publish button, which saves over that same ad and publishes it. */
  async function submit(mode: "preview" | "post") {
    const posting = mode === "post";
    if (!category || !transactionType) return;
    if (!posting && askSellerType && !postedAs) return;
    // Record the confirmed alert channel (best-effort: a failed save must never stop the ad from posting).
    const alertToken = accessToken ?? postAccessToken;
    if (posting && alertChoice.primary && alertToken) {
      const current = queryClient.getQueryData<OwnerAlertPreferenceDto>(["alertPreferences", alertToken])?.channels ?? [];
      void saveAlertPreferences(alertToken, withPrimaryChannel(current, alertChoice.primary)).catch(() => undefined);
    }
    if (askSellerType && !postedAs) {
      setError(null);
      setSellerTypeMissing(true);
      editFromPreview("owner_type");
      return;
    }

    let activeToken = accessToken;
    if (!activeToken) {
      activeToken = (await SecureStore.getItemAsync(tokenKey())) ?? undefined;
    }
    if (!activeToken) {
      if (!posting) return;
      void logPostLoginRequired({ step });
      void recordAppPageView(`/post/login-required?step=${encodeURIComponent(step)}`);
      requireLogin({ onSuccess: () => void onSubmit() });
      return;
    }
    setPostAccessToken(activeToken);

    // A verified phone is required to publish (buyers reach the seller by phone; it is also the
    // spam control) but login no longer collects one, so a Google/Apple account arrives here
    // without it. Ask now, before any upload; the sheet resumes this same call once verified.
    if (posting && !(await ensureVerifiedPhone({ accessToken: activeToken, onSuccess: () => void onSubmit() }))) return;

    if (posting) {
      setPending(true);
      setError(null);
      setUploadProgress(null);
    }
    try {
      // Uploaded with up to 3 in flight at once (runWithConcurrency) rather than one at a time —
      // see docs/plans/posting-speed-and-progress.md: sequential upload of every photo then every
      // video was the dominant cost in how slow posting felt, since server-side processing
      // (watermarking, variants) already runs in the background and never blocked this. 3 covers
      // MAX_PHOTOS (6) in two waves. `runWithConcurrency` preserves input order in its result
      // array regardless of completion order, and a thrown error rejects the whole call the same
      // way a single failed request aborted this loop before — no extra bookkeeping needed to keep
      // "a failed photo aborts the whole submit" working.
      let photosCompleted = 0;
      const photosPromise = runWithConcurrency(photoUris, 3, async (uri, i) => {
        const photoNo = i + 1;
        const alreadyStored = uploadedPhotosRef.current.get(uri);
        const upload =
          alreadyStored?.photoNo === photoNo
            ? alreadyStored
            : await uploadPhoto(uri, listingId, photoNo, activeToken).catch((failure: unknown) => {
                throw new PhotoUploadError(photoNo, failure);
              });
        const stored = { photoNo, hash: upload.hash, ext: upload.ext };
        uploadedPhotosRef.current.set(uri, stored);
        photosCompleted++;
        setUploadProgress({ phase: "photos", current: photosCompleted, total: photoUris.length });
        return stored;
      });

      // Video never blocks the post — a failed upload is dropped and submission continues,
      // unlike a failed photo upload above (photos are required, video is additive).
      // ListingsService.create() also re-validates and silently trims against the caller's
      // current entitlement, so this array is best-effort even before it gets there.
      // Concurrency 2, not 3 like photos — matches the BFF's own global video-upload cap
      // (MAX_CONCURRENT_VIDEO_UPLOADS in video-upload.guard-rails.ts) exactly; going higher only
      // trades client-side parallelism for more 503s from that shared limit.
      let videosCompleted = 0;
      const videosPromise = runWithConcurrency(videos, 2, async (video, i) => {
        const alreadyStored = uploadedVideosRef.current.get(video.uri);
        if (alreadyStored) return alreadyStored;
        try {
          const result = await uploadVideo(video.uri, listingId, activeToken, (fraction) =>
            setUploadProgress({ phase: "video", current: i + 1, total: videos.length, fraction }),
          );
          videosCompleted++;
          setUploadProgress({ phase: "video", current: videosCompleted, total: videos.length });
          uploadedVideosRef.current.set(video.uri, result);
          return result;
        } catch (uploadError) {
          if (posting) setError(friendlyErrorMessage(uploadError, "Failed to upload a video"));
          return null;
        }
      });

      // Neither pool reads anything the other produces (both only need listingId/activeToken,
      // already resolved above) — run them together rather than finishing every photo before
      // starting the first video.
      const [uploadedPhotos, uploadedVideoResults] = await Promise.all([photosPromise, videosPromise]);
      const uploadedVideos = uploadedVideoResults.filter((r): r is CreatedVideoInput => r !== null);

      if (posting) setUploadProgress({ phase: "creating", current: 1, total: 1 });

      const needsCheckout =
        category &&
        planPricingSettings &&
        listingPublishRequiresCheckout(category, planPricingSettings.platformFee, boostIntent);

      const send = posting ? createListing : savePreviewListing;
      const listing = await send(
        {
          id: listingId,
          // Lets the BFF record the /post/success trail entry itself once this listing actually
          // goes live — see CreateListingInput.sessionId's own doc comment for why the client no
          // longer reports its own success (a fire-and-forget request that can silently drop).
          sessionId: getAnalyticsSessionId(),
          // The "ad posted" email/WhatsApp waits for the live screen (released below) or the
          // server's delay. docs/plans/post-first-featured-upsell.md.
          deferPostedConfirmation: true,
          category,
          transactionType,
          price: Number(price),
          priceQualifier: priceQualifier || undefined,
          priceUnit: priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : undefined,
          title,
          areaId: areaId ?? undefined,
          areaName: areaId ? undefined : areaQuery.trim(),
          cityId,
          description: description.trim(),
          photos: uploadedPhotos,
          videos: uploadedVideos.length > 0 ? uploadedVideos : undefined,
          attributes: pruneHiddenAttributes(category, transactionType, attributes, market.id),
          lat: pin?.lat,
          lng: pin?.lng,
          postedAs: profile?.sellerType ? undefined : (sellerTypeFromBroker(attributes.fromBroker) ?? postedAs ?? undefined),
          ...(posting && needsCheckout
            ? {
                checkoutIntent: boostIntent
                  ? {
                      boostDays: boostIntent.duration,
                      includeInstantAlerts: boostIntent.includeInstantAlerts,
                    }
                  : undefined,
              }
            : {}),
        },
        activeToken,
      );

      // A save on Preview that is still hidden is done. One that is already public was paid for or published elsewhere
      // since, and is shown as done so it is never posted twice.
      if (!posting && listing.publishState === "pending_checkout") {
        setSavedAtPreview(true);
        return;
      }

      setCreatedListing(listing);
      // The listing exists now (even if payment is still pending), so a retry must not recreate it.
      draftSavingRef.current = false;
      void clearPostAdDraft();
      if (listing.publishState === "pending_checkout") {
        const published = await finishPublishCheckout(listing, activeToken);
        if (!published) return;
      }
      void logPostAdSuccess({ category: listing.category, transactionType: listing.transactionType });
      setStep("success");
    } catch (e) {
      // Same "bounce back to Details with something to actually do about it" reasoning as
      // web's identical check — Review (if this app has one) has no photo-add/remove UI of its
      // own, so leaving the error here would be a dead end that only fails the same way again.
      if (e instanceof BffError && e.duplicatePhotoNos?.length) {
        setDuplicatePhotoNos(e.duplicatePhotoNos);
        setPhotoNotice(
          `${e.duplicatePhotoNos.length === 1 ? "The photo outlined in red" : "The photos outlined in red"} ` +
            `appear${e.duplicatePhotoNos.length === 1 ? "s" : ""} to already be in use on another listing — ` +
            `remove ${e.duplicatePhotoNos.length === 1 ? "it" : "them"} or replace with a different photo.`,
        );
        editFromPreview("photos");
        return;
      }
      // This device's draft was saved by another account.
      if (e instanceof BffError && e.body.includes("This listing could not be created")) forgetSavedAd();
      // Post tries the same thing again and says what went wrong then.
      if (!posting) return;
      const message =
        e instanceof PhotoUploadError
          ? `Photo ${e.photoNo}: ${friendlyErrorMessage(e.failure, "didn't upload. Check your internet connection and try again.")}`
          : friendlyErrorMessage(e, "Failed to create listing");
      setError(message);
      // Mirrors web PostAdWizard.tsx's reportPostError — until now mobile had no trace anywhere
      // of a Publish failure, only success. See
      // docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md.
      void logPostError({ stage: step === "review" ? "publish" : step, message: message.slice(0, 140) });
      void recordAppPageView(
        `/post/error?stage=${encodeURIComponent(step === "review" ? "publish" : step)}&reason=${encodeURIComponent(message.slice(0, 140))}`,
      );
    } finally {
      if (posting) setPending(false);
    }
  }

  // Reaching Preview stores the ad, so it is kept (hidden, for an admin to see) even if the seller leaves there.
  useEffect(() => {
    if (step !== "review" || !market.paymentsEnabled || !(accessToken ?? postAccessToken)) return;
    previewSaveRef.current = previewSaveRef.current.then(() => submit("preview")).catch(() => undefined);
    // Once per arrival on Preview, with that render's values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, accessToken, postAccessToken]);

  // The parts of Details, as functions so the three-part form and the guided questions show the same ones.

  function renderRestoredNotice() {
    return (
      <>
        {draftRestored && step !== "success" && step !== "offer" && (
          // Deliberately loud: someone who tapped "Post ad" and landed mid-form, possibly in a
          // category they did not choose today, has to understand why before they publish into it.
          <View
            accessibilityRole="alert"
            style={{
              gap: 6,
              marginBottom: 16,
              paddingHorizontal: 16,
              paddingVertical: 14,
              borderRadius: 12,
              borderWidth: 2,
              borderColor: colors.gold,
              backgroundColor: colors.surfaceAlt,
            }}
          >
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: "700" }}>
              We restored the ad you were writing on this device
            </Text>
            <Text style={{ color: colors.textSoft, fontSize: 13 }}>
              {(() => {
                const label = marketPostCategories(market.id).find((c) => c.value === category)?.label;
                return label ? `You are continuing your ${label} ad from where you left off. ` : "";
              })()}
              Check the category and details before you post, or start a new ad.
            </Text>
            <Pressable
              onPress={startOver}
              hitSlop={8}
              style={{
                alignSelf: "flex-start",
                marginTop: 4,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              }}
            >
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>Start a new ad instead</Text>
            </Pressable>
          </View>
        )}
      </>
    );
  }

  function renderLastAdOffer() {
    return (
      <>
        {lastAdPreview && lastAdPreview.copiedKeys.length > 0 && (
          <View style={{ borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, borderRadius: 10, padding: 12, gap: 8, marginBottom: 6 }}>
            <Text style={{ color: colors.text, fontSize: 13 }}>
              <Text style={{ fontWeight: "700" }}>Use details from your last ad? </Text>
              We can fill in {lastAdPreview.copiedKeys.length} {lastAdPreview.copiedKeys.length === 1 ? "answer" : "answers"} (furnishing,
              amenities, preferences and how you let or sell). Size, price and photos stay yours to enter.
            </Text>
            <Pressable onPress={useLastAd} style={[styles.reviewButton, { borderWidth: 1, borderColor: colors.border, alignSelf: "flex-start", paddingVertical: 8 }]}>
              <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 }}>Fill them in</Text>
            </Pressable>
          </View>
        )}
      </>
    );
  }

  function renderLastAdCopied() {
    return (
      <>
        {lastAdCopied && lastAdCopied.length > 0 && (
          <Text style={{ fontSize: 12, color: colors.green, marginBottom: 6 }}>
            Filled in from your last ad: {lastAdCopied.slice(0, 5).join(", ")}
            {lastAdCopied.length > 5 ? ` and ${lastAdCopied.length - 5} more` : ""}. Check them and change anything that differs.
          </Text>
        )}
      </>
    );
  }

  /** `bare` leaves out the heading, for the guided questions, which ask in their own words. */
  function renderLocation(bare = false) {
    return (
      <>
        <View ref={anchor("location")} collapsable={false} />
        {!bare && (
          <>
            <Text style={[styles.label, { color: colors.textSoft }]}>
              Pin your exact location
              <RequiredPill done={!issues.some((i) => i.target === "location")} />
            </Text>
            <Text style={{ fontSize: 12, color: colors.muted, marginBottom: 6 }}>
              City and area are set from the pin, and buyers see the map on your ad.
            </Text>
          </>
        )}
        {/* The pin picker is explicitly optional (see the label above it), and City/Area right
          * below are the real fallback — a native map failure (e.g. a missing/invalid Google
          * Maps API key, which react-native-maps can throw on rather than degrade from) must
          * not take the rest of this form down with it. */}
        <ErrorBoundary
          fallback={
            <Text style={[styles.label, { color: colors.muted, fontStyle: "italic" }]}>
              Map unavailable right now. Please try again in a moment to set the location.
            </Text>
          }
        >
          <LocationSpotPicker
            // Not `cityId`, which falls back to the first city in the list and must not steer the search.
            chosenCity={cities.find((c) => c.id === defaultCityId)}
            defaultCenter={market.id === "us" ? { lat: 39.8, lng: -98.6 } : { lat: 22.5, lng: 79 }}
            initialPin={pin}
            lookupPending={pinLookingUp || pinLookupFailed || !areaQuery.trim()}
            closeIsEnough={market.id !== "us"}
            onPinChange={onPinChange}
            onPinMethod={onPinMethod}
            onLookupFailed={onPinLookupFailed}
            // Once the keyboard is up, so the suggestions under the box are above it.
            onSearchFocus={() => setTimeout(() => scrollToTarget("location"), 350)}
          />
        </ErrorBoundary>
        {pinLookupNote ? (
          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 6 }}>{pinLookupNote}</Text>
        ) : null}

        {pin ? (
          <View style={{ marginTop: 10 }}>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, color: colors.muted }}>City</Text>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
                  {pinLookingUp ? "Looking up…" : pinLookupFailed ? "Not found yet" : pinNoCity ? "Choose the nearest city below" : cityOptions.find((c) => c.id === cityId)?.name ?? "…"}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, color: colors.muted }}>Area / locality</Text>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
                  {pinLookingUp ? "Looking up…" : pinLookupFailed ? "Not found yet" : areaQuery.trim() || "Move the pin a little"}
                </Text>
              </View>
            </View>
            {areaAlternatives.length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginTop: 6 }}>
                <Text style={{ fontSize: 12, color: colors.muted }}>Not right? Use: </Text>
                {areaAlternatives.map((name) => (
                  <Pressable
                    key={name}
                    onPress={() => {
                      setAreaQuery(name);
                      setAreaId(null);
                    }}
                    style={{ marginRight: 10 }}
                  >
                    <Text style={{ fontSize: 12, color: colors.muted, textDecorationLine: "underline" }}>{name}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {pinNoCity && (
              <View style={[styles.chipRow, { marginTop: 10 }]}>
                {cityOptions.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setCityId(c.id)}
                    style={[styles.chip, { borderColor: colors.border, backgroundColor: cityId === c.id ? colors.surfaceAlt : "transparent" }]}
                  >
                    <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: "700" }}>{c.name}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ) : null}

        {msg("location")}
      </>
    );
  }

  function renderPhotos() {
    return (
      <>
        <View ref={anchor("photos")} collapsable={false} />
        <Text style={[styles.label, { color: colors.textSoft }]}>
          Photos ({MIN_PHOTOS}-{MAX_PHOTOS})
          <RequiredPill done={photoUris.length >= MIN_PHOTOS} text={`Required: at least ${MIN_PHOTOS} (${photoUris.length} added)`} />
        </Text>
        {photoUris.length < MAX_PHOTOS && (
          <Pressable onPress={pickPhotos} style={[styles.photoButton, { borderColor: colors.green, backgroundColor: colors.surfaceAlt }]}>
            <Icon name="camera" size={24} color={colors.green} />
            <Text style={{ color: colors.green, fontWeight: "700", fontSize: 15 }}>
              {photoUris.length > 0 ? "Add more photos" : "Add photos"}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {MAX_PHOTOS - photoUris.length} more allowed
            </Text>
          </Pressable>
        )}
        {/* An extra, not a restriction: 3-6 photos and a video stay free
          * (docs/plans/featured-ad-benefits-and-media-limits.md). */}
        {market.paymentsEnabled && (
          <View
            style={{
              marginTop: 8,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: colors.gold + "80",
              backgroundColor: colors.gold + "1A",
              paddingHorizontal: 12,
              paddingVertical: 8,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "700", color: colors.gold }}>✨ Make it Featured to show more</Text>
            <Text style={{ fontSize: 12, color: colors.text, marginTop: 2 }}>
              {photoUris.length >= MAX_PHOTOS ? `You’ve added ${MAX_PHOTOS} photos. ` : ""}
              Featured ads can have up to {PHOTO_LIMITS.elevated.maxPhotos} photos and 5 videos of up to 3 minutes each. You can upgrade right after you post.
            </Text>
          </View>
        )}
        {photoUris.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
            {photoUris.map((uri, i) => (
              <View key={uri}>
                <Image
                  source={{ uri }}
                  style={[styles.photoThumb, duplicatePhotoNos.includes(i + 1) && { borderWidth: 2, borderColor: "#c0554b" }]}
                />
                <Pressable
                  onPress={() => removePhoto(uri)}
                  style={[styles.removeBadge, { backgroundColor: colors.surface }]}
                >
                  <Icon name="close" size={13} color="#c0554b" />
                </Pressable>
              </View>
            ))}
          </View>
        )}
        {photoNotice && <Text style={{ color: "#c0554b", fontSize: 13, marginTop: 8 }}>{photoNotice}</Text>}
        {msg("photos")}

        <Text style={[styles.label, { color: colors.textSoft, marginTop: 18 }]}>
          Video (optional, up to {videoEntitlement.maxVideos})
        </Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          Up to {videoEntitlement.maxDurationSec}s each.
          {videoEntitlement.canUpgradeByBoosting ? (
            <Text style={{ fontWeight: "700", color: colors.gold }}>
              {" "}✨ Featured ads can add up to 5 videos, up to 3 minutes each.
            </Text>
          ) : null}
        </Text>
        {videos.length < videoEntitlement.maxVideos && (
          <Pressable onPress={pickVideo} style={[styles.photoButton, { borderColor: colors.green, backgroundColor: colors.surfaceAlt, marginTop: 8 }]}>
            <Icon name="video" size={24} color={colors.green} />
            <Text style={{ color: colors.green, fontWeight: "700", fontSize: 15 }}>
              {videos.length > 0 ? "Add another video" : "Add a video"}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              MP4 or MOV · up to {videoEntitlement.maxDurationSec}s
            </Text>
          </Pressable>
        )}
        {videos.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
            {videos.map((video) => (
              <View key={video.uri}>
                {/* No live thumbnail/preview player — that needs expo-av/expo-video, a new
                    native dependency this app doesn't otherwise have, just to show what upload
                    already confirms happened. A duration badge is enough to say "this is your
                    video, and it's this long." */}
                <View style={[styles.videoThumb, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                  <Icon name="video" size={22} color={colors.textSoft} />
                  {video.durationSec !== undefined && (
                    <Text style={{ color: colors.textSoft, fontSize: 11, fontWeight: "700", marginTop: 4 }}>
                      {Math.round(video.durationSec)}s
                    </Text>
                  )}
                </View>
                <Pressable
                  onPress={() => removeVideo(video.uri)}
                  style={[styles.removeBadge, { backgroundColor: colors.surface }]}
                >
                  <Icon name="close" size={13} color="#c0554b" />
                </Pressable>
              </View>
            ))}
          </View>
        )}
        {videoError && <Text style={{ color: "#c0554b", fontSize: 13, marginTop: 8 }}>{videoError}</Text>}
      </>
    );
  }

  function renderPrice() {
    if (!category || !transactionType) return null;
    return (
      <View style={{ gap: 4, marginBottom: 4 }}>
        {priceUnitAreaField && (
          <View style={styles.chipRow}>
            <Pressable
              onPress={() => setPriceMode("total")}
              style={[styles.chip, { borderColor: colors.border, backgroundColor: priceMode === "total" ? colors.surfaceAlt : "transparent" }]}
            >
              <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: "700" }}>Total price</Text>
            </Pressable>
            <Pressable
              onPress={() => setPriceMode("perUnit")}
              style={[styles.chip, { borderColor: colors.border, backgroundColor: priceMode === "perUnit" ? colors.surfaceAlt : "transparent" }]}
            >
              <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: "700" }}>
                Price per {areaUnitShortLabel(currentAreaUnit, 1)}
              </Text>
            </Pressable>
          </View>
        )}
        <View ref={anchor("price")} collapsable={false} />
        <Text style={[styles.label, { color: colors.textSoft }]}>
          {priceMode === "perUnit" ? `Price per ${areaUnitShortLabel(currentAreaUnit, 1)} (${market.currencySymbol})` : `Price (${market.currencySymbol})`}
          <RequiredMark />
        </Text>
        <TextInput
          value={price}
          onChangeText={(v) => setPrice(clampPrice(v, transactionType))}
          keyboardType="number-pad"
          placeholder="e.g. 25000"
          placeholderTextColor={colors.muted}
          style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
        />
        <PriceWordsHint
          value={price}
          suffix={priceMode === "perUnit" ? ` per ${areaUnitShortLabel(currentAreaUnit, 1)}` : ""}
        />
        {pricedPerUnit && (
          <PerUnitTotalHint total={totalPrice} area={priceArea > 0 ? formatArea(priceArea, currentAreaUnit, market.id) : null} />
        )}
        {showsAnnualRate(category, transactionType, market.id) && (
          <AnnualRateInput
            price={price}
            area={Number(attributes.sqft)}
            unit={(attributes.sqftUnit as AreaUnit | undefined) ?? "sqft"}
            onMonthly={(monthly) => setPrice(clampPrice(monthly, transactionType))}
          />
        )}
        {price.length > 0 && !priceIsValid(price, category) ? (
          <Text style={styles.fieldError}>Enter a price greater than 0.</Text>
        ) : priceIssue ? (
          <Text style={styles.fieldError}>{priceIssue}</Text>
        ) : (
          msg("price")
        )}
        <Text style={[styles.label, { color: colors.textSoft }]}>Price qualifier *</Text>
        <View style={styles.chipRow}>
          {getPriceQualifierOptions(category, transactionType, market.id).map((opt) => (
            <Pressable
              key={opt.value}
              onPress={() => setPriceQualifier(opt.value)}
              style={[styles.chip, { borderColor: colors.border, backgroundColor: priceQualifier === opt.value ? colors.surfaceAlt : "transparent" }]}
            >
              <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: "700" }}>{opt.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  function renderAiWriter() {
    return (
      <>
        {/* Governs the combined AI Generate button below. Replaces English (unlike the
            Featured-regenerate banner's own picker further down, which is additive) — see
            generationLanguage's own comment above. */}
        {aiWriterAvailable && market.indiaContent && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Text style={{ fontSize: 13, fontWeight: "700", color: colors.textSoft }}>✨ AI-generate in:</Text>
          <Pressable
            onPress={() => setGenerationLanguagePickerOpen((open) => !open)}
            style={[styles.readOnlyRow, { borderColor: colors.border, backgroundColor: colors.surface, marginBottom: 0 }]}
          >
            <Text style={{ fontSize: 13, color: colors.text }}>
              {generationLanguage ? INDIAN_LANGUAGE_LABELS[generationLanguage] : "English"}
            </Text>
          </Pressable>
        </View>
        )}
        {aiWriterAvailable && generationLanguagePickerOpen && (
          <View style={[styles.readOnlyRow, { flexDirection: "column", alignItems: "stretch", borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Pressable onPress={() => { setGenerationLanguage(""); setGenerationLanguagePickerOpen(false); }} style={{ paddingVertical: 8 }}>
              <Text style={{ fontSize: 13, color: colors.text }}>English</Text>
            </Pressable>
            {INDIAN_LANGUAGES.map((lang) => (
              <Pressable key={lang} onPress={() => { setGenerationLanguage(lang); setGenerationLanguagePickerOpen(false); }} style={{ paddingVertical: 8 }}>
                <Text style={{ fontSize: 13, color: colors.text }}>{INDIAN_LANGUAGE_LABELS[lang]}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {/* One button, not two — a single tap fills both fields together (handleGenerateCopy
            always requests both for this no-listingId call). Gold, not a plain bordered chip:
            this is the one control on this screen that writes fields for you, and a quieter
            style made it easy to miss. Gold is already this app's "something special" accent
            (colors.gold, reused from the boost/Featured badges above). */}
        {aiWriterAvailable && (
          <Pressable
            onPress={() => void handleGenerateCopy("title")}
            disabled={!canGenerateCopy || generatingTitle || generatingDescription}
            style={[
              styles.aiGenerateButton,
              {
                borderColor: colors.gold,
                backgroundColor: `${colors.gold}1a`,
                opacity: !canGenerateCopy || generatingTitle || generatingDescription ? 0.5 : 1,
              },
            ]}
          >
            {generatingTitle || generatingDescription ? (
              <ActivityIndicator size="small" color={colors.gold} />
            ) : (
              <Text style={{ fontSize: 11, fontWeight: "700", color: colors.gold }}>✨ AI Generate Title + Description</Text>
            )}
          </Pressable>
        )}
        {aiWriterAvailable && aiUsage && (
          <Text
            style={{
              fontSize: 12,
              fontWeight: aiUsage.remaining <= 0 ? "700" : "400",
              color: aiUsage.remaining <= 0 ? "#c0554b" : aiUsage.remaining <= 2 ? colors.gold : colors.muted,
            }}
          >
            {aiUsage.remaining <= 0
              ? "You've used today's AI-generate limit — try again tomorrow, or write it yourself."
              : `${aiUsage.remaining} of ${aiUsage.limit} AI generations left today.`}
          </Text>
        )}
      </>
    );
  }

  function renderTitle() {
    return (
      <>
        <View ref={anchor("title")} collapsable={false} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={[styles.label, { color: colors.textSoft, marginTop: 0, marginBottom: 0 }]}>
            Title
            <RequiredPill done={!issues.some((i) => i.target === "title")} />
          </Text>
          {/* Counts up rather than down, so it reads as progress instead of a warning, and
              turns amber before the cap rather than at it — running out mid-sentence is worth
              knowing a few characters early. */}
          <Text
            style={{
              fontSize: 12,
              color:
                title.length >= TITLE_MAX_LENGTH
                  ? "#b3413a"
                  : title.length > TITLE_MAX_LENGTH - 20
                    ? colors.green
                    : colors.muted,
            }}
          >
            {title.length}/{TITLE_MAX_LENGTH}
          </Text>
        </View>
        <TextInput
          value={title}
          maxLength={TITLE_MAX_LENGTH}
          onChangeText={typeTitle}
          onFocus={() => (lastTouchedRef.current = "title")}
          onBlur={() => markTouched("title")}
          style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
        />
        {!titleIsOwn && suggestedTitle ? (
          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>Written from your answers. Change it if you like.</Text>
        ) : null}
        {msg("title")}
      </>
    );
  }

  function renderDescription() {
    return (
      <>
        <View ref={anchor("description")} collapsable={false} />
        <Text style={[styles.label, { color: colors.textSoft }]}>
          Description
          <RequiredPill done={!issues.some((i) => i.target === "description")} />
        </Text>
        <TextInput
          value={description}
          onChangeText={typeDescription}
          onFocus={() => (lastTouchedRef.current = "description")}
          onBlur={() => markTouched("description")}
          maxLength={DESCRIPTION_MAX_LENGTH}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
          placeholder="Describe the place in your own words — the layout, the neighbourhood, what's nearby."
          placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 110, borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
        />
        <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>
          At least {DESCRIPTION_MIN_LENGTH} characters — ads with a real description get more responses.
        </Text>
        {aiGenerateError ? (
          <Text style={{ fontSize: 12, color: "#b3413a", marginTop: 4 }}>{aiGenerateError}</Text>
        ) : null}
        {msg("description")}
      </>
    );
  }

  function renderOwnerTypeButtons() {
    return (
      <View style={styles.chipRow}>
        {(
          [
            ["owner", "Owner"],
            ["agent", "Agent / broker"],
          ] as const
        ).map(([value, label]) => (
          <Pressable
            key={value}
            onPress={() => {
              setPostedAs(value);
              setSellerTypeMissing(false);
              setError(null);
            }}
            style={[
              styles.chip,
              {
                borderColor: postedAs === value ? colors.green : colors.border,
                backgroundColor: postedAs === value ? colors.surfaceAlt : "transparent",
              },
            ]}
          >
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>{label}</Text>
          </Pressable>
        ))}
      </View>
    );
  }

  /** The ad as it stands, for "See your ad". */
  function renderLiveCard() {
    if (!category || !transactionType) return null;
    return (
      <ListingPreviewCard
        building
        photoUris={photoUris}
        category={category}
        transactionType={transactionType}
        title={title.trim() || "Your title appears here"}
        price={price === "" && guided.answered.includes("price") ? "0" : price}
        priceUnit={priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : undefined}
        priceArea={priceArea}
        priceQualifier={priceQualifier}
        areaName={areaQuery}
        cityName={cityOptions.find((c) => c.id === cityId)?.name ?? ""}
        attributes={attributes}
      />
    );
  }

  /** The wizard's own answers in a few words, for the guided questions' lists. Category fields are worded by `questionAnswerText`. */
  function guidedAnswers(): Record<string, string> {
    const priced = Number(price) > 0;
    const amount = priced ? formatMoney(market.id, Number(price)) : "Contact for price";
    const qualifier =
      category && transactionType
        ? getPriceQualifierOptions(category, transactionType, market.id).find((o) => o.value === priceQualifier)?.label
        : undefined;
    const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
    return {
      price:
        priced && pricedPerUnit
          ? `${amount} per ${areaUnitShortLabel(currentAreaUnit, 1)}`
          : priced && qualifier
            ? `${amount}, ${qualifier}`
            : amount,
      location: [areaQuery.trim(), cityOptions.find((c) => c.id === cityId)?.name ?? ""].filter(Boolean).join(", "),
      photos: videos.length > 0 ? `${count(photoUris.length, "photo")}, ${count(videos.length, "video")}` : count(photoUris.length, "photo"),
      copy: title,
      ...(askSellerType ? { poster: postedAs === "agent" ? "Agent" : "Owner" } : {}),
    };
  }

  // The step this wizard would land on if the visitor tapped back right now, or null on the
  // first step ("category"), which has nothing before it in the wizard. Centralizing this
  // (rather than each step computing its own bottom "Back" button, as before) is what lets a
  // single header back-arrow replace all three — see ScreenHeader below.
  function previousStep(): Step | null {
    if (step === "details") return "category";
    if (step === "review") return "details";
    return null;
  }
  const prevStep = previousStep();
  /** What Back does inside the guided questions, from GuidedPostFlow. */
  const guidedBackRef = useRef<(() => void) | null>(null);
  function goBack() {
    if (!prevStep) return;
    if (step === "details" && guidedActive && guidedBackRef.current) {
      guidedBackRef.current();
      return;
    }
    if (step === "details" && detailsPart > 0) {
      onPartBack();
      return;
    }
    if (step === "review") {
      setError(null);
      setSellerTypeMissing(false);
    }
    setStep(prevStep);
  }
  // Android's back button does what the header arrow does, instead of leaving the form. True when it was used here.
  const hardwareBackRef = useRef<() => boolean>(() => false);
  hardwareBackRef.current = () => {
    if (openField) {
      optionSheetRef.current?.dismiss();
      return true;
    }
    // Mid-upload: stay on Preview, where the progress and any error are shown.
    if (pending) return true;
    if (!prevStep) return false;
    goBack();
    return true;
  };
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => hardwareBackRef.current());
      return () => sub.remove();
    }, []),
  );
  const showGuided = step === "details" && !!category && !!transactionType && detailsReady && guidedActive;

  // react-native-keyboard-controller's KeyboardAwareScrollView — see ProfileFields' identical
  // comment for why this replaces a KeyboardAvoidingView+ScrollView pair: that combination only
  // shrinks the available space, it never scrolls a newly-focused field (this form's fields nest
  // inside several conditional sections — category, step, field type) into the space it shrunk.
  // Not wrapping the BottomSheetModal below (the option-picker sheet) — that already has its own
  // keyboard handling via gorhom's props, unrelated to this library.
  return (
    <>
    <View style={{ flex: 1 }}>
    <ScreenHeader
      title={step === "details" ? "Add details" : step === "review" ? "Preview your ad" : "Post an Ad"}
      onBack={prevStep ? goBack : undefined}
    />
    {showGuided && category && transactionType && (
      <GuidedPostFlow
        category={category}
        transactionType={transactionType}
        subject={`${marketPostCategories(market.id).find((c) => c.value === category)?.label ?? ""}, ${
          transactionType === "sell" ? "for sale" : transactionType === "lease" ? "for lease" : "for rent"
        }`}
        attributes={attributes}
        onAttributesChange={setAttributes}
        issues={issues}
        messages={shownMessages}
        fieldNote={brokerageNote}
        askSellerType={askSellerType}
        priceEmpty={price === ""}
        answers={guidedAnswers()}
        progress={guided}
        onProgressChange={setGuided}
        backToPreview={guidedBackToPreview}
        note={sellerNote}
        onNoteChange={setSellerNote}
        descriptionIsOwn={descriptionIsOwn}
        onRewriteDescription={() => setDescription("")}
        blocks={{
          notice: renderRestoredNotice(),
          lastAd: (
            <>
              {renderLastAdOffer()}
              {renderLastAdCopied()}
            </>
          ),
          price: renderPrice(),
          location: renderLocation(true),
          photos: renderPhotos(),
          ownerType: renderOwnerTypeButtons(),
          title: renderTitle(),
          description: renderDescription(),
          // It needs every other answer first, so it is offered once it can work.
          aiWriter: canGenerateCopy ? renderAiWriter() : null,
          card: renderLiveCard(),
        }}
        savedLabel={
          draftSavedAt === null
            ? null
            : `Saved on this device at ${new Date(draftSavedAt).toLocaleTimeString(market.locale, { hour: "numeric", minute: "2-digit" })}`
        }
        scrollRef={scrollRef}
        contentTopRef={contentTopRef}
        backRef={guidedBackRef}
        onScrollToTarget={scrollToTarget}
        onTouchStart={noteFirstTouch}
        onTouched={(targets) => targets.forEach(markTouched)}
        onOpenOptions={(field) => {
          setOpenField(field);
          optionSheetRef.current?.present();
        }}
        onQuestion={(id) => {
          lastTouchedRef.current = id;
        }}
        onEvent={(event, detail) => {
          if (event === "question_done" && detail.field === "location") reportPinSettled();
          reportFieldEvent(event, detail);
        }}
        onChangeSubject={() => setStep("category")}
        onUseFullForm={() => {
          reportFieldEvent("switched_to_form", { field: guided.current, left: issues.length });
          setDetailsPart(0);
          setGuided((prev) => ({ ...prev, fullForm: true }));
        }}
        onPreview={onPreviewTap}
      />
    )}
    {!showGuided && (
    <KeyboardAwareScrollView
      ref={scrollRef as never /* the library types this ref as `never` on React Native 0.88 */}
      style={{ flex: 1 }}
      // Or the first tap on an address suggestion only closes the keyboard.
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.container}
    >
      {step !== "success" && step !== "offer" && (
        // A vector icon, not a "→" text glyph, between steps — a Unicode arrow's rendering
        // depends on the device's own font having that glyph at all, which isn't guaranteed on
        // every Android font/OS version (it showed up missing/wrong on real Android devices,
        // while iOS's SF fonts always had it). An SVG icon has no such dependency.
        <View ref={contentTopRef} style={[styles.stepper, { alignItems: "center" }]}>
          {(["category", "details", "review"] as Step[]).map((s, i) => (
            <View key={s} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              {i > 0 && <Icon name="chevronRight" size={11} color={colors.muted} />}
              <Text style={{ fontSize: 11, fontWeight: "700", color: step === s ? colors.green : colors.muted }}>
                {i + 1}. {s === "category" ? "What you're posting" : s === "details" ? "Details" : "Preview Ad"}
              </Text>
            </View>
          ))}
        </View>
      )}

      {renderRestoredNotice()}

      {step === "category" && (
        <View style={{ gap: 22 }}>
          {offeredDraft && (
            <View
              accessibilityLabel="Unfinished ad"
              style={{
                gap: 6,
                paddingHorizontal: 16,
                paddingVertical: 14,
                borderRadius: 12,
                borderWidth: 2,
                borderColor: colors.gold,
                backgroundColor: colors.surfaceAlt,
              }}
            >
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: "700" }}>
                You have an unfinished ad on this device
              </Text>
              <Text style={{ color: colors.textSoft, fontSize: 13 }}>
                {[
                  marketPostCategories(market.id).find((c) => c.value === offeredDraft.draft.category)?.label,
                  offeredDraft.draft.transactionType ? TRANSACTION_TYPE_LABELS[offeredDraft.draft.transactionType] : null,
                  offeredDraft.draft.title.trim() ? `“${offeredDraft.draft.title.trim()}”` : null,
                  offeredDraft.draft.photoUris.length > 0
                    ? `${offeredDraft.draft.photoUris.length} photo${offeredDraft.draft.photoUris.length === 1 ? "" : "s"}`
                    : null,
                  draftAgeLabel(offeredDraft.savedAt),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                <Pressable
                  onPress={continueOfferedDraft}
                  style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.green }}
                >
                  <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 13.5 }}>Continue this ad</Text>
                </Pressable>
                <Pressable
                  onPress={discardOfferedDraft}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: 8,
                    borderWidth: 1.5,
                    borderColor: colors.green,
                  }}
                >
                  <Text style={{ color: colors.green, fontWeight: "700", fontSize: 13.5 }}>Start a new ad</Text>
                </Pressable>
              </View>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                Picking a category below also starts a new ad and discards this one.
              </Text>
            </View>
          )}
          <View style={{ gap: 10 }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }}>What would you like to do?</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {INTENT_OPTIONS.map((t) => (
                <Pressable
                  key={t}
                  accessibilityRole="button"
                  accessibilityState={{ selected: transactionType === t }}
                  onPress={() => selectTransactionType(t)}
                  style={[
                    styles.optionButton,
                    {
                      flex: 1,
                      minWidth: 90,
                      justifyContent: "center",
                      borderColor: transactionType === t ? colors.green : colors.border,
                      backgroundColor: transactionType === t ? colors.surfaceAlt : "transparent",
                    },
                  ]}
                >
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>{TRANSACTION_TYPE_LABELS[t]}</Text>
                </Pressable>
              ))}
            </View>
            {category && !transactionType ? (
              <Text style={{ color: colors.muted, fontSize: 13 }}>
                Now choose what you want to do with your {marketPostCategories(market.id).find((c) => c.value === category)?.label.toLowerCase()}.
              </Text>
            ) : null}
          </View>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700", marginBottom: -12 }}>What are you listing?</Text>
          {marketPostCategoryGroups(market.id).map((group) => (
            <View key={group.title} style={{ gap: 10 }}>
              <Text style={[styles.groupHeading, { color: colors.textSoft }]}>{group.title.toUpperCase()}</Text>
              {group.options.map((c) => {
                // With an intent chosen, only the categories that can be posted that way stay available.
                const available = !transactionType || postableTransactionTypes(c.value, market.id).includes(transactionType);
                return (
                <Pressable
                  key={c.value}
                  disabled={!available}
                  accessibilityState={{ disabled: !available }}
                  onPress={() => selectCategory(c.value)}
                  style={[styles.optionButton, { borderColor: category === c.value ? colors.green : colors.border, backgroundColor: category === c.value ? colors.surfaceAlt : colors.surface }, !available && { opacity: 0.4 }]}
                >
                  {isIconName(c.iconName) && (
                    <Icon name={c.iconName} size={18} color={category === c.value ? colors.green : colors.textSoft} />
                  )}
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>{c.label}</Text>
                </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}

      {step === "details" && category && transactionType && !detailsReady && (
        // The one-commit-later placeholder itself — see detailsReady's own comment above for why
        // this exists. Keeps the step from flashing blank for that single frame.
        <View style={{ paddingVertical: 60, alignItems: "center" }}>
          <ActivityIndicator color={colors.green} />
        </View>
      )}

      {step === "details" && category && transactionType && detailsReady && (
        <View style={{ gap: 4 }} onStartShouldSetResponderCapture={noteFirstTouch}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700", marginBottom: 4 }}>
            Tell us about the {marketPostCategories(market.id).find((c) => c.value === category)?.label.toLowerCase()} you&apos;re{" "}
            {transactionType === "sell" ? "selling" : transactionType === "rent" ? "renting out" : "leasing out"}
          </Text>
          <View style={{ marginBottom: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: colors.green }}>
              Part {detailsPart + 1} of 3 · {PART_TITLES[detailsPart]}
            </Text>
            <View style={{ flexDirection: "row", gap: 4, marginTop: 6 }}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= detailsPart ? colors.green : colors.border }} />
              ))}
            </View>
            {draftSavedAt !== null && (
              <Text style={{ fontSize: 11.5, color: colors.muted, marginTop: 6 }}>
                Draft saved on this device at {new Date(draftSavedAt).toLocaleTimeString(market.locale, { hour: "numeric", minute: "2-digit" })}
              </Text>
            )}
          </View>
          {renderLastAdOffer()}
          {detailsPart === 1 && renderLastAdCopied()}

          {detailsPart === 0 && (
            <>
          {renderLocation()}

          {renderPhotos()}

          {error && <Text style={{ color: "#c0554b", fontSize: 13, marginTop: 8 }}>{error}</Text>}

            </>
          )}

          {detailsPart === 1 && (
            <>
          {/* No Specs box, as on the website: the card's chips come from the category fields below
            * (deriveCardSpecs), so a typed "3 Beds" only repeated them in another spelling. */}
          <View style={[styles.divider, { borderColor: colors.border }]}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 4 }}>
              {marketPostCategories(market.id).find((c) => c.value === category)?.label} details
            </Text>
            {category && transactionType && (
              <CompletenessMeter completeness={listingCompleteness(category, transactionType, attributes, market.id)} />
            )}
            {/* Grouped into the config's own sections (pricing, basics, preferences, …) in
                SECTION_ORDER, the same helper the desktop wizard uses and the same order it now
                renders in — Plot's "plotDetails" section comes before "pricing" there since the
                price toggle depends on the area/unit chosen in it, and `sections` (see its own
                comment above) puts them in that same order here. */}
            {sections.map(({ section, label, fields }) => (
            <View key={section}>
            <Text
              style={[
                styles.sectionHeading,
                { color: colors.green, backgroundColor: colors.surfaceAlt, borderLeftColor: colors.green },
              ]}
            >
              {label}
              {(() => {
                const left = issueCountForFields(issues, fields.map((f) => f.key), section === "pricing");
                if (left > 0) return <Text style={{ color: "#b3413a", fontSize: 12 }}>  {left} left</Text>;
                return fields.some((f) => f.required) || section === "pricing" ? <Text style={{ color: "#2f7d4f", fontSize: 12 }}>  ✓</Text> : null;
              })()}
            </Text>
            {section === "pricing" && renderPrice()}
            {/* Two per row: these are mostly one-word labels over a small control, so a full-width
                row wasted most of its width and made the section three screens long. Long sections are split into the
                shared sub-groups (Rooms, Size & floor, ...), the same ones the website shows. */}
            {section === "schools" ? (
              <SchoolSection
                fields={fields}
                attributes={attributes}
                onAttributesChange={setAttributes}
                lookup={schoolLookup}
                fieldRef={(key) => anchor(`attr:${key}`)}
                fieldMessage={(key) => msg(`attr:${key}`)}
                onFieldFocus={(key) => (lastTouchedRef.current = `attr:${key}`)}
                onFieldDone={fieldTouched}
              />
            ) : (
              groupSectionFields(section, fields, market.id).map((group, i) => (
                <View key={group.id} style={group.label && i > 0 ? [styles.attrGroup, { borderTopColor: colors.border }] : undefined}>
                  {group.label && <Text style={[styles.attrGroupHeading, { color: colors.muted }]}>{group.label}</Text>}
                  <View style={styles.attrGrid}>{group.fields.flatMap(renderFieldCells)}</View>
                </View>
              ))
            )}
            </View>
            ))}
          </View>

            </>
          )}

          {detailsPart === 2 && (
            <>
          {renderAiWriter()}

          {renderTitle()}

          {renderDescription()}

          {/* Asked here, before Preview, not on the preview itself: there it sat under the ad card
            * and sellers kept tapping Post ad straight into the error. */}
          {askSellerType && <View ref={anchor("owner_type")} collapsable={false} />}
          {askSellerType && (
            <View
              style={{
                gap: 6,
                marginTop: 12,
                padding: 12,
                borderRadius: 12,
                borderWidth: 2,
                borderColor: sellerTypeMissing ? "#c0554b" : colors.border,
                backgroundColor: sellerTypeMissing ? "#c0554b14" : "transparent",
              }}
            >
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>
                Are you the owner or an agent?
                <RequiredMark />
              </Text>
              {renderOwnerTypeButtons()}
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                Shown on your ads so buyers know who they&rsquo;re talking to.
              </Text>
            </View>
          )}

            </>
          )}

          {/* Room for the Back / Next bar pinned below. */}
          <View style={{ height: 150 }} />
        </View>
      )}

      {step === "review" && category && transactionType && (
        <View style={{ gap: 12 }}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700", textAlign: "center" }}>Does your ad look right?</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: 12 }}>
            <Text style={{ color: colors.muted, fontSize: 13 }}>Change:</Text>
            {PREVIEW_EDIT_TARGETS.map(({ target, label }) => (
              <Pressable
                key={target}
                onPress={() => {
                  setError(null);
                  setSellerTypeMissing(false);
                  editFromPreview(target);
                }}
                disabled={pending}
                accessibilityRole="button"
                accessibilityLabel={`Change ${label.toLowerCase()}`}
                style={{ minHeight: 44, justifyContent: "center", opacity: pending ? 0.5 : 1 }}
              >
                <Text style={{ color: colors.green, fontSize: 13, fontWeight: "700", textDecorationLine: "underline" }}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {/* What the actual browse-grid ListingCard will look like once this is posted — same
            * photo/badge/price/title/location/specs a buyer sees, not a plain text summary, so a
            * mistake (wrong cover photo, an odd-reading price, a spec that didn't come through) is
            * obvious here rather than after the ad is already live. Matches the web wizard's own
            * ListingPreviewCard. */}
          <View style={{ width: "100%", maxWidth: 360, alignSelf: "center" }}>
            <ListingPreviewCard
              photoUris={photoUris}
              category={category}
              transactionType={transactionType}
              title={title}
              price={price}
              priceUnit={priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : undefined}
              priceArea={priceArea}
              priceQualifier={priceQualifier}
              areaName={areaQuery}
              cityName={cityOptions.find((c) => c.id === cityId)?.name ?? ""}
              attributes={attributes}
              featured={!!boostIntent}
            />
          </View>

          {showPublishPanelOnReview && previewBoostDisplay && category && planPricingSettings && (
            <BoostPlanSelector
              pricing={previewBoostDisplay}
              value={selectedBoostPlan}
              onChange={chooseBoostPlan}
              category={category}
              platformFeeSettings={planPricingSettings.platformFee}
              showBoostOptions={showBoostOnReview}
              onSkipAttempt={handleBoostSkipAttempt}
            />
          )}

          {showBoostRecovery && previewBoostDisplay && (
            <BoostRecoveryDialog
              pricing={previewBoostDisplay}
              effectiveness={planPricingSettings?.boostEffectiveness ?? null}
              onApplyFeature={handleBoostRecoveryApplyFeature}
              onCancel={handleBoostRecoveryCancel}
            />
          )}

          {(error || publishCheckoutError) && (
            <Text style={{ color: "#c0554b", fontSize: 13 }}>{error ?? publishCheckoutError}</Text>
          )}

          {(accessToken ?? postAccessToken) ? (
            <AlertChannelPicker accessToken={(accessToken ?? postAccessToken)!} featured={!!boostIntent} featuredSelectable={showBoostOnReview} onChange={setAlertChoice} />
          ) : null}

          {savedAtPreview && !publishCheckoutError ? (
            <Text style={{ color: colors.muted, fontSize: 12 }}>Your ad is saved. Nobody else can see it until you post it.</Text>
          ) : null}

          <Text style={{ color: colors.muted, fontSize: 12 }}>
            Your phone/email may be shown to users who unlock this listing&rsquo;s contact details.
          </Text>

          <View style={styles.navRow}>
            <Pressable onPress={onSubmit} disabled={pending || !alertChoice.ready} style={[styles.submitButton, { backgroundColor: colors.green, opacity: pending || !alertChoice.ready ? 0.6 : 1 }]}>
              <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 14 }} numberOfLines={1}>
                {(pending ? postAdButtonProgressText(uploadProgress) : null) ??
                  (publishTotalRupees <= 0
                    ? "Post ad"
                    : // The App Store's own prices are listed above; the admin's rupee figure is not what the iPhone charges.
                      Platform.OS === "ios"
                      ? "Pay and publish"
                      : `Pay ${market.currencySymbol}${publishTotalRupees} and publish`)}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {step === "offer" && createdListing && (
        <View style={{ alignItems: "center", gap: 20, paddingTop: 8 }}>
          <View style={{ alignItems: "center", gap: 8 }}>
            <Text style={{ fontFamily: "serif", fontSize: 20, fontWeight: "700", color: colors.text, textAlign: "center" }}>
              Show your ad to more {audienceFor(createdListing.category, createdListing.transactionType)}?
            </Text>
            <Text style={{ fontSize: 13, color: colors.muted, textAlign: "center" }}>
              Featured ads get a gold badge, priority placement and instant message alerts. It&rsquo;s optional — your ad stays up either way.
            </Text>
          </View>
          <View
            style={{
              width: "100%",
              flexDirection: confirmationSideBySide ? "row" : "column",
              alignItems: confirmationSideBySide ? "flex-start" : "stretch",
              gap: 16,
            }}
          >
            <View style={{ flex: confirmationSideBySide ? 1 : undefined, gap: 8 }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.muted, textAlign: "center" }}>Your ad today</Text>
                <ListingPreviewCard
                  photoUris={photoUris}
                  category={createdListing.category}
                  transactionType={createdListing.transactionType}
                  title={title}
                  price={price}
                  priceUnit={priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : undefined}
                  priceArea={priceArea}
                  priceQualifier={priceQualifier}
                  areaName={areaQuery}
                  cityName={cityOptions.find((c) => c.id === cityId)?.name ?? ""}
                  attributes={attributes}
                />
              <Text style={{ fontSize: 12, color: colors.muted, textAlign: "center" }}>Standard placement, without the gold badge.</Text>
            </View>
            <View style={{ flex: confirmationSideBySide ? 1 : undefined, gap: 8 }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.gold, textAlign: "center" }}>Your ad with Featured</Text>
                <ListingPreviewCard
                  photoUris={photoUris}
                  category={createdListing.category}
                  transactionType={createdListing.transactionType}
                  title={title}
                  price={price}
                  priceUnit={priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : undefined}
                  priceArea={priceArea}
                  priceQualifier={priceQualifier}
                  areaName={areaQuery}
                  cityName={cityOptions.find((c) => c.id === cityId)?.name ?? ""}
                  attributes={attributes}
                  featured
                />
              <Text style={{ fontSize: 12, color: colors.muted, textAlign: "center" }}>
                Gold badge and priority placement, and your photos cycle on the card.
              </Text>
            </View>
          </View>
          <View style={[styles.boostCard, { borderColor: colors.gold, backgroundColor: colors.surfaceAlt, gap: 8 }]}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>Featured gets you:</Text>
            {featuredBenefits(leadContactOn, market.id).map((text) => (
              <View key={text} style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                <Icon name="featured" size={14} color={colors.green} />
                <Text style={{ flex: 1, fontSize: 13, color: colors.textSoft }}>{text}</Text>
              </View>
            ))}
          </View>
          {Platform.OS === "ios" ? (
            <>
              <View
                style={{
                  width: "100%",
                  flexDirection: confirmationSideBySide ? "row" : "column",
                  alignItems: confirmationSideBySide ? "flex-start" : "stretch",
                  gap: 16,
                }}
              >
              {/* Same before/after preview as the Android card below (docs/plans/post-first-featured-upsell.md);
                * the price in the sheet this opens is still Apple's own, never the admin plan's. */}
                            <View style={{ flex: confirmationSideBySide ? 1 : undefined, gap: 8 }}>
              <View style={[styles.boostCard, { borderColor: colors.gold, backgroundColor: colors.surfaceAlt }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
                  <Icon name="boost" size={17} color={colors.gold} />
                  <Text style={{ fontFamily: "serif", fontWeight: "700", fontSize: 15, color: colors.text }}>
                    Reach more {audienceFor(createdListing.category, createdListing.transactionType)}, faster
                  </Text>
                </View>
                {iosBoostDone ? (
                  <Text style={{ marginTop: 16, textAlign: "center", color: colors.green, fontWeight: "700", fontSize: 14 }}>
                    Your ad is featured
                  </Text>
                ) : (
                  <Pressable
                    onPress={() => setIosBoostOpen(true)}
                    style={[styles.submitButton, { backgroundColor: colors.green, marginTop: 16 }]}
                  >
                    <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 14 }}>Feature this listing</Text>
                  </Pressable>
                )}
              </View>
                              <Pressable
                  onPress={() => setStep("success")}
                  style={{ alignItems: "center", paddingVertical: 6 }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.muted }}>No thanks, continue</Text>
                </Pressable>
              </View>
              </View>
              <IosBoostSheet
                visible={iosBoostOpen}
                listingId={createdListing.id}
                category={createdListing.category}
                onClose={() => setIosBoostOpen(false)}
                onPurchased={() => {
                  setIosBoostDone(true);
                  setShowRegenerateBanner(true);
                  setStep("success");
                }}
              />
            </>
          ) : (
            postAccessToken && (
                <View
                  style={{
                    width: "100%",
                    flexDirection: confirmationSideBySide ? "row" : "column",
                    alignItems: confirmationSideBySide ? "flex-start" : "stretch",
                    gap: 16,
                  }}
                >
                  {/* Shows what the optional upgrade changes on the already-live ad — see
                    * docs/plans/post-first-featured-upsell.md. Preview first (left on tablets),
                    * Featured selection after it (right on tablets). */}
                                    <View style={{ flex: confirmationSideBySide ? 1 : undefined, gap: 8 }}>
                  <BoostBundleCard
                    listingId={createdListing.id}
                    category={createdListing.category}
                    transactionType={createdListing.transactionType}
                    accessToken={postAccessToken}
                    onActivating={() => {
                      setBundleActivating(true);
                      setShowRegenerateBanner(true);
                      setStep("success");
                    }}
                    onCancelled={() => setStep("success")}
                    effectiveness={planPricingSettings?.boostEffectiveness ?? null}
                  />
                                  <Pressable
                    onPress={() => setStep("success")}
                    style={{ alignItems: "center", paddingVertical: 6 }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "700", color: colors.muted }}>No thanks, continue</Text>
                  </Pressable>
                  </View>
                </View>
            )
          )}
        </View>
      )}

      {step === "success" && createdListing && (
        <View style={{ alignItems: "center", gap: 20, paddingTop: 8 }}>
          <View style={{ alignItems: "center", gap: 8 }}>
            <View style={[styles.celebrateCircle, { backgroundColor: `${colors.green}1a` }]}>
              <Icon name="celebrate" size={26} color={colors.green} />
            </View>
            {createdListing.publishState === "scheduled" && createdListing.publishAt && !createdListing.isBoosted ? (
              <>
                <Text style={{ fontFamily: "serif", fontSize: 20, fontWeight: "700", color: colors.text, textAlign: "center" }}>
                  Your ad is posted!
                </Text>
                <Text style={{ fontSize: 13, color: colors.muted, textAlign: "center" }}>
                  It goes live at {goLiveTimeText(createdListing.publishAt)}, when it becomes visible to{" "}
                  {audienceFor(createdListing.category, createdListing.transactionType)} searching your area. Make it
                  Featured to go live right now.
                </Text>
              </>
            ) : (
              <>
                <Text style={{ fontFamily: "serif", fontSize: 20, fontWeight: "700", color: colors.text, textAlign: "center" }}>
                  Your ad is live!
                </Text>
                <Text style={{ fontSize: 13, color: colors.muted, textAlign: "center" }}>
                  It&rsquo;s now visible to {audienceFor(createdListing.category, createdListing.transactionType)} searching your area.
                </Text>
              </>
            )}
          </View>

          {boostIntent && (boostCheckoutPending || boostCheckoutOutcome === "failed") ? (
            // Only where an ad may go live before payment: Featured chosen on Preview is paid afterwards.
              <View style={[styles.boostCard, { borderColor: colors.gold, backgroundColor: colors.surfaceAlt }]}>
                {boostCheckoutPending ? (
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
                    <ActivityIndicator color={colors.green} />
                    <Text style={{ color: colors.green, fontWeight: "700", fontSize: 14 }}>Finishing your Feature purchase…</Text>
                  </View>
                ) : (
                  <>
                    <Text style={{ fontSize: 13, color: colors.textSoft, marginBottom: 12 }}>
                      {`Payment for your ${boostIntent.duration}-day Feature didn’t go through.`}
                    </Text>
                    <Pressable onPress={retryBoostCheckout} style={[styles.submitButton, { backgroundColor: colors.green }]}>
                      <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 14 }}>Finish featuring this listing</Text>
                    </Pressable>
                  </>
                )}
              </View>
          ) : bundleActivating ? (
            <View style={[styles.boostCard, { borderColor: colors.gold, backgroundColor: colors.surfaceAlt, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }]}>
              <Icon name="boost" size={16} color={colors.green} />
              <Text style={{ color: colors.green, fontWeight: "700", fontSize: 14 }}>Featuring…</Text>
            </View>
          ) : market.paymentsEnabled &&
            !showRegenerateBanner &&
            !iosBoostDone &&
            !createdListing.isBoosted &&
            // On Android a chosen Featured was paid along with publishing; on iPhone it is a second purchase that may not have gone through.
            (Platform.OS === "ios" || !boostIntent) ? (
            <Pressable
              onPress={() => setStep("offer")}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3, paddingVertical: 6 }}
            >
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.green }}>Make it Featured</Text>
              {/* A vector icon, not a "→" text glyph: some Android fonts lack the arrow and draw "'n". */}
              <Icon name="chevronRight" size={13} color={colors.green} />
            </Pressable>
          ) : null}

          {showRegenerateBanner && (
            <View style={[styles.boostCard, { borderColor: colors.gold, backgroundColor: colors.surfaceAlt, gap: 10 }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <Text style={{ flex: 1, fontSize: 13, fontWeight: "700", color: colors.text }}>
                  {featuredPending
                    ? "✨ Activating your Featured benefits…"
                    : `✨ Your ad is now Featured — you can add up to ${PHOTO_LIMITS.elevated.maxPhotos} photos and 5 videos (up to 3 minutes each).`}
                </Text>
                <Pressable onPress={() => setShowRegenerateBanner(false)}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: colors.muted }}>Dismiss</Text>
                </Pressable>
              </View>
              {!featuredPending && (
                <Pressable
                  onPress={() => router.push(`/my-listings/${createdListing.id}/edit`)}
                  style={[styles.submitButton, { backgroundColor: colors.green }]}
                >
                  <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 14 }}>Add more photos / videos</Text>
                </Pressable>
              )}
              {aiWriterAvailable && (
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>
                  Want a richer AI description with nearby landmarks?
                </Text>
              )}

              {aiWriterAvailable && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  {market.indiaContent && (
                  <Pressable
                    onPress={() => setLanguagePickerOpen((open) => !open)}
                    style={[styles.readOnlyRow, { borderColor: colors.border, backgroundColor: colors.surface, marginBottom: 0 }]}
                  >
                    <Text style={{ fontSize: 13, color: colors.text }}>
                      {secondLanguageChoice ? `+ ${INDIAN_LANGUAGE_LABELS[secondLanguageChoice]}` : "English only"}
                    </Text>
                  </Pressable>
                  )}
                  <Pressable
                    onPress={() =>
                      void handleGenerateCopy("description", {
                        listingId: createdListing.id,
                        secondLanguage: secondLanguageChoice || undefined,
                      })
                    }
                    disabled={generatingDescription}
                    style={[styles.submitButton, { backgroundColor: colors.green, opacity: generatingDescription ? 0.6 : 1 }]}
                  >
                    <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 13 }}>
                      {generatingDescription
                        ? "Generating…"
                        : regeneratedDescriptionReady
                          ? "✨ AI Regenerate"
                          : "✨ AI Generate"}
                    </Text>
                  </Pressable>
                </View>
              )}

              {aiWriterAvailable && languagePickerOpen && (
                <View style={[styles.readOnlyRow, { flexDirection: "column", alignItems: "stretch", borderColor: colors.border, backgroundColor: colors.surface }]}>
                  <Pressable onPress={() => { setSecondLanguageChoice(""); setLanguagePickerOpen(false); }} style={{ paddingVertical: 8 }}>
                    <Text style={{ fontSize: 13, color: colors.text }}>English only</Text>
                  </Pressable>
                  {INDIAN_LANGUAGES.map((lang) => (
                    <Pressable key={lang} onPress={() => { setSecondLanguageChoice(lang); setLanguagePickerOpen(false); }} style={{ paddingVertical: 8 }}>
                      <Text style={{ fontSize: 13, color: colors.text }}>+ {INDIAN_LANGUAGE_LABELS[lang]}</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {aiGenerateError ? <Text style={{ fontSize: 12, color: "#b3413a" }}>{aiGenerateError}</Text> : null}

              {regeneratedDescriptionReady && (
                <View style={{ gap: 8 }}>
                  {secondLanguageDescription !== null && secondLanguageChoice ? (
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <Pressable
                        onPress={() => switchDescriptionLang("en")}
                        style={{
                          paddingVertical: 4,
                          paddingHorizontal: 10,
                          borderRadius: 999,
                          backgroundColor: activeDescriptionLang === "en" ? colors.green : colors.surface,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "700", color: activeDescriptionLang === "en" ? colors.onGreen : colors.muted }}>
                          English
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => switchDescriptionLang(secondLanguageChoice)}
                        style={{
                          paddingVertical: 4,
                          paddingHorizontal: 10,
                          borderRadius: 999,
                          backgroundColor: activeDescriptionLang === secondLanguageChoice ? colors.green : colors.surface,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "700",
                            color: activeDescriptionLang === secondLanguageChoice ? colors.onGreen : colors.muted,
                          }}
                        >
                          {INDIAN_LANGUAGE_LABELS[secondLanguageChoice]}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                  <TextInput
                    value={description}
                    onChangeText={typeDescription}
                    multiline
                    numberOfLines={5}
                    textAlignVertical="top"
                    style={[styles.input, { minHeight: 100, borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
                  />
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Pressable
                      onPress={() => void applyRegeneratedDescription()}
                      disabled={regenerateApplying}
                      style={[styles.submitButton, { backgroundColor: colors.green, opacity: regenerateApplying ? 0.6 : 1 }]}
                    >
                      <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 13 }}>
                        {regenerateApplying ? "Saving…" : "Apply to my ad"}
                      </Text>
                    </Pressable>
                    {regenerateApplied ? (
                      <Text style={{ fontSize: 12, fontWeight: "700", color: colors.green }}>Saved ✓</Text>
                    ) : null}
                  </View>
                </View>
              )}
            </View>
          )}

          <OwnerWhatsAppShare listing={createdListing} />

          {/* Below the Featured offer and the share card, never above them: this screen is where most Featured sales happen
              (docs/plans/post-ad-experience-feedback.md). The BFF needs the owner, so only for a logged-in poster. */}
          {accessToken ? <PostFeedbackForm accessToken={accessToken} listingId={createdListing.id} source="success_screen" /> : null}

          {/* A real push (not the replace() this used to do straight out of onSubmit) — see this
              screen's own header comment for why that mattered: it's what makes the listing's
              back arrow have somewhere to return to. */}
          <Pressable
            onPress={() => router.push(`/listing/${createdListing.id}`)}
            style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
          >
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.muted }}>View my ad</Text>
            <Icon name="chevronRight" size={12} color={colors.muted} />
          </Pressable>

        </View>
      )}
    </KeyboardAwareScrollView>
    )}
    {step === "details" && detailsReady && !showGuided && (
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: 12,
          paddingTop: 10,
          paddingBottom: 12,
          gap: 8,
          backgroundColor: colors.bg,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        {checklistOpen && issues.length > 0 && (
          <ScrollView style={{ maxHeight: 180 }} contentContainerStyle={{ gap: 8 }}>
            {issues.map((issue) => (
              <Pressable
                key={issue.target + issue.text}
                onPress={() => {
                  setChecklistOpen(false);
                  goToTarget(issue.target);
                  reportFieldEvent("chip_tapped", { field: issue.target, left: issues.length });
                }}
                accessibilityRole="button"
              >
                <Text style={{ color: colors.text, fontSize: 14 }}>
                  <Text style={{ color: "#b3413a" }}>• </Text>
                  {issue.text}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
        {issues.length > partIssues.length && (
          <Pressable onPress={() => setChecklistOpen((open) => !open)} accessibilityRole="button">
            <Text style={{ color: colors.green, fontWeight: "700", fontSize: 13 }}>
              {checklistOpen ? "Hide list" : `To post, you need ${issues.length} things: see all`}
            </Text>
          </Pressable>
        )}
        {partIssues.length > 0 && (
          <Pressable
            onPress={onChipTap}
            accessibilityRole="button"
            accessibilityLabel={`${partIssues.length} left on this screen. Next: ${partIssues[0].text}`}
            style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
          >
            <Text style={{ color: "#b3413a", fontWeight: "700", fontSize: 13 }}>{partIssues.length} left</Text>
            <Text style={{ color: colors.muted, fontSize: 13, flex: 1 }} numberOfLines={1}>
              Next: {partIssues[0].text}
            </Text>
          </Pressable>
        )}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable
            onPress={onPartBack}
            style={[styles.reviewButton, { borderWidth: 1, borderColor: colors.border, flex: 1, alignItems: "center", paddingHorizontal: 12 }]}
          >
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>Back</Text>
          </Pressable>
          <Pressable
            onPress={onPartNext}
            style={[
              styles.reviewButton,
              // Outlined while things are left on this screen: it names the first one and stays tappable (the tap scrolls to it).
              partIssues.length > 0
                ? { borderWidth: 1.5, borderColor: colors.green, flex: 2, alignItems: "center", paddingHorizontal: 12 }
                : { backgroundColor: colors.green, flex: 2, alignItems: "center", paddingHorizontal: 12 },
            ]}
          >
            <Text style={{ color: partIssues.length > 0 ? colors.green : colors.onGreen, fontWeight: "700", fontSize: 14 }} numberOfLines={1}>
              {partIssues.length > 0 ? previewButtonLabel(partIssues) : detailsPart < 2 ? "Next" : "Preview Ad"}
            </Text>
          </Pressable>
        </View>
      </View>
    )}
    </View>

    {/* One sheet reused by every collapsed select, driven by `openField` — a modal per field would
        mount a dozen sheets for a form the user mostly scrolls past. Sits outside the ScrollView
        so it isn't clipped by it. */}
    <BottomSheetModal
      ref={optionSheetRef}
      snapPoints={["50%"]}
      backgroundStyle={{ backgroundColor: colors.surface }}
      onDismiss={() => setOpenField(null)}
    >
      <BottomSheetView style={styles.optionSheet}>
        <Text style={[styles.optionSheetTitle, { color: colors.text }]}>{openField?.label}</Text>
        {openField?.options?.map((opt) => {
          const multi = openField.type === "multi-select";
          const current = attributes[openField.key];
          const selected = multi
            ? Array.isArray(current) && current.includes(opt.value)
            : current === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => {
                if (multi) {
                  // Stays open: picking one tenant type usually means picking another, and a sheet
                  // that closes on every tap would have to be reopened for each.
                  toggleMulti(openField.key, opt.value);
                } else {
                  setAttributes((prev) => ({ ...prev, [openField.key]: opt.value }));
                  optionSheetRef.current?.dismiss();
                }
              }}
              style={styles.optionRow}
            >
              <Text style={{ color: colors.text, fontSize: 15, flex: 1 }}>{opt.label}</Text>
              {selected && <Icon name="check" size={15} color={colors.green} />}
            </Pressable>
          );
        })}
        {openField?.type === "multi-select" && (
          <Pressable
            onPress={() => optionSheetRef.current?.dismiss()}
            style={[styles.doneButton, { backgroundColor: colors.green }]}
          >
            <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 14 }}>Done</Text>
          </Pressable>
        )}
      </BottomSheetView>
    </BottomSheetModal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48 },
  stepper: { flexDirection: "row", flexWrap: "wrap", marginBottom: 20 },
  celebrateCircle: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  boostCard: { width: "100%", borderWidth: 1, borderRadius: 16, padding: 18 },
  label: { fontSize: 13, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  optionButton: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1.5, borderRadius: 10, padding: 14 },
  groupHeading: { fontSize: 12, fontWeight: "700", letterSpacing: 0.6 },
  readOnlyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 9,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  aiGenerateButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginTop: 6,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    // A filled bar with a green rule down its left edge: at a glance the seller can see where one
    // group of fields ends and the next begins while scrolling, which a plain small-caps line
    // above a divider did not achieve.
    borderLeftWidth: 3,
    borderRadius: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginTop: 22,
    marginBottom: 10,
    overflow: "hidden",
  },
  fieldError: { color: "#c0554b", fontSize: 12, marginTop: 4 },
  // Two equal columns. A lone last field keeps its half width instead of stretching across the row, so every field in a group
  // lines up with the one above it.
  attrGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  attrCell: { width: "48%" },
  attrGroup: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 16 },
  attrGroupHeading: { fontSize: 11.5, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginTop: 12 },
  // "Posted by" (fromBroker) alone gets the full row — same reasoning as the website's own
  // `col-span-full` for it. Squeezed into the usual 47% cell, "Broker / Agent" (POSTED_BY_FORM_
  // OPTIONS' swapped-in label, 15 chars) truncated: isSegmented's <=12-char check only ever saw
  // the field's real config options ("Yes"/"No"), never the longer label rendered in their place.
  attrCellFull: { width: "100%" },
  counter: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 9, overflow: "hidden" },
  counterButton: { paddingVertical: 9, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  optionSheet: { paddingHorizontal: 20, paddingBottom: 24 },
  optionSheetTitle: { fontWeight: "700", fontSize: 17, marginBottom: 12 },
  optionRow: { flexDirection: "row", alignItems: "center", paddingVertical: 13 },
  doneButton: { borderRadius: 8, paddingVertical: 13, alignItems: "center", marginTop: 12 },
  segmented: { flexDirection: "row", borderWidth: 1, borderRadius: 9, overflow: "hidden" },
  segment: { flex: 1, paddingVertical: 10, paddingHorizontal: 6, alignItems: "center", justifyContent: "center" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14 },
  input: { borderWidth: 1, borderRadius: 9, paddingVertical: 12, paddingHorizontal: 14, fontSize: 14 },
  suggestionsBox: { borderWidth: 1, borderRadius: 9, marginTop: 6, overflow: "hidden" },
  suggestionRow: { paddingVertical: 10, paddingHorizontal: 14 },
  divider: { borderTopWidth: 1, paddingTop: 12, marginTop: 8, gap: 4 },
  // Dashed and taller than a plain button: it reads as "put something here" rather than as
  // another action competing with Continue, and photos are what decide whether a listing gets
  // opened at all.
  photoButton: { borderWidth: 1.5, borderStyle: "dashed", borderRadius: 12, paddingVertical: 20, alignItems: "center", gap: 6 },
  photoThumb: { width: 90, height: 90, borderRadius: 8 },
  videoThumb: {
    width: 90,
    height: 90,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  removeBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  // Was space-between, when this row still held a "Back" link on the left (now the header's
  // job) alongside the step's primary action — flex-end keeps that action anchored right.
  navRow: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", marginTop: 16 },
  reviewButton: { borderRadius: 8, paddingVertical: 12, paddingHorizontal: 24 },
  submitButton: { borderRadius: 8, paddingVertical: 12, paddingHorizontal: 28, alignItems: "center" },
  reviewBox: { borderWidth: 1, borderRadius: 10, padding: 16 },
});
