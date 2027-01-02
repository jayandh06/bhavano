"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import dynamic from "next/dynamic";
import Link from "next/link";
import type {
  BoostPlanSelection,
  City,
  CreateListingInput,
  ListingCategory,
  ListingDetailDto,
  ReverseGeocodeResultDto,
  SellerType,
  TransactionType,
} from "@bhavano/types";
import { boostOptionFor, buildDisplayBoostPricing, defaultBoostDuration, offeredBoostDurations } from "@bhavano/types/boostPricing";
import type { BoostPriceSettings } from "@bhavano/types/boostPricing";
import type { BoostEffectivenessDto } from "@bhavano/types/boostEffectiveness";
import type { InstantAlertsPriceSettings } from "@bhavano/types/instantAlertsPricing";
import {
  brokerageFeeNote,
  CATEGORY_FIELD_CONFIG,
  categoryFieldsFor,
  defaultAttributesFor,
  fieldIsVisible,
  listingCompleteness,
  pruneHiddenAttributes,
} from "@bhavano/types/categoryFields";
import { goLiveTimeText } from "@bhavano/types/goLive";
import { fromBrokerDefault, hasFromBrokerField, sellerTypeFromBroker } from "@bhavano/types/sellerType";
import { areaUnitShortLabel, formatArea, type AreaUnit } from "@bhavano/types/areaUnit";
import {
  AREA_NAME_MAX_LENGTH,
  clampPrice,
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  maxPriceFor,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
} from "@bhavano/types/listingLimits";
import { listingPriceIssue } from "@bhavano/types/priceBounds";
import { marketPostCategoryGroups, marketPostCategories } from "@bhavano/types/postCategories";
import { reverseGeocodeAction } from "@/app/actions/locations";
import { AdminTestScenarios } from "./AdminTestScenarios";
import { AdminFormVersionSwitch } from "./AdminFormVersionSwitch";
import { PostExitPrompt } from "./PostExitPrompt";
import { scenarioAttributes, scenarioById, scenarioCopy, scenarioPhotos, scenarioPrice, scenarioQualifier } from "@/lib/postAdScenarios";
import { allowsPerUnitPrice, postableTransactionTypes } from "@bhavano/types/postingRules";
import { getPriceQualifierOptions, PRICE_ON_REQUEST_CATEGORIES, showsAnnualRate } from "@bhavano/types/priceQualifiers";
import type { VideoEntitlement } from "@bhavano/types/videoLimits";
import { MAX_VIDEO_BYTES } from "@bhavano/types/videoLimits";
import { MAX_PHOTOS, MIN_PHOTOS, PHOTO_LIMITS } from "@bhavano/types/photoLimits";
import { POST_FOR_ME_PATH } from "@bhavano/types/support";
import { audienceFor } from "@bhavano/types/audience";
import { reportPostAction } from "@/lib/postActionTrail";
import { reportPostFieldEvent } from "@/lib/postFieldTrail";
import type { PinSetMethod } from "@bhavano/types/postFieldEvents";
import { suggestListingTitle } from "@bhavano/types/listingTitleSuggestion";
import { citySlug as toCitySlug } from "@bhavano/types/citySlug";
import { reuseAttributes, type LastListingDetailsDto } from "@bhavano/types/listingReuse";
import { attributeKeyForTarget, scrollToTarget } from "@/lib/postDetailsFocus";
import { postDetailsIssues, previewButtonLabel } from "@bhavano/types/postDetailsIssues";
import { featuredBenefits } from "@bhavano/types/featuredBenefits";
import { getAccessTokenAction } from "@/app/actions/auth";
import { getUserContactAction, saveAlertPrimaryChannelAction } from "@/app/actions/users";
import { fetchAiGenerateUsageAction, fetchAiWriterAvailableAction, generateListingCopyAction } from "@/app/actions/ai";
import { suggestListingDescription } from "@bhavano/types/listingDescriptionSuggestion";
import { GUIDED_SUMMARY, NEW_GUIDED_PROGRESS, type GuidedProgress } from "@bhavano/types/guidedPost";
import { INDIAN_LANGUAGE_LABELS, INDIAN_LANGUAGES, type AiGenerateUsageDto, type IndianLanguage } from "@bhavano/types/listingCopyAssist";
import { reportClientErrorAction } from "@/app/actions/clientErrors";
import {
  createAssistedListingAction,
  releasePostedConfirmationAction,
  createListingAction,
  savePhotosLaterListingAction,
  savePreviewListingAction,
  fetchMyListingAction,
  updateListingAction,
  lastListingDetailsAction,
  uploadPhotoAction,
} from "@/app/actions/listings";
import {
  AssistedClaimLinkPanel,
  AssistedSellerPanel,
  EMPTY_ASSISTED_SELLER,
  assistedSellerProblem,
  type AssistedSeller,
} from "./AssistedSellerPanel";
import { listingPublishCheckoutTotalRupees, listingPublishRequiresCheckout } from "@bhavano/types/listingPublishPricing";
import { platformFeeApplies, platformFeeFor, postingFeeLabel, postingFeeRange } from "@bhavano/types/platformFeePricing";
import { PreviewEditLinks, PreviewFeeOnlyButton, PreviewFeeOnlyDialog, PreviewPayBox, PreviewPayTrust, type PreviewEditTarget } from "./PreviewPayBox";
import type { PlatformFeeSettings } from "@bhavano/types/platformFeePricing";
import { startListingPublishCheckout } from "@/lib/listingPublishCheckout";
import { NEEDS_LOGIN_ERROR, PHONE_VERIFICATION_REQUIRED_MESSAGE } from "@/lib/postAdErrors";
import {
  cancelListingPublishCheckoutAction,
  fetchPostAdPlanPricingAction,
} from "@/app/actions/payments";
import { startBoostCheckout } from "@/lib/boostCheckout";
import { useAuthGate } from "./AuthGateProvider";
import { CategoryFieldsAccordion, type FieldFeedback } from "@/components/home/CategoryFieldsAccordion";
import {
  getPostFormViewerKey,
  postFormTrackLabel,
  resolvePostFormVariant,
  type PostFormTrackLabel,
  type PostFormVariant,
} from "@/lib/postFormVariant";
import { issueForTarget, requiredAttributeStates, requiredState } from "@/lib/requiredFieldState";
import { ListingSlotCapPrompt } from "@/components/home/ListingSlotCapPrompt";
import type { ListingSlotCapErrorBody } from "@bhavano/types/listingSlots";
import { pushDataLayerEvent } from "@/lib/gtm";
import { formatMoney, toE164 } from "@bhavano/types/market";
import { buildListingPath } from "@/lib/listingPath";
import {
  fieldClass,
  labelClass,
  outlineButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/lib/formStyles";
import { uploadVideoDirect } from "@/lib/videoUpload";
import { runWithConcurrency } from "@bhavano/types/concurrencyPool";
import {
  PHOTO_ACCEPT,
  PHOTO_SIZE_LABEL,
  VIDEO_SIZE_LABEL,
  videoTooLargeMessage,
} from "@/lib/uploadLimits";
import { offersFilesFallback, photoRejectField, preparePhoto } from "@/lib/shrinkPhoto";
import {
  clearPostAdDraft,
  draftBelongsToThisTab,
  inMemoryCopy,
  loadPostAdDraft,
  releaseDraftFromThisTab,
  savePostAdDraftFields,
  savePostAdDraftPhotos,
} from "@/lib/postAdDraft";
import { BoostBundlePicker } from "./BoostBundlePicker";
import { BoostPlanSelector } from "./BoostPlanSelector";
import { BoostRecoveryDialog } from "./BoostRecoveryDialog";
import { ListingPreviewCard } from "./ListingPreviewCard";
import { OwnerWhatsAppShare } from "./OwnerWhatsAppShare";
import { PostFeedbackForm } from "./PostFeedbackForm";
import { GetAppCard } from "./GetAppCard";
import { PerUnitTotalHint, PriceWordsHint } from "./PriceWithWords";
import { LocationMapPicker } from "./LocationMapPicker";
import { LocationSpotPicker } from "./LocationSpotPicker";
import { resolveLocationMapVariant, type LocationMapVariant } from "@/lib/locationMapVariant";
import { pinSettledDetail, recordPinMove, type PinTrack } from "@bhavano/types/pinTrack";
import { SelectField } from "./SelectField";
import { Icon, isIconName } from "./Icon";
import { AlertChannelPicker, type AlertChannelChoice } from "./AlertChannelPicker";
import { PhotoFilesFallback } from "./PhotoFilesFallback";
import { UploadZone } from "./UploadZone";
import { useMarket } from "@/lib/useMarket";
import { underBasePath, withBasePath } from "@/lib/basePath";
import { isMarketCategory } from "@bhavano/types/market";
import { AnnualRateInput } from "./AnnualRateInput";


// Only the visitors given the guided questions download them.
const GuidedPostFlow = dynamic(() => import("./GuidedPostFlow").then((m) => m.GuidedPostFlow), {
  loading: () => <p className="min-h-[320px] text-[13px] text-muted">Loading…</p>,
});

// Same fallback BrowseListingsView.tsx uses — buildListingPath is relative, and the "Feedback"
// link below needs a full URL a support agent can open directly, no site context assumed.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://local.bhavano.com";

const ALLOWED_VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/3gpp",
  "video/x-matroska",
];

interface SelectedPhoto {
  file: File;
  previewUrl: string;
}

interface SelectedVideo {
  file: File;
  previewUrl: string;
  /** Read client-side via a hidden <video> element — a courtesy pre-check only. `undefined` means
   * the browser couldn't determine it (happens with some WebM/HEVC sources); the file is still
   * allowed through in that case and the server's ffprobe check is the real authority. */
  durationSec?: number;
}

/** Best-effort client-side duration read — resolves `undefined` rather than rejecting on any
 * failure, since a browser parsing quirk shouldn't block a possibly-valid file (see
 * SelectedVideo.durationSec doc comment). */
function readVideoDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement("video");
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(
        Number.isFinite(el.duration) && el.duration > 0
          ? el.duration
          : undefined,
      );
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(undefined);
    };
    el.src = url;
  });
}

const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  sell: "Sell",
  buy: "Buy",
  rent: "Rent out",
  lease: "Lease out",
};

/** The step tracker's own display/jump order — "success" has no entry (the tracker is hidden by
 * then) and isn't a place `jumpToStep` can send you back to anyway. */
const STEP_TRACKER_ORDER: Step[] = ["category", "details", "review"];

/** The intents offered on the first screen. "buy" is never postable (a browsing tab, not a lister's action). */
const INTENT_OPTIONS: TransactionType[] = ["sell", "rent", "lease"];

/** The first screen asks what the seller wants to do, then what they are listing. The old separate
 * "transactionType" step is gone (a draft saved on it resumes on this screen); "transactionType" stays in
 * the Step type only so the funnel trail and the admin's pageTrail decoder keep understanding old rows. */

type Step = "category" | "transactionType" | "details" | "review" | "offer" | "success";

/** The server's answer when this id's ad belongs to someone else (ListingsService.create). */
const OTHER_OWNERS_AD_MESSAGE = "This listing could not be created";

type SavedDraft = NonNullable<Awaited<ReturnType<typeof loadPostAdDraft>>>;

/** "saved today" / "saved yesterday" / "saved 3 days ago" (drafts expire after 7 days). */
function draftAgeLabel(savedAt: number): string {
  const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((startOfDay(Date.now()) - startOfDay(savedAt)) / 86_400_000);
  return days <= 0 ? "saved today" : days === 1 ? "saved yesterday" : `saved ${days} days ago`;
}

/** The Post/Save button's status text while `pending` — see docs/plans/posting-speed-and-progress.md.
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

/** Records a failure at the Preview/Publish step — as a `post_error` dataLayer event and as a
 * `/post/error?...` trail entry in admin's Page visits, so "reached the preview, never posted" can
 * be told apart from "hit an error on Publish". Until now only success was recorded, and an error
 * left no trace anywhere a person could look. The reason travels in the path's query string
 * (PageView stores nothing but a path) and is truncated; it's the same text the seller was shown,
 * never form contents. Also reported to Loki as a `client_error` (see below). */
function reportPostError(stage: string, message: string) {
  const reason = message.slice(0, 140);
  pushDataLayerEvent("post_error", { stage, message: reason });
  // Also to Loki (Grafana: {service="bff", app="web"} | json | message=~"post_error.*") through the
  // same path a UI crash takes. A handled error like this one never reaches error.tsx, so without
  // this it was visible only in the admin trail. Prefixed so it filters apart from real crashes.
  void reportClientErrorAction({
    message: `post_error [${stage}]: ${reason}`,
    url: typeof window !== "undefined" ? window.location.href : undefined,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
  }).catch(() => {
    // Best-effort — a failed error report must never surface as a second error.
  });
  void fetch(withBasePath("/api/analytics/pageview"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: `/post/error?stage=${encodeURIComponent(stage)}&reason=${encodeURIComponent(reason)}` }),
    keepalive: true,
  }).catch(() => {
    // Best-effort, same as StepTracker's own write.
  });
}

/** Same synthetic-pageview trick as reportPostError, for the boost recovery dialog
 * (docs/plans/boost-recovery-dialog.md) — GTM/GA4 sees these via pushDataLayerEvent at each call
 * site, but that's a separate system from the admin's own Page visits trail, which only reads
 * PageView rows. Decoded by the admin app's trailEntry() into readable text. */
type FeeOnlyNudgeTrigger = "back" | "exit" | "return";

/** Same trail entry trick as reportBoostRecoveryEvent, for the fee-only message on leaving Preview. */
function reportFeeOnlyNudgeEvent(event: "shown" | "paid" | "kept_featured" | "closed" | "back", trigger: FeeOnlyNudgeTrigger) {
  void fetch(withBasePath("/api/analytics/pageview"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: `/post/fee-only-nudge?event=${event}&trigger=${trigger}` }),
    keepalive: true,
  }).catch(() => {
    // Best-effort.
  });
}

function reportBoostRecoveryEvent(
  event: "shown" | "accepted" | "dismissed",
  trigger?: "idle" | "submit" | "skip" | "cancelled",
) {
  const query = trigger ? `event=${event}&trigger=${trigger}` : `event=${event}`;
  void fetch(withBasePath("/api/analytics/pageview"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: `/post/boost-recovery?${query}` }),
    keepalive: true,
  }).catch(() => {
    // Best-effort, same as reportPostError's own write.
  });
}

/** Same synthetic-pageview trick again, for the login wall (`post_login_required`'s two call
 * sites below) — until now only visible in GTM/GA4, invisible to the admin trail like
 * category/transactionType/details were before this doc. */
function reportLoginRequired(step: Step) {
  void fetch(withBasePath("/api/analytics/pageview"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: `/post/login-required?step=${encodeURIComponent(step)}` }),
    keepalive: true,
  }).catch(() => {
    // Best-effort, same as reportPostError's own write.
  });
}

/**
 * One `post_step_view` per step the user actually reaches, and resets scroll to the top of the
 * page on every step change.
 *
 * Without the scroll reset, a step reached after scrolling down on the previous one (picking the
 * last category in a long list, say) rendered with the new step's content starting wherever the
 * old scroll position happened to land — often mid-page or past the end of shorter steps, so the
 * next field to fill in was off-screen and easy to miss on a phone. Every step's content is short
 * enough that "back to the top" is always the right place to land, forward or via Back.
 *
 * Where people give up is the whole question on this page, and the only event fired until now was
 * `post_ad_success` — so a drop-off was visible in aggregate but never locatable. Fired on
 * arrival at a step rather than on the button that leaves the previous one, so a step reached by
 * the Back button counts the same as one reached going forward.
 *
 * Every step is an in-wizard step (URL stays `/post`), so SoftNavPageViews / middleware never
 * see any of them — a synthetic PageView is written for every one (not just Preview, as
 * before), so admin Page visits shows the full five-step trail per session, not just the tail
 * end of it. `entry` (which on-site link sent this visitor to `/post` — see
 * docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md) rides along on every one of
 * these, not just the first, so the funnel stays sliceable by entry point at any step, including
 * one reached after a page reload where the original `?from=` is long gone from the URL.
 *
 * `/post/success` is NOT written from here — createListingAction passes this session's id to
 * the BFF, which records it itself once the listing actually goes live. A fire-and-forget client
 * request after the fact silently dropped on a network blip / blocker / backgrounding, which is
 * exactly what a "did the post actually finish" signal cannot afford to miss.
 */
/** An on-screen keyboard takes far more than this share of a phone's height; browser bars coming and going take less. */
const KEYBOARD_CLOSED_RATIO = 0.85;

const STEP_SYNTHETIC_PATH: Record<Step, string | null> = {
  category: "/post/category",
  transactionType: "/post/transaction-type",
  details: "/post/details",
  review: "/post/preview",
  offer: "/post/offer",
  success: null,
};

function StepTracker({
  step,
  entry,
  loggedIn,
  form,
  map,
}: {
  step: Step;
  entry: string;
  loggedIn: boolean;
  form: PostFormTrackLabel;
  map: LocationMapVariant | null;
}) {
  useEffect(() => {
    window.scrollTo(0, 0);
    pushDataLayerEvent("post_step_view", { step, entry, loggedIn, form });

    const path = STEP_SYNTHETIC_PATH[step];
    if (!path) return;
    // `loggedIn` rides along too — whether the login wall (post_login_required) correlates with
    // entry point/platform is as much a funnel question as the step reached, and this is cheaper
    // than a second join against LoginEvent timestamps to approximate the same thing.
    void fetch(withBasePath("/api/analytics/pageview"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // `form` is which Details form the visitor was given (v1 or v2), so the admin funnel can compare the two. `map` is the same for the
      // location step (`locationMapVariant.ts`).
      body: JSON.stringify({ path: `${path}?from=${encodeURIComponent(entry)}&loggedIn=${loggedIn ? 1 : 0}&form=${form}${map ? `&map=${map}` : ""}` }),
      keepalive: true,
    }).catch(() => {
      // Offline or navigated away mid-flight — same stance as SoftNavPageViews.
    });
  }, [step, entry]);
  return null;
}

/** "Required" in words, not just an asterisk: sellers kept tapping Preview to find out what was needed (photos, title and
 * description were most of the blocked taps). Turns into a green tick once the field is satisfied. */
function RequiredPill({ done, text = "Required" }: { done?: boolean; text?: string }) {
  return done ? (
    <span className="ml-1.5 align-middle rounded-full bg-green/10 px-2 py-0.5 text-[11px] font-bold text-green">&#10003; Added</span>
  ) : (
    <span className="ml-1.5 align-middle rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-bold text-danger">{text}</span>
  );
}

function RequiredLabel({ text, done, pill }: { text: string; done?: boolean; pill?: string }) {
  return (
    <label className={labelClass}>
      {text} <RequiredPill done={done} text={pill} />
    </label>
  );
}

/** Right beside its field's label, not at the far end of the row — a control for *that specific
 * field* reads as attached to it only when it's actually adjacent to it. Gold, not the plain
 * muted secondaryButtonClass every other inline action here uses: this is the one button on this
 * step that does something no other control does (writes the field for you), and the quieter
 * style made it easy to miss sitting at the end of a 720px-wide row. Gold is already this app's
 * "something special is happening here" accent (the boost icon elsewhere uses the same color),
 * reused rather than inventing a second one. */
const aiGenerateButtonClass =
  "inline-flex items-center gap-1 text-[11px] font-bold text-[color:var(--gold)] border border-[color:var(--gold)]/50 bg-[color:var(--gold)]/10 rounded-full px-2.5 py-1 cursor-pointer disabled:opacity-50 shrink-0";

const optionButtonClass = (active: boolean) =>
  `flex items-center gap-2.5 w-full text-left border-[1.5px] rounded-[10px] px-4 py-3.5 text-sm font-bold text-text cursor-pointer ${
    active ? "border-green bg-surface-alt" : "border-border bg-surface"
  }`;

/** Buy/Sell/Rent/Lease — short, content-sized pills rather than the category step's full-width
 * left-aligned rows above. That layout suits a longer label sitting beside an icon; these are
 * one or two words with nothing else in the button, so stretching them edge-to-edge the same way
 * just left-anchored 2-of-3 grid cells for any category with fewer than three options (storage,
 * coworking, furniture) rather than reading as a deliberate row. Sized to content instead, in a
 * plain flex-start row — left-aligned like the rest of the wizard's steps, just no longer
 * stretched into empty grid columns that were never there for a two-option category. */
const transactionButtonClass = (active: boolean) =>
  `text-center border-[1.5px] rounded-[10px] px-5 py-2.5 text-sm font-bold text-text cursor-pointer min-w-[112px] ${
    active ? "border-green bg-surface-alt" : "border-border bg-surface"
  }`;

export function PostAdWizard({
  cities: initialCities,
  defaultCityId,
  accessToken,
  loggedIn,
  videoEntitlement,
  presetCategory,
  presetTransactionType,
  sellerType: profileSellerType,
  isAdmin = false,
  entry = "direct",
  formOverride = null,
  formV2Percent = 0,
  formGuidedPercent = 0,
  mapOverride = null,
  mapMovePercent = 0,
  leadContactOn = false,
  slotNotice,
}: {
  /** `?form=v1|v2|guided` on the post page: forces a version of the Details form, for testing. */
  formOverride?: PostFormVariant | null;
  /** Share of visitors (0 to 100) who get the redesigned Details form. See `postFormVariant.ts`. */
  formV2Percent?: number;
  /** Share of visitors (0 to 100) who get the guided questions instead of a form. */
  formGuidedPercent?: number;
  /** `?map=move|pin` on the post page: forces a version of the location step, for testing. */
  mapOverride?: LocationMapVariant | null;
  /** Share of visitors (0 to 100) whose location step moves the map under a fixed pin. See `locationMapVariant.ts`. */
  mapMovePercent?: number;
  /** Set by the post page when the signed-in seller already has every slot in use: shown on the first step so they learn it before filling in the form. */
  slotNotice?: ListingSlotCapErrorBody;
  cities: City[];
  defaultCityId?: string;
  /** Undefined for a logged-out visitor, who now gets the whole form — see `onSubmit`. */
  accessToken?: string;
  loggedIn: boolean;
  videoEntitlement: VideoEntitlement;
  /** From `/post?category=&transactionType=` (the homepage's AdLandingCard). Applied only when
   * there is no saved draft to resume — an unfinished ad the seller already typed wins. */
  presetCategory?: ListingCategory;
  presetTransactionType?: TransactionType;
  /** The profile's answer to "Owner or agent?". Null (never answered, or logged out) asks it on
   * the review step; once answered it's changed from the profile, not here. */
  sellerType: SellerType | null;
  /** Admin has seeker contact on: the Featured list says Featured owners see interested people's numbers. */
  leadContactOn?: boolean;
  /** Offers "Posting for someone else" — see AssistedSellerPanel. */
  isAdmin?: boolean;
  /** From `/post?from=<slug>` — which on-site link/button sent this visitor here (see
   * docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md). Threaded into every
   * step's synthetic PageView so the admin trail can answer "which entry point, which step" at
   * once, not just one or the other. "direct" covers a typed URL, bookmark, or back/forward —
   * anything with no `from` param. */
  entry?: string;
}) {
  const market = useMarket();
  const { requireLogin, requireVerifiedPhone } = useAuthGate();
  const [listingId, setListingId] = useState(() => crypto.randomUUID());
  // Which Details form this visitor sees (docs/plans/post-ad-simpler-form.md). Decided once, from a stable per-browser bucket, in
  // the initializer so the very first funnel event already carries it. On the server there is no storage, so it is "v1" there;
  // that is safe because the first steps look the same in both versions and the Details step only renders after a click.
  // Admins always get the redesigned form; their sessions are labelled `admin` in the funnel so they never count towards v1 vs v2.
  const [formVariant] = useState<PostFormVariant>(() => {
    // An admin's version needs no browser storage, so it is the same on the server and in the browser. That matters: the admin's version
    // switch is drawn on the first render, and a different value in the browser would leave the server's highlighted button in place.
    if (isAdmin) return resolvePostFormVariant({ isAdmin, override: formOverride, percent: formV2Percent, viewerKey: "" });
    return typeof window === "undefined"
      ? "v1"
      : resolvePostFormVariant({
          isAdmin,
          override: formOverride,
          percent: formV2Percent,
          guidedPercent: formGuidedPercent,
          viewerKey: getPostFormViewerKey(),
        });
  });
  /** Everything but the original form: the guided flow's "full form" is v2. */
  const newLook = formVariant !== "v1";
  // Only used on the Details step, after a click, so the server's "pin" never shows. The original form keeps its own map.
  const [locationMap] = useState<LocationMapVariant>(() =>
    typeof window === "undefined"
      ? "pin"
      : resolveLocationMapVariant({ isAdmin, override: mapOverride, percent: mapMovePercent, viewerKey: getPostFormViewerKey() }),
  );
  const [step, setStep] = useState<Step>("category");
  const [guided, setGuided] = useState<GuidedProgress>(NEW_GUIDED_PROGRESS);
  /** A "Change" link on Preview led to one guided question; finishing it goes straight back. */
  const [guidedBackToPreview, setGuidedBackToPreview] = useState(false);
  const [postedAs, setPostedAs] = useState<SellerType | null>(null);
  const [sellerTypeMissing, setSellerTypeMissing] = useState(false);
  const router = useRouter();
  /** Photos already stored on an earlier attempt of this same submit, by the picked file and the
   * slot (`photoNo`) it went into. When one photo of several fails (a weak connection, a damaged
   * file), tapping Post ad again sends only the photos that did not make it, instead of every photo
   * again. A different file, or the same file moved to another slot, is uploaded afresh. The
   * wizard's `listingId` is fixed for its lifetime, so a stored photo is still the right one. */
  const uploadedPhotosRef = useRef(new Map<File, { photoNo: number; hash: string; ext: string }>());
  const uploadedVideosRef = useRef(new Map<File, Awaited<ReturnType<typeof uploadVideoDirect>>>());
  // The save made on reaching Preview runs behind the screen; Post waits for it so the two never overlap.
  const previewSaveRef = useRef<Promise<void>>(Promise.resolve());
  const scenarioFilledRef = useRef(false);
  const [savedAtPreview, setSavedAtPreview] = useState(false);
  const sellerTypeRef = useRef<HTMLDivElement | null>(null);
  const photoSectionRef = useRef<HTMLDivElement | null>(null);
  const [assistedSeller, setAssistedSeller] = useState<AssistedSeller>(EMPTY_ASSISTED_SELLER);
  const assistedMode = isAdmin && assistedSeller.enabled;
  // docs/plans/post-ad-guided-conversation.md. Posting for someone else needs the seller panel, so it keeps the full form.
  const guidedActive = formVariant === "guided" && !guided.fullForm && !assistedMode;
  // Held in state as well as taken as a prop: after a login at submit, the prop is still the
  // undefined this mounted with until router.refresh() lands, which is later than the resumed
  // upload needs it. Whichever arrives first wins.
  const [token, setToken] = useState<string | undefined>(accessToken);
  const [category, setCategory] = useState<ListingCategory | null>(null);
  const [transactionType, setTransactionType] =
    useState<TransactionType | null>(null);

  const [price, setPrice] = useState("");
  const [priceQualifier, setPriceQualifier] = useState("");
  // "Whole price vs price per unit" — only offered for a sell/lease listing whose category has
  // an area field (see CATEGORY_FIELD_CONFIG), and always expressed in whatever unit that area
  // field is currently set to (never a separately-chosen one) — see
  // docs/plans/plot-commercial-area-units-and-price-per-unit.md.
  const [priceMode, setPriceMode] = useState<"total" | "perUnit">("total");
  /** What the seller, a draft or the AI helper put in the title box. Until there is something, the box shows a title
   * written from the answers instead (`suggestedTitle`, below; docs/plans/post-preview-confirmation-ux-plan.md, C1). */
  const [ownTitle, setOwnTitle] = useState("");
  const [titleIsOwn, setTitleIsOwn] = useState(false);
  /** Set the title from code (a draft, the AI helper, a reset). Empty hands the box back to the suggestion. */
  function setTitle(value: string) {
    setOwnTitle(value);
    setTitleIsOwn(value.trim() !== "");
  }
  /** The "what is left" list under the sticky chip, for screens too narrow for the desktop side checklist. */
  const [checklistOpen, setChecklistOpen] = useState(false);
  // Grows when the map picker's reverse-geocode resolves to a just-created city (not in this
  // initially-fetched list) — see `onPinChange` below.
  const [cities, setCities] = useState<City[]>(initialCities);
  const [cityId, setCityId] = useState(
    defaultCityId ?? initialCities[0]?.id ?? "",
  );
  const [areaQuery, setAreaQuery] = useState("");
  const [areaId, setAreaId] = useState<string | null>(null);
  // Other names Google gave for the dropped pin (a society, the wider locality): one tap swaps a
  // wrong guess. Cleared as soon as the seller types or picks an area themselves.
  const [areaAlternatives, setAreaAlternatives] = useState<string[]>([]);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  /** The description works like the title above: the seller's own text, or one written around what they said in the guided flow
   * (`sellerNote`) until they change it. */
  const [ownDescription, setOwnDescription] = useState("");
  const [descriptionIsOwn, setDescriptionIsOwn] = useState(false);
  const [sellerNote, setSellerNote] = useState("");
  function setDescription(value: string) {
    setOwnDescription(value);
    setDescriptionIsOwn(value.trim() !== "");
  }
  // AI "Generate" assist for title/description — see docs/plans/ai-listing-copy-assist.md.
  // `secondLanguageDescription`/`activeDescriptionLang` only matter once a second-language
  // version has actually been generated (Featured tier) — `description` itself is always the
  // single value that gets submitted, swapped in place by the language tab toggle below.
  const [generatingTitle, setGeneratingTitle] = useState(false);
  const [generatingDescription, setGeneratingDescription] = useState(false);
  const [aiGenerateError, setAiGenerateError] = useState<string | null>(null);
  // This step's own choice, not the Featured-regenerate banner's secondLanguageChoice below —
  // that one is additive (English + a toggle to a second version); this one *replaces* English,
  // applies to both fields, and is read fresh by handleGenerateCopy on every click rather than
  // being passed in per-call, so changing it mid-step doesn't require re-wiring either button.
  const [generationLanguage, setGenerationLanguage] = useState<IndianLanguage | "">("");
  // Shown next to the language picker so a seller knows their daily cap before hitting it, not
  // only from a failed generate call. `null` while unknown/unauthenticated — the label is just
  // hidden then, same as any other optional-session UI on this step.
  const [aiUsage, setAiUsage] = useState<AiGenerateUsageDto | null>(null);
  // Nothing about the AI writer is shown until the server says it has one.
  const [aiWriterAvailable, setAiWriterAvailable] = useState(false);
  const [secondLanguageChoice, setSecondLanguageChoice] = useState<IndianLanguage | "">("");
  const [secondLanguageDescription, setSecondLanguageDescription] = useState<string | null>(null);
  const [activeDescriptionLang, setActiveDescriptionLang] = useState<"en" | IndianLanguage>("en");
  const [attributes, setAttributes] = useState<
    Record<string, string | string[]>
  >({});
  // Where the category has a "Posted by" field, that field is the question (required below in
  // detailsIssue, pre-selected from the profile by fromBrokerDefault). The separate question is
  // only for categories without one, and only while the profile has no answer.
  const categoryHasPostedBy = !!category && hasFromBrokerField(category);
  const askSellerType = profileSellerType === null && !categoryHasPostedBy && !assistedMode;
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [preparingPhotos, setPreparingPhotos] = useState(false);
  /** Which picked photo is being prepared (shrunk and copied), so picking six shows progress instead of one long pause. */
  const [photoPrep, setPhotoPrep] = useState<{ done: number; total: number } | null>(null);
  const [preparingVideos, setPreparingVideos] = useState(false);
  // Picked files are only added once checked (and photos resized), so Preview waits for them —
  // otherwise a Publish could go out without the media the seller just chose.
  const preparingMedia = preparingPhotos || preparingVideos;
  const [videos, setVideos] = useState<SelectedVideo[]>([]);
  const [videoError, setVideoError] = useState<string | null>(null);
  // Messages about the photos just picked (too many, wrong format, too big). Deliberately NOT the
  // wizard's shared `error`: that one is also what the Preview screen prints above the Post button,
  // so a photo-limit note left there read as a problem with the ad being posted, and nothing
  // cleared it after the seller removed photos to get back under the limit. This one is shown only
  // beside the photo picker, and cleared by anything that changes the photos.
  /** A photo could not be opened on Android, so the Files app is offered beside the usual picker. */
  const [offerFiles, setOfferFiles] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<{ kind: "limit" | "file"; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  // Drives the submit button's status text during the upload sequence — see
  // docs/plans/posting-speed-and-progress.md. `fraction` is only ever set for the video phase
  // (byte-level progress needs the direct-XHR path video already uses; photos only report which
  // one is in flight, not bytes — see that plan for why).
  const [uploadProgress, setUploadProgress] = useState<{
    phase: "photos" | "video" | "creating";
    current: number;
    total: number;
    fraction?: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slotCap, setSlotCap] = useState<ListingSlotCapErrorBody | null>(null);
  // 1-based photoNo values the server flagged as already in use elsewhere — cleared on any photo
  // list mutation (add/remove/re-cover) since photoNo is derived from array position at submit
  // time (see onSubmit below) and would otherwise point at the wrong thumbnail once the list
  // changes shape.
  const [duplicatePhotoNos, setDuplicatePhotoNos] = useState<number[]>([]);
  /** Photos the server would not take when the ad was saved or posted, with what to tell the seller. By file, not number, so the
   * mark stays on the right photo when others are removed or moved, and goes when the photo does. */
  const [refusedPhotos, setRefusedPhotos] = useState<ReadonlyMap<File, string>>(new Map());
  const [createdListing, setCreatedListing] = useState<ListingDetailDto | null>(
    null,
  );
  // Informational, non-blocking note about the map pin's reverse-geocode result — either "we
  // added this city for you" or "couldn't confidently place this pin" (see `onPinChange`).
  const [pinLookupNote, setPinLookupNote] = useState<string | null>(null);
  // The pin landed outside every city we list: the seller then picks the nearest city (the area still
  // comes from the pin, never typed).
  const [pinNoCity, setPinNoCity] = useState(false);
  const [pinLookingUp, setPinLookingUp] = useState(false);
  /** The latest pin has no city and area because the lookup failed; the map offers "Try again". */
  const [pinLookupFailed, setPinLookupFailed] = useState(false);
  // Public, no-login-required settings (fetchBoostPricingAction/fetchInstantAlertsPricingAction,
  // both already used elsewhere for exactly this reason) — read as soon as the wizard mounts, not
  // gated on being logged in, since the Preview-step selector below has to work before onSubmit's
  // own deliberate first login prompt. previewBoostPricingAction (used by BoostBundlePicker post-
  // creation) requires a session and would force a premature login — see
  // docs/plans/boost-instant-alerts-preview-selector.md.
  const [planPricingSettings, setPlanPricingSettings] = useState<{
    boost: BoostPriceSettings;
    instantAlerts: InstantAlertsPriceSettings;
    platformFee: PlatformFeeSettings;
    activeDiscountPercent: number | null;
    boostEffectiveness: BoostEffectivenessDto | null;
  } | null>(null);
  const [publishCheckoutError, setPublishCheckoutError] = useState<string | null>(null);
  const [postWithoutFeaturedPending, setPostWithoutFeaturedPending] = useState(false);
  // Every error the wizard shows at the review/publish step is also reported (see
  // reportPostError). Keyed on the message itself so a retry that fails the same way still
  // reports once per new failure, not once per render.
  useEffect(() => {
    if (error) reportPostError(step === "review" ? "publish" : step, error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);
  useEffect(() => {
    if (publishCheckoutError) reportPostError("checkout", publishCheckoutError);
  }, [publishCheckoutError]);
  // A boost/instant-alerts choice made ahead of time on the review step — null means the
  // advertiser explicitly skipped it (see selectCategory's pre-fill and BoostPlanSelector's own
  // "Skip" affordance). Read through `boostIntent` below.
  const [selectedBoostPlan, setSelectedBoostPlan] = useState<BoostPlanSelection | null>(null);
  /** The seller has made their own Featured choice (another duration, or skipped). Until then Preview starts at Featured
   * 15 days (owner's decision, 2026-12-05; docs/plans/consolidate-fee-and-featured-placement.md). */
  const featuredChoiceMadeRef = useRef(false);
  function chooseBoostPlan(plan: BoostPlanSelection | null) {
    featuredChoiceMadeRef.current = true;
    setSelectedBoostPlan(plan);
  }
  // See docs/plans/boost-recovery-dialog.md.
  const [showBoostRecovery, setShowBoostRecovery] = useState(false);
  // Which trigger opened the dialog: "skip" defers removing Featured until it resolves, "cancelled" follows a closed
  // payment window. null whenever showBoostRecovery is false.
  const [boostRecoveryTrigger, setBoostRecoveryTrigger] = useState<
    "skip" | "cancelled" | null
  >(null);
  // null until a checkout attempt (auto-fired right after posting, or a manual retry) resolves —
  // drives the narrow "Finish boosting this listing" retry prompt on the success step.
  const [boostCheckoutOutcome, setBoostCheckoutOutcome] = useState<"succeeded" | "failed" | null>(null);
  // "Your ad is now Featured — regenerate with nearby landmarks?" banner on the success step —
  // see docs/plans/ai-listing-copy-assist.md. Dismissible, and only ever offered, never applied
  // automatically: "Apply" below still goes through ModerationService.moderate() like any edit.
  const [showRegenerateBanner, setShowRegenerateBanner] = useState(false);
  // Featured is confirmed by a payment webhook, a few seconds after the buyer pays, so the ad record
  // held here still says "not boosted" (1 video, 6 photos) at that moment. While the banner is up
  // and the ad is not yet seen as boosted, the effect below re-reads the ad until it is.
  const [featuredPending, setFeaturedPending] = useState(false);
  const [regeneratedDescriptionReady, setRegeneratedDescriptionReady] = useState(false);
  const [regenerateApplying, setRegenerateApplying] = useState(false);
  const [regenerateApplied, setRegenerateApplied] = useState(false);
  const boostAutoFiredRef = useRef(false);
  // Draft autosave (lib/postAdDraft.ts): nothing is saved until the restore attempt has run, so
  // an empty first render can't overwrite a saved draft; and nothing after the listing exists.
  const draftSavingRef = useRef(false);
  const userStartedRef = useRef(false);
  const [draftRestored, setDraftRestored] = useState(false);
  // A draft from an earlier visit waits here, on the category step, until the seller chooses to
  // continue it or start a new ad. Resuming it unasked dropped people mid-form in an ad they
  // didn't recognise as the one they'd abandoned.
  const [offeredDraft, setOfferedDraft] = useState<SavedDraft | null>(null);
  /** Set when this tab reloaded on Preview: once the draft is back on Details, it reopens Preview (see below). */
  const resumePreviewRef = useRef(false);
  // Read once, before anything this mount saves re-marks the tab.
  const [draftFromThisTab] = useState(() => typeof window !== "undefined" && draftBelongsToThisTab());
  const presetRef = useRef({ category: presetCategory, transactionType: presetTransactionType, sellerType: profileSellerType });

  function startingAttributes(next: ListingCategory, sellerType: SellerType | null) {
    return { ...defaultAttributesFor(next, market.id), ...fromBrokerDefault(next, sellerType) };
  }

  /** Same state selectCategory/selectTransactionType would leave behind; an invalid pair (lease on
   * a plot) falls back to asking, as a hand-picked category would. */
  function applyPreset() {
    const preset = presetRef.current;
    // A link can name a category this market doesn't offer (an old US link to a villa): ask as usual instead.
    if (!preset.category || (market.id !== "in" && !isMarketCategory(market.id, preset.category))) return;
    const presetCategory = preset.category;
    const postable = postableTransactionTypes(presetCategory, market.id);
    const presetType =
      preset.transactionType && postable.includes(preset.transactionType)
        ? preset.transactionType
        : postable.length === 1
          ? postable[0]
          : null;
    setCategory(presetCategory);
    setAttributes(startingAttributes(presetCategory, preset.sellerType));
    featuredChoiceMadeRef.current = false;
    setSelectedBoostPlan(null);
    setTransactionType(presetType);
    setPriceQualifier(presetType ? (getPriceQualifierOptions(presetCategory, presetType, market.id)[0]?.value ?? "") : "");
    setStep(presetType ? "details" : "category");
  }

  function applyDraft(saved: SavedDraft) {
    const { draft } = saved;
    const savedCity = draft.city;
    if (savedCity) {
      setCities((prev) => (prev.some((c) => c.id === savedCity.id) ? prev : [...prev, savedCity]));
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
    setPin(draft.pin);
    setDescription(draft.description);
    setSellerNote(draft.sellerNote ?? "");
    setAttributes(draft.attributes);
    setGuided({ ...NEW_GUIDED_PROGRESS, ...draft.guided });
    // Whatever the draft held, Featured starts selected again each time Preview opens (see the effect below).
    featuredChoiceMadeRef.current = false;
    setSelectedBoostPlan(draft.listingId ? draft.selectedBoostPlan : null);
    if (draft.listingId) setListingId(draft.listingId);
    if (draft.postedAs) setPostedAs(draft.postedAs);
    setPhotos(saved.photos.map((file) => ({ file, previewUrl: URL.createObjectURL(file) })));
    if (saved.droppedPhotos > 0) {
      setPhotoNotice({
        kind: "file",
        text:
          saved.droppedPhotos === 1
            ? "1 photo from your saved ad couldn't be restored. Please add it again."
            : `${saved.droppedPhotos} photos from your saved ad couldn't be restored. Please add them again.`,
      });
    }
    // The preview is only shown after the account check in onPreview, so resume one step back. A reload on Preview
    // then goes on to Preview by itself (resumePreviewRef).
    setStep(draft.step === "review" ? "details" : draft.step === "transactionType" ? "category" : draft.step);
  }

  // The "your ad is posted" email/WhatsApp is held back until here (Featured paid, skipped or the
  // payment window closed). Once per created ad; the server also sends it after a delay if this
  // screen is never reached. docs/plans/post-first-featured-upsell.md.
  const releasedConfirmationFor = useRef<string | null>(null);
  useEffect(() => {
    if (step !== "success" || !createdListing || assistedMode) return;
    if (releasedConfirmationFor.current === createdListing.id) return;
    releasedConfirmationFor.current = createdListing.id;
    void releasePostedConfirmationAction(createdListing.id);
  }, [step, createdListing, assistedMode]);

  useEffect(() => {
    if (!showRegenerateBanner || step !== "success" || !createdListing || createdListing.isBoosted) {
      setFeaturedPending(false);
      return;
    }
    setFeaturedPending(true);
    let cancelled = false;
    let tries = 0;
    const timer = setInterval(async () => {
      tries += 1;
      const fresh = await fetchMyListingAction(createdListing.id);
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
    // createdListing.id / isBoosted are the only parts of the ad this depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showRegenerateBanner, step, createdListing?.id, createdListing?.isBoosted]);

  useEffect(() => {
    let cancelled = false;
    void loadPostAdDraft().then((saved) => {
      if (cancelled) return;
      if (!userStartedRef.current) {
        if (!saved) {
          applyPreset();
        } else if (draftFromThisTab) {
          resumePreviewRef.current = saved.draft.step === "review";
          applyDraft(saved);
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
    // Runs once on mount; the helpers only call state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving /post in-app (no reload) makes a return to it a new visit, which offers the draft.
  useEffect(() => () => releaseDraftFromThisTab(), []);

  // Admin test scenarios (components/home/AdminTestScenarios.tsx, lib/postAdScenarios.ts): fills the whole form and opens Preview.
  const [scenarioBusy, setScenarioBusy] = useState(false);
  const [scenarioError, setScenarioError] = useState<string | null>(null);

  async function applyTestScenario(scenarioId: string) {
    const scenario = scenarioById(scenarioId);
    if (!scenario) return;
    setScenarioBusy(true);
    setScenarioError(null);
    try {
      // The pin goes at the centre of the city the page is showing; the area then comes from the same lookup a dropped pin uses.
      const city = cities.find((c) => c.id === cityId) ?? cities.find((c) => c.isPopular) ?? cities[0];
      if (!city) throw new Error("No city is available to place the pin in.");
      const pin = { lat: city.lat, lng: city.lng };
      const [files, suggestion] = await Promise.all([scenarioPhotos(), reverseGeocodeAction(pin.lat, pin.lng).catch(() => null)]);
      if (!suggestion || !suggestion.resolvedLocality) throw new Error("Could not look up an area for the pin. Try another city.");

      const price = scenarioPrice(scenario.category, scenario.transactionType, scenario.variant);
      const copy = scenarioCopy(scenario, suggestion.resolvedLocality);
      userStartedRef.current = true;
      setOfferedDraft(null);
      setDraftRestored(false);
      setCategory(scenario.category);
      setTransactionType(scenario.transactionType);
      setPrice(String(price));
      setPriceQualifier(scenarioQualifier(scenario.category, scenario.transactionType));
      setPriceMode("total");
      setTitle(copy.title);
      setDescription(copy.description);
      setAttributes(scenarioAttributes(scenario.category, scenario.transactionType, scenario.variant, price));
      // Skipped, so Post ad publishes straight away and the success screen shows the Featured offer (no payment starts).
      chooseBoostPlan(null);
      scenarioFilledRef.current = true;
      setPhotos(files.map((file) => ({ file, previewUrl: URL.createObjectURL(file) })));
      onPinChange(pin, suggestion);
      setStep("review");
    } catch (scenarioFailure) {
      setScenarioError(scenarioFailure instanceof Error ? scenarioFailure.message : "Could not fill the scenario.");
    } finally {
      setScenarioBusy(false);
    }
  }

  function continueOfferedDraft() {
    if (!offeredDraft) return;
    userStartedRef.current = true;
    applyDraft(offeredDraft);
    setOfferedDraft(null);
  }

  /** Only one draft is kept per device, and the new ad's autosave would replace it anyway —
   * cleared now so its photos can't come back attached to the new ad after a reload. */
  function discardOfferedDraft() {
    if (!offeredDraft) return;
    setOfferedDraft(null);
    void clearPostAdDraft();
  }

  function startNewInsteadOfDraft() {
    discardOfferedDraft();
    applyPreset();
  }

  // The page starts on the city being browsed. The guided ad fills in as it is answered, so it names no city before the pin gives one.
  const adCityName = guidedActive && !pin ? "" : (cities.find((c) => c.id === cityId)?.name ?? "");
  const suggestedTitle = suggestListingTitle({
    category,
    transactionType,
    attributes,
    area: areaQuery,
    city: adCityName,
    marketId: market.id,
  });
  const title = titleIsOwn ? ownTitle : (suggestedTitle ?? "");
  const suggestedDescription = suggestListingDescription({
    note: sellerNote,
    category,
    transactionType,
    attributes,
    area: areaQuery,
    city: adCityName,
    marketId: market.id,
  })?.slice(0, DESCRIPTION_MAX_LENGTH);
  const description = descriptionIsOwn ? ownDescription : (suggestedDescription ?? "");
  /** Typed, even when emptied: clearing the box to write something new must not bring the suggestion back. */
  function typeDescription(value: string) {
    setOwnDescription(value.slice(0, DESCRIPTION_MAX_LENGTH));
    setDescriptionIsOwn(true);
  }

  // Off while posting for someone else: one seller's ad must never come back as the admin's own
  // next post.
  useEffect(() => {
    if (!draftSavingRef.current || !category || step === "success" || step === "offer" || assistedMode) return;
    const timer = setTimeout(() => {
      if (!draftSavingRef.current) return;
      savePostAdDraftFields({
        step,
        listingId,
        category,
        transactionType,
        price,
        priceQualifier,
        priceMode,
        // Only the seller's own title: a suggested one is written again from the answers when the draft comes back.
        title: titleIsOwn ? ownTitle : "",
        cityId,
        city: cities.find((c) => c.id === cityId) ?? null,
        areaQuery,
        areaId,
        pin,
        // Like the title: one written from the seller's note is written again when the draft comes back.
        description: descriptionIsOwn ? ownDescription : "",
        sellerNote,
        guided: formVariant === "guided" ? guided : undefined,
        attributes,
        selectedBoostPlan,
        postedAs,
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
    cities,
    areaQuery,
    areaId,
    pin,
    ownDescription,
    descriptionIsOwn,
    sellerNote,
    guided,
    formVariant,
    attributes,
    selectedBoostPlan,
    assistedMode,
    listingId,
    postedAs,
  ]);

  useEffect(() => {
    if (!draftSavingRef.current || assistedMode) return;
    void savePostAdDraftPhotos(photos.map((photo) => photo.file));
  }, [photos, assistedMode]);

  /** A new ad needs a new id, or saving it would overwrite the one already saved. */
  function forgetSavedAd() {
    setListingId(crypto.randomUUID());
    uploadedPhotosRef.current.clear();
    uploadedVideosRef.current.clear();
    setSavedAtPreview(false);
    scenarioFilledRef.current = false;
  }

  function startOver() {
    void clearPostAdDraft();
    forgetSavedAd();
    photos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    setPhotos([]);
    setCategory(null);
    setTransactionType(null);
    setPrice("");
    setPriceQualifier("");
    setPriceMode("total");
    setTitle("");
    setCityId(defaultCityId ?? initialCities[0]?.id ?? "");
    setAreaQuery("");
    setAreaId(null);
    setPin(null);
    setDescription("");
    setSellerNote("");
    setGuided(NEW_GUIDED_PROGRESS);
    setAttributes({});
    featuredChoiceMadeRef.current = false;
    setSelectedBoostPlan(null);
    setPinLookupNote(null);
    setPinLookingUp(false);
    setPinLookupFailed(false);
    setError(null);
    setPhotoNotice(null);
    setDraftRestored(false);
    setStep("category");
  }

  /**
   * The phone's Back button on the preview returns to the form instead of leaving `/post`.
   *
   * The steps are component state, not URLs, so without a history entry of its own the preview's
   * "previous page" is whatever came before `/post` — for an ad visitor, the home page. On
   * 29 Sept a seller who had filled in the whole form and signed in pressed Back on the preview and
   * landed on `/` with nothing posted; 9 of ~100 web preview views had gone the same way.
   *
   * Only the preview gets an entry. Earlier steps have their own resets on the in-page Back buttons
   * (category, transaction type), which a popstate would have to duplicate. Next.js' patched
   * pushState copies its router state into the entry, so popping back to `/post` restores the same
   * tree without a remount or reload.
   */
  const reviewHistoryEntryRef = useRef(false);
  /** The next popstate is our own `history.back()` (a Change link, or Back after the fee-only message had its say), not the seller leaving. */
  const ownBackRef = useRef(false);
  const stepRef = useRef(step);
  const pendingRef = useRef(pending);
  useEffect(() => {
    stepRef.current = step;
    pendingRef.current = pending;
  }, [step, pending]);

  useEffect(() => {
    if (step !== "review" || reviewHistoryEntryRef.current) return;
    window.history.pushState({ postAdReview: true }, "");
    reviewHistoryEntryRef.current = true;
  }, [step]);

  useEffect(() => {
    // A reload on the preview keeps its history entry but resumes on the details step, so
    // re-adopt the entry rather than leave a Back press that does nothing.
    if (window.history.state?.postAdReview) reviewHistoryEntryRef.current = true;
    function onPopState(event: PopStateEvent) {
      if (!reviewHistoryEntryRef.current || event.state?.postAdReview) return;
      reviewHistoryEntryRef.current = false;
      const ownBack = ownBackRef.current;
      ownBackRef.current = false;
      if (stepRef.current !== "review") {
        // Left the preview without popping it (posted, or started over): this entry now only
        // duplicates `/post`, so continue to where Back would have gone without it.
        window.history.back();
      } else if (pendingRef.current) {
        // Mid-upload: stay on the preview, where the progress and any error are shown.
        window.history.pushState({ postAdReview: true }, "");
        reviewHistoryEntryRef.current = true;
      } else if (!ownBack && feeOnlyNudgeRef.current("back")) {
        // Featured was just taken off and the fee-only message is up: stay on the preview, history entry restored.
        window.history.pushState({ postAdReview: true }, "");
        reviewHistoryEntryRef.current = true;
      } else {
        setStep("details");
      }
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  /** Where to land on Details after an Edit link on Preview, read once Details is showing. */
  const editTargetRef = useRef<PreviewEditTarget | null>(null);
  function editFromPreview(target: PreviewEditTarget) {
    if (guidedActive) {
      setGuidedBackToPreview(target !== "details");
      setGuided((prev) => ({
        ...prev,
        current: target === "details" ? GUIDED_SUMMARY : target === "title" || target === "description" ? "copy" : target,
      }));
    } else {
      editTargetRef.current = target;
    }
    backToDetails();
  }
  useEffect(() => {
    if (step !== "details" || !editTargetRef.current) return;
    const target = editTargetRef.current;
    editTargetRef.current = null;
    // After the step's own scroll to the top has started, so this one wins.
    const timer = window.setTimeout(() => {
      const el =
        target === "details"
          ? document.querySelector<HTMLElement>('[id^="post-field-attr:"]')
          : document.getElementById(`post-field-${target}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [step]);

  /** Publishing was refused over the photos: back to where they can be changed. */
  function backToPhotos() {
    if (guidedActive) editFromPreview("photos");
    else backToDetails();
  }

  /** The ← Back button on Preview: the fee-only message first, once, when Featured is in the total. */
  function backFromPreview() {
    if (feeOnlyNudgeRef.current("back")) return;
    backToDetails();
  }

  function backToDetails() {
    setError(null);
    setSellerTypeMissing(false);
    if (reviewHistoryEntryRef.current && window.history.state?.postAdReview) {
      ownBackRef.current = true;
      window.history.back();
    } else {
      setStep("details");
    }
  }

  /** The step tracker's own labels, reachable directly instead of one "← Back" click at a time —
   * only ever backward, since a later step's label has nothing yet to validate against to allow
   * skipping forward to it (the tracker itself only ever renders earlier-than-current labels as a
   * link, see the render below). Reuses backToDetails for the one transition it already handles
   * (leaving review, which has its own pushed history entry for the phone's hardware back button);
   * every other jump is a plain setStep, same as every other "← Back" button in this component —
   * none of those unwind history specially either, only review's own does. */
  function jumpToStep(target: Step) {
    if (step === "review" && target === "details") {
      backToDetails();
      return;
    }
    setError(null);
    setSellerTypeMissing(false);
    setStep(target);
  }

  useEffect(() => {
    let cancelled = false;
    fetchPostAdPlanPricingAction()
      .then((settings) => {
        if (!cancelled) setPlanPricingSettings(settings);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAiWriterAvailableAction()
      .then((available) => {
        if (!cancelled) setAiWriterAvailable(available);
      })
      .catch(() => {
        if (!cancelled) setAiWriterAvailable(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Re-fetches on `token` too, not just once on reaching the step: a seller usually isn't logged
  // in yet here (posting doesn't require it until Preview), so the first fetch comes back null —
  // this picks up the real count once handleGenerateCopy's own login gate gets them a token.
  useEffect(() => {
    if (step !== "details") return;
    let cancelled = false;
    fetchAiGenerateUsageAction()
      .then((usage) => {
        if (!cancelled) setAiUsage(usage);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [step, token]);

  const previewBoostDisplay = useMemo(() => {
    if (!market.paymentsEnabled || !category || !planPricingSettings) return null;
    // Only once the seller has actually entered a number — an empty/partial price field (still
    // being typed) must not band-price off NaN/0, which would land in the cheapest band and
    // understate the real price the success screen will charge.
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
  const showPublishPanelOnReview = !assistedMode && !!previewBoostDisplay;
  const boostIntent = showPublishPanelOnReview ? selectedBoostPlan : null;

  /** What posting costs, for the first screen, before a category is chosen. */
  const startFeeRange = planPricingSettings ? postingFeeRange(market.categories, planPricingSettings.platformFee) : null;
  const startFeeLabel = postingFeeLabel(startFeeRange, market.currencySymbol);

  // Featured starts selected at the default duration (15 days where offered) until the seller makes their own choice, except
  // where the market leaves it to them (`preselectFeatured`); when Admin → Plans requires Featured it is selected whatever happened before.
  // A skip lasts only for the visit to Preview: each time the seller arrives on it, Featured is selected again.
  const lastStepRef = useRef<Step>(step);
  useEffect(() => {
    if (step === "review" && lastStepRef.current !== "review") {
      featuredChoiceMadeRef.current = false;
      setGuidedBackToPreview(false);
    }
    lastStepRef.current = step;
    if (!previewBoostDisplay || selectedBoostPlan) return;
    if ((featuredChoiceMadeRef.current || !market.preselectFeatured) && previewBoostDisplay.allowSkippingBoost !== false) return;
    const duration = defaultBoostDuration(offeredBoostDurations(previewBoostDisplay)) as BoostPlanSelection["duration"];
    setSelectedBoostPlan({ duration, includeInstantAlerts: true });
  }, [previewBoostDisplay, selectedBoostPlan, step, market.preselectFeatured]);

  const publishTotalRupees =
    showPublishPanelOnReview && category && planPricingSettings && !planPricingSettings.platformFee.allowLivePublishWithPendingPayment
      ? listingPublishCheckoutTotalRupees(category, planPricingSettings.platformFee, previewBoostDisplay, boostIntent)
      : 0;
  // "Whitefield, Bengaluru" under the ad on the confirmation.
  const confirmPlace = [areaQuery.trim(), cities.find((c) => c.id === cityId)?.name ?? ""]
    .filter((part, i, parts) => part && (i === 0 || part.toLowerCase() !== parts[0].toLowerCase()))
    .join(", ");

  // What the total is made of, for the box beside the Pay button.
  const publishFeeRupees = publishTotalRupees > 0 && category && planPricingSettings ? platformFeeFor(category, planPricingSettings.platformFee) : 0;
  const publishFeaturedRupees =
    publishTotalRupees > 0 && boostIntent && previewBoostDisplay ? boostOptionFor(previewBoostDisplay, boostIntent.duration).amount : 0;

  /** "Post for ₹99 only" beside the Pay button, when the total also has Featured in it and Featured may be left out. After a
   * cancelled payment "Pay the platform fee only" takes its place. */
  const showFeeOnlyButton =
    publishFeeRupees > 0 &&
    publishFeaturedRupees > 0 &&
    previewBoostDisplay?.allowSkippingBoost !== false &&
    !publishCheckoutError;
  const onSubmitRef = useRef<() => Promise<void>>(async () => {});
  onSubmitRef.current = onSubmit;
  function submitFeeOnly() {
    pushDataLayerEvent("preview_fee_only_tapped", {});
    reportPostAction("preview", "pay_fee_only");
    // onSubmit reads the Featured choice of its own render, so Featured has to be off on screen before it runs.
    flushSync(() => chooseBoostPlan(null));
    void onSubmitRef.current();
  }

  /**
   * Leaving Preview with Featured in the total: take Featured off and say the ad can go live for the platform fee alone
   * (or free). Once per post attempt (the wizard's life), so going back to edit and returning does not ask again. docs/plans/fee-and-featured-payment-dropoff-2026-12.md
   */
  const [feeOnlyNudge, setFeeOnlyNudge] = useState<{ trigger: FeeOnlyNudgeTrigger; removed: BoostPlanSelection; featuredRupees: number } | null>(null);
  const feeOnlyNudgeShownRef = useRef(false);
  useEffect(() => {
    if (step !== "review") setFeeOnlyNudge(null);
  }, [step]);
  /** Shows the message and returns true when it applies; the caller then stays on Preview. */
  const feeOnlyNudgeRef = useRef<(trigger: FeeOnlyNudgeTrigger) => boolean>(() => false);
  feeOnlyNudgeRef.current = (trigger) => {
    if (
      feeOnlyNudgeShownRef.current ||
      step !== "review" ||
      assistedMode ||
      pending ||
      showBoostRecovery ||
      publishCheckoutError ||
      createdListing ||
      !boostIntent ||
      publishFeaturedRupees <= 0 ||
      previewBoostDisplay?.allowSkippingBoost === false
    )
      return false;
    feeOnlyNudgeShownRef.current = true;
    setFeeOnlyNudge({ trigger, removed: boostIntent, featuredRupees: publishFeaturedRupees });
    chooseBoostPlan(null);
    pushDataLayerEvent("fee_only_nudge_shown", { trigger });
    reportFeeOnlyNudgeEvent("shown", trigger);
    return true;
  };
  // Desktop: the pointer leaving through the top of the window (towards the tab bar or address bar). Phones: coming back to
  // the tab after switching away, where the message is waiting.
  useEffect(() => {
    if (step !== "review") return;
    function onMouseOut(event: MouseEvent) {
      if (!event.relatedTarget && event.clientY <= 0) feeOnlyNudgeRef.current("exit");
    }
    let wasHidden = false;
    function onVisibility() {
      if (document.visibilityState === "hidden") wasHidden = true;
      else if (wasHidden) {
        wasHidden = false;
        feeOnlyNudgeRef.current("return");
      }
    }
    document.addEventListener("mouseout", onMouseOut);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("mouseout", onMouseOut);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [step]);
  function closeFeeOnlyNudge(outcome: "paid" | "kept_featured" | "closed" | "back") {
    const nudge = feeOnlyNudge;
    setFeeOnlyNudge(null);
    if (!nudge) return;
    pushDataLayerEvent("fee_only_nudge_" + outcome, { trigger: nudge.trigger });
    reportFeeOnlyNudgeEvent(outcome, nudge.trigger);
    if (outcome === "kept_featured") chooseBoostPlan(nudge.removed);
    else if (outcome === "paid") void onSubmit();
    else if (outcome === "back") backToDetails();
  }

  // The required alert-channel answer on the review step (AlertChannelPicker); starts permissive so a failed load never blocks posting.
  const [alertChoice, setAlertChoice] = useState<AlertChannelChoice>({ ready: true, primary: null });

  // Clicking "Skip — post without featuring" itself (BoostPlanSelector's onSkipAttempt) — makes
  // the case before the skip is even committed, not after. See docs/plans/boost-recovery-dialog.md.
  function handleBoostSkipAttempt() {
    setBoostRecoveryTrigger("skip");
    setShowBoostRecovery(true);
    pushDataLayerEvent("boost_recovery_shown", { trigger: "skip" });
    reportBoostRecoveryEvent("shown", "skip");
  }

  // Same interstitial, for the same reason, at the one other point an advertiser can end up
  // posting without Feature: backing out of the publish checkout entirely (handled below by
  // cancelledTriggered) rather than ever clicking Skip. The listing already exists in
  // pending_checkout here, so — unlike every other trigger — resolving this one never calls
  // onSubmit() again (that would try to recreate the same listing id); it instead drives the
  // checkout that's already in flight: retry payment, or actually post without Feature.
  function handlePostWithoutFeaturedAttempt() {
    setBoostRecoveryTrigger("cancelled");
    setShowBoostRecovery(true);
    pushDataLayerEvent("boost_recovery_shown", { trigger: "cancelled" });
    reportBoostRecoveryEvent("shown", "cancelled");
  }

  function handleBoostRecoveryAddBoost() {
    setShowBoostRecovery(false);
    pushDataLayerEvent("boost_recovery_accepted", {});
    reportBoostRecoveryEvent("accepted");
    const cancelledTriggered = boostRecoveryTrigger === "cancelled";
    setBoostRecoveryTrigger(null);
    if (cancelledTriggered) {
      if (createdListing) void finishPublishCheckout(createdListing).then((ok) => ok && setStep("success"));
      return;
    }
    // Skip-click trigger: selectedBoostPlan was never cleared, so closing the dialog leaves the choice intact.
  }

  function handleBoostRecoverySkip() {
    featuredChoiceMadeRef.current = true;
    setShowBoostRecovery(false);
    pushDataLayerEvent("boost_recovery_dismissed", {});
    reportBoostRecoveryEvent("dismissed");
    const skipTriggered = boostRecoveryTrigger === "skip";
    const cancelledTriggered = boostRecoveryTrigger === "cancelled";
    setBoostRecoveryTrigger(null);
    if (cancelledTriggered) {
      // Must clear this before createdListing flips to "live" below, or the legacy boost-checkout
      // auto-fire effect (createdListing, category, selectedBoostPlan) sees a live listing with a
      // boost plan still selected and opens a brand-new Razorpay checkout for the Feature this
      // skip just declined — the very "Razorpay again" bug this fixed.
      setSelectedBoostPlan(null);
      if (createdListing) void handlePostWithoutFeatured(createdListing);
      return;
    }
    // Skip-click trigger: this is the deferred commit — confirm the skip now, stay on the review screen.
    if (skipTriggered) {
      setSelectedBoostPlan(null);
      // A prior "Post ad" attempt can have left the listing in pending_checkout with a failed
      // payment showing here (platform fee + the boost just skipped, bundled into one checkout) —
      // its "Retry payment" button would otherwise still offer to pay for a boost the advertiser
      // just said they don't want. Clearing it lets "Post ad" start a clean attempt instead.
      setPublishCheckoutError(null);
    }
  }

  function owesFee(listing: ListingDetailDto): boolean {
    const settings = planPricingSettings?.platformFee;
    return !!settings && !settings.allowLivePublishWithPendingPayment && platformFeeApplies(listing.category, settings);
  }

  async function waitForListingLive(listingId: string): Promise<boolean> {
    for (let i = 0; i < 20; i++) {
      const listing = await fetchMyListingAction(listingId);
      if (listing?.publishState === "live") return true;
      await new Promise((r) => setTimeout(r, 1500));
    }
    return false;
  }

  async function finishPublishCheckout(listing: ListingDetailDto, boostSelection: BoostPlanSelection | null = boostIntent): Promise<boolean> {
    setPublishCheckoutError(null);
    const checkout = await startListingPublishCheckout({
      listingId: listing.id,
      category: listing.category,
      boostSelection,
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
      const live = await waitForListingLive(listing.id);
      if (!live) {
        setPublishCheckoutError("Payment received — still confirming publish. Please retry in a moment.");
        return false;
      }
    }
    return true;
  }

  // The explicit, named alternative to "Retry payment" on the cancellation screen — publishes
  // the already-created listing exactly as a non-boosted post, same outcome as never having
  // requested Featured, instead of leaving the cancelled checkout as a silent dead end.
  async function handlePostWithoutFeatured(listing: ListingDetailDto) {
    setPostWithoutFeaturedPending(true);
    // Dropping Featured does not drop a platform fee: that is still paid, on its own.
    if (owesFee(listing)) {
      const paid = await finishPublishCheckout(listing, null);
      setPostWithoutFeaturedPending(false);
      if (paid) setStep("success");
      return;
    }
    const result = await cancelListingPublishCheckoutAction(listing.id);
    setPostWithoutFeaturedPending(false);
    if (!result.success) {
      setPublishCheckoutError(result.error);
      return;
    }
    setPublishCheckoutError(null);
    setCreatedListing(result.listing);
    setStep("success");
  }

  // Derived, not its own state: true from the moment the listing exists (with a plan selected)
  // until a checkout attempt resolves one way or the other. Keeping this derived rather than a
  // separately-set boolean avoids a synchronous setState at the top of the effect below, which
  // the lint rule below it exists to catch (react-hooks/set-state-in-effect).
  const boostCheckoutInFlight = !!(
    createdListing &&
    // A held ad's Featured is paid together with publishing it, by finishPublishCheckout.
    createdListing.publishState !== "pending_checkout" &&
    boostIntent &&
    boostCheckoutOutcome === null
  );

  // Fires once, right after the listing actually exists, using whatever was chosen on the review
  // step — the real in-app/embedded Razorpay checkout (web has no iOS-style App Store constraint).
  // Legacy post-success boost checkout only — preview-step / publish-checkout listings go live via
  // `finishPublishCheckout` in `onSubmit`, not this effect.
  useEffect(() => {
    if (boostAutoFiredRef.current) return;
    if (!createdListing || !category || !boostIntent) return;
    if (createdListing.publishState === "pending_checkout") return;
    boostAutoFiredRef.current = true;

    startBoostCheckout({
      listingId: createdListing.id,
      category,
      duration: boostIntent.duration,
      includeInstantAlerts: boostIntent.includeInstantAlerts,
    }).then((result) => {
      const succeeded = result.outcome === "activated" || result.outcome === "paid";
      setBoostCheckoutOutcome(succeeded ? "succeeded" : "failed");
      if (succeeded) setShowRegenerateBanner(true);
    });
  }, [createdListing, category, boostIntent]);

  // Manual retry for the narrow success-step prompt — same call the auto-fire above makes,
  // re-run against the same pre-made selection (a fresh Razorpay order, same as re-clicking
  // BoostBundlePicker's own button already does today). Resetting the outcome to null here is
  // what makes boostCheckoutInFlight true again — this runs from a click handler, not an effect,
  // so no purity-lint concern.
  function retryBoostCheckout() {
    if (!createdListing || !category || !selectedBoostPlan) return;
    setBoostCheckoutOutcome(null);
    startBoostCheckout({
      listingId: createdListing.id,
      category,
      duration: selectedBoostPlan.duration,
      includeInstantAlerts: selectedBoostPlan.includeInstantAlerts,
    }).then((result) => {
      const succeeded = result.outcome === "activated" || result.outcome === "paid";
      setBoostCheckoutOutcome(succeeded ? "succeeded" : "failed");
      if (succeeded) setShowRegenerateBanner(true);
    });
  }


  // Taps on the first screen, and leaving it without going on (docs/plans/us-fix-first.md).
  const startScreenRef = useRef<{ openedAt: number; last: string | null }>({ openedAt: Date.now(), last: null });
  function reportStartTap(choice: string) {
    startScreenRef.current.last = choice;
    reportPostFieldEvent("start_tap", { field: choice, ms: Date.now() - startScreenRef.current.openedAt });
  }
  useEffect(() => {
    if (step !== "category") return;
    startScreenRef.current = { openedAt: Date.now(), last: null };
    let sent = false;
    const onLeave = () => {
      if (sent) return;
      sent = true;
      const { openedAt, last } = startScreenRef.current;
      reportPostFieldEvent("start_exit", { field: last, ms: Date.now() - openedAt });
    };
    window.addEventListener("pagehide", onLeave);
    return () => window.removeEventListener("pagehide", onLeave);
  }, [step]);

  function selectCategory(next: ListingCategory) {
    userStartedRef.current = true;
    discardOfferedDraft();
    // Guided: "change" beside what you are posting leads here, and picking the same thing again must not throw the answers away.
    if (formVariant === "guided" && next === category && transactionType) {
      setStep("details");
      return;
    }
    setCategory(next);
    setAttributes(startingAttributes(next, profileSellerType));
    setGuided((prev) => ({ ...NEW_GUIDED_PROGRESS, fullForm: prev.fullForm }));
    // A category swap can invalidate "price per unit" (the new category might have no area field
    // at all, or a different one) — reset to the plain default rather than risk submitting a
    // priceUnit that no longer matches anything.
    setPriceMode("total");
    // A choice made for another category does not carry over; Preview starts at the default again.
    featuredChoiceMadeRef.current = false;
    setSelectedBoostPlan(null);
    const postable = postableTransactionTypes(next, market.id);
    // The intent may already be chosen (intent-first), or the category may only allow one thing (PG, plot,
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
    if (formVariant === "guided" && transactionType && next !== transactionType) {
      // A month's rent is not a sale price: ask again.
      setPrice("");
      setGuided((prev) => ({ ...NEW_GUIDED_PROGRESS, fullForm: prev.fullForm }));
    }
    setTransactionType(next);
    setPriceQualifier(
      category
        ? (getPriceQualifierOptions(category, next, market.id)[0]?.value ?? "")
        : "",
    );
    // Price-per-unit is sell/lease only — switching to rent must not carry a stale "perUnit" mode
    // forward into a combination the server would reject.
    if (!allowsPerUnitPrice(next, market.id)) setPriceMode("total");
    if (category && postableTransactionTypes(category, market.id).includes(next)) {
      setStep("details");
    } else if (category) {
      // The chosen category cannot be posted this way (rent a plot): ask again rather than carry it forward.
      setCategory(null);
      setPriceQualifier("");
    }
  }

  async function onPhotosSelected(files: FileList | null, viaFiles = false) {
    if (!files || files.length === 0) return;
    setError(null);
    setPhotoNotice(null);
    setDuplicatePhotoNos([]);

    const room = MAX_PHOTOS - photos.length;
    const candidates = Array.from(files).slice(0, room);
    if (files.length > room) {
      setPhotoNotice({
        kind: "limit",
        text: `Up to ${MAX_PHOTOS} photos allowed — only added the first ${room}.`,
      });
    }

    setPreparingPhotos(true);
    setPhotoPrep({ done: 0, total: candidates.length });
    const accepted: SelectedPhoto[] = [];
    const refused: string[] = [];
    for (const [n, picked] of candidates.entries()) {
      setPhotoPrep({ done: n, total: candidates.length });
      // The prepared file holds its own bytes: the phone's copy can vanish before Post ad (29 Sept, Delhi: "Photo 1 can no
      // longer be read" a minute after the preview).
      const prepared = await preparePhoto(picked);
      if (!prepared.ok) {
        refused.push(prepared.message);
        reportPostFieldEvent("photo_rejected", { field: photoRejectField(prepared), category });
        if (offersFilesFallback(prepared)) setOfferFiles(true);
        continue;
      }
      accepted.push({ file: prepared.file, previewUrl: URL.createObjectURL(prepared.file) });
    }
    if (viaFiles && candidates.length > 0) reportPostFieldEvent("photo_files_used", { field: accepted.length > 0 ? "worked" : "failed", category });
    // Every refused photo is named, not just the last one.
    if (refused.length > 0) setPhotoNotice({ kind: "file", text: refused.join("\n") });
    setPreparingPhotos(false);
    setPhotoPrep(null);
    setPhotos((prev) => [...prev, ...accepted].slice(0, MAX_PHOTOS));
  }

  function onRemovePhoto(index: number) {
    // Removing a photo is the fix for "too many photos", so the note about it goes with it.
    setPhotoNotice(null);
    setDuplicatePhotoNos([]);
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[index].previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  /** No separate "cover" field to set here — unlike EditListingPhotos's server-side
   * `setOwnCoverPhotoAction` (for a listing that already exists), nothing is persisted yet, so
   * "make this the cover" is just moving it to index 0 of the local array. `photoNo = i + 1` at
   * submit time (see onSubmit below) comes straight from that array order, and the review
   * step's `ListingPreviewCard` already reads `photos[0]` — so this one reorder is all either
   * needs. */
  function onSetCoverPhoto(index: number) {
    setPhotoNotice(null);
    setDuplicatePhotoNos([]);
    setPhotos((prev) => {
      if (index === 0) return prev;
      const next = [...prev];
      const [chosen] = next.splice(index, 1);
      next.unshift(chosen);
      return next;
    });
  }

  /** The photo uploader and thumbnails. A function (not inline) because the redesigned form shows it inside one "Show your property" card
   * together with the video block, while the original form shows it on its own. */
  function renderPhotosBlock() {
    return (
      <div id="post-field-photos" data-req={stateOf("photos")} className={`max-w-[720px] ${ringFor("photos")}`} ref={photoSectionRef}>
        {/* "1 of 3" from the first look, not only after a blocked Preview: photos were the top blocker in every category
          * (docs/plans/post-preview-confirmation-ux-plan.md, B1). */}
        <RequiredLabel
          text={`Photos (at least ${MIN_PHOTOS}, up to ${MAX_PHOTOS})`}
          done={photos.length >= MIN_PHOTOS}
          pill={photos.length >= MIN_PHOTOS ? `${photos.length} added` : `${photos.length} of ${MIN_PHOTOS} added`}
        />
        {photos.length < MAX_PHOTOS && (
          // A styled label wrapping a hidden input rather than a bare <input type="file">.
          // The native control renders as a small grey "Choose files" button that is easy to
          // scroll past — on the one step where skipping it costs the listing most, since an
          // ad with no photo is the one nobody opens.
          <UploadZone
            accept={PHOTO_ACCEPT}
            onFiles={(files) => void onPhotosSelected(files)}
            icon="camera"
            label={
              photoPrep && photoPrep.total > 1
                ? `Preparing photo ${photoPrep.done + 1} of ${photoPrep.total}…`
                : preparingPhotos
                  ? "Preparing photos…"
                  : photos.length > 0
                    ? "Add more photos"
                    : `Add ${MIN_PHOTOS} or more photos`
            }
            hint={
              photos.length === 0
                ? `Pick several at once from your gallery · JPG, PNG or WebP · up to ${PHOTO_SIZE_LABEL} each`
                : `JPG, PNG or WebP · up to ${PHOTO_SIZE_LABEL} each · ${MAX_PHOTOS - photos.length} more allowed`
            }
          />
        )}
        {/* An extra, not a restriction: 3-6 photos and a video stay free (docs/plans/featured-ad-benefits-and-media-limits.md). */}
        {!assistedMode && market.paymentsEnabled && (
          <div className="mt-2 rounded-lg border border-[color:var(--gold)]/50 bg-[color:var(--gold)]/10 px-3 py-2 text-xs text-text">
            <span className="font-bold text-[color:var(--gold)]">&#10024; Make it Featured to show more</span>
            <span className="block mt-0.5">
              {photos.length >= MAX_PHOTOS ? `You’ve added ${MAX_PHOTOS} photos. ` : ""}
              Featured ads can have up to {PHOTO_LIMITS.elevated.maxPhotos} photos and 5 videos of up to 3 minutes each. You can upgrade right after you post.
            </span>
          </div>
        )}
        {duplicatePhotoNos.length > 0 && (
          <p className="text-xs text-danger font-bold mt-1.5 mb-0">
            {duplicatePhotoNos.length === 1 ? "The photo outlined in red" : "The photos outlined in red"} appear{duplicatePhotoNos.length === 1 ? "s" : ""} to
            already be in use on another listing — remove {duplicatePhotoNos.length === 1 ? "it" : "them"} or replace with a different photo.
          </p>
        )}
        {photos.map(({ file, previewUrl }, i) =>
          refusedPhotos.has(file) ? (
            <p key={previewUrl} role="alert" data-refused-photo className="text-xs text-danger font-bold mt-1.5 mb-0">
              Photo {i + 1} (outlined in red): {refusedPhotos.get(file)}
            </p>
          ) : null,
        )}
        {(photos.length > 0 || photos.length < MIN_PHOTOS) && (
          <div className="flex flex-wrap gap-2.5 mt-2.5">
            {photos.map((photo, i) => (
              <div key={photo.previewUrl} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.previewUrl}
                  alt={`Photo ${i + 1}`}
                  className={`h-[100px] w-[100px] object-cover rounded-lg ${
                    duplicatePhotoNos.includes(i + 1) || refusedPhotos.has(photo.file) ? "ring-2 ring-danger ring-offset-2" : ""
                  }`}
                />
                {/* Top-left, same placement/style EditListingPhotos uses for the same job
                  * post-creation — index 0 is the cover by construction (see
                  * onSetCoverPhoto), no separate field to check. */}
                {i === 0 ? (
                  <span className="absolute top-1 left-1 bg-green text-on-green text-[10px] font-bold px-1.5 py-0.5 rounded">
                    Cover
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSetCoverPhoto(i)}
                    title="Make this the cover photo"
                    className="absolute top-1 left-1 bg-black/55 text-white text-[10px] font-bold px-1.5 py-0.5 rounded border-0 cursor-pointer"
                  >
                    ☆ Cover
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRemovePhoto(i)}
                  className="absolute -top-1.5 -right-1.5 w-[22px] h-[22px] rounded-full border-0 bg-surface text-danger font-bold cursor-pointer shadow-[0_1px_3px_rgba(0,0,0,0.3)]"
                >
                  ×
                </button>
              </div>
            ))}
            {/* The photos still needed, as empty slots that open the picker: the target is visible before anything is
              * added, and each slot is a large tap target of its own. */}
            {Array.from({ length: Math.max(0, MIN_PHOTOS - photos.length) }, (_, k) => photos.length + k + 1).map((no) => (
              <label
                key={`slot-${no}`}
                data-photo-slot
                className="h-[100px] w-[100px] rounded-lg border-[1.5px] border-dashed border-border bg-surface-alt flex flex-col items-center justify-center gap-0.5 cursor-pointer text-muted"
              >
                <input
                  type="file"
                  accept={PHOTO_ACCEPT}
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void onPhotosSelected(e.target.files);
                    e.target.value = "";
                  }}
                />
                <span className="text-xl leading-none">+</span>
                <span className="text-[11px] font-bold">{preparingPhotos ? "…" : `Photo ${no}`}</span>
              </label>
            ))}
          </div>
        )}
        {/* The "only added the first N" note is only true while the list is still full; the moment a
          * photo is removed it is stale, so it is hidden as well as cleared. */}
        {photoNotice && (photoNotice.kind === "file" || photos.length >= MAX_PHOTOS) && (
          <p className="text-danger text-[13px] mt-2 whitespace-pre-line">{photoNotice.text}</p>
        )}
        {offerFiles && photos.length < MAX_PHOTOS && (
          <PhotoFilesFallback
            onOpen={() => reportPostFieldEvent("photo_files_opened", { category })}
            onFiles={(files) => void onPhotosSelected(files, true)}
          />
        )}
        {fieldMessage("photos")}
        {slotCap ? (
          <div className="mt-2">
            <ListingSlotCapPrompt slotCap={slotCap} where="review" onCheckAgain={() => setSlotCap(null)} />
          </div>
        ) : error ? (
          <p className="text-danger text-[13px] mt-2">{error}</p>
        ) : null}
      </div>
    );
  }

  /** The video uploader and thumbnails. Placed after the category fields in the original form, straight after the photos in the redesign. */
  function renderVideoBlock() {
    return (
      <div className="max-w-[720px]">
        <label className={labelClass}>
          Video (optional, up to {videoEntitlement.maxVideos})
        </label>
        <p className="text-xs text-muted mt-0.5 mb-1.5">
          Up to {videoEntitlement.maxDurationSec}s each.
          {videoEntitlement.canUpgradeByBoosting && (
            <>
              {" "}
              <span className="font-bold text-[color:var(--gold)]">
                &#10024; Featured ads can add up to 5 videos, up to 3 minutes each.
              </span>
            </>
          )}
        </p>
        {assistedMode && (
          <p className="text-xs text-muted mt-0 mb-1.5">
            Not saved when posting for someone else. The seller can add videos after publishing.
          </p>
        )}
        {!assistedMode && videos.length < videoEntitlement.maxVideos && (
          <UploadZone
            accept="video/mp4,video/quicktime,video/webm,video/3gpp,video/x-matroska"
            onFiles={(files) => void onVideosSelected(files)}
            icon="video"
            label={preparingVideos ? "Preparing video…" : videos.length > 0 ? "Add another video" : "Add a video"}
            hint={`MP4 or MOV · up to ${VIDEO_SIZE_LABEL} and ${videoEntitlement.maxDurationSec}s each`}
          />
        )}
        {videos.length > 0 && (
          <div className="flex flex-wrap gap-2.5 mt-2.5">
            {videos.map((video, i) => (
              <div key={video.previewUrl} className="relative">
                <video
                  src={video.previewUrl}
                  className="h-[100px] w-[100px] object-cover rounded-lg bg-black"
                  muted
                />
                <button
                  type="button"
                  onClick={() => onRemoveVideo(i)}
                  className="absolute -top-1.5 -right-1.5 w-[22px] h-[22px] rounded-full border-0 bg-surface text-danger font-bold cursor-pointer shadow-[0_1px_3px_rgba(0,0,0,0.3)]"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {videoError && (
          <p className="text-danger text-[13px] mt-2">{videoError}</p>
        )}
      </div>
    );
  }

  async function onVideosSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    setVideoError(null);

    const room = videoEntitlement.maxVideos - videos.length;
    const candidates = Array.from(files).slice(0, room);
    if (files.length > room) {
      setVideoError(
        room <= 0
          ? videoEntitlement.canUpgradeByBoosting
            ? `You've reached the ${videoEntitlement.maxVideos}-video limit. Boost this listing after posting to add more.`
            : `Up to ${videoEntitlement.maxVideos} videos allowed.`
          : `Up to ${videoEntitlement.maxVideos} videos allowed — only added the first ${room}.`,
      );
    }

    setPreparingVideos(true);
    try {
      await addVideos(candidates);
    } finally {
      setPreparingVideos(false);
    }
  }

  async function addVideos(candidates: File[]) {
    for (const file of candidates) {
      if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
        setVideoError(`"${file.name}" isn't a supported video format.`);
        continue;
      }
      if (file.size > MAX_VIDEO_BYTES) {
        setVideoError(videoTooLargeMessage(file.name));
        continue;
      }
      // A courtesy check only — the server verifies actual duration via ffprobe regardless (see
      // readVideoDuration's doc comment for why an indeterminate result doesn't block the file).
      const durationSec = await readVideoDuration(file);
      if (
        durationSec !== undefined &&
        durationSec > videoEntitlement.maxDurationSec
      ) {
        setVideoError(
          videoEntitlement.canUpgradeByBoosting
            ? `"${file.name}" is longer than ${videoEntitlement.maxDurationSec}s. Boost this listing after posting to add longer videos.`
            : `"${file.name}" is longer than the ${videoEntitlement.maxDurationSec}s limit.`,
        );
        continue;
      }
      setVideos((prev) => [
        ...prev,
        { file, previewUrl: URL.createObjectURL(file), durationSec },
      ]);
    }
  }

  function onRemoveVideo(index: number) {
    // Same reasoning as onRemovePhoto: removing one is how a seller gets back under the limit.
    setVideoError(null);
    setVideos((prev) => {
      URL.revokeObjectURL(prev[index].previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  function onCityChange(newCityId: string) {
    setCityId(newCityId);
    setAreaQuery("");
    setAreaId(null);
  }

  /** Google's City/Area resolution is a suggestion, never auto-locked — the user can still
   * change the City select / Area field manually after the map pre-fills them. The local place
   * is saved as an area under the resolved city. A pin never creates a city.
   *
   * Applied directly when the pin resolves to a city. A pin outside every curated catchment does
   * not create a city — the area name is filled in and the seller picks the city. See
   * docs/plans/canonical-city-catchment.md. */
  function onPinChange(
    nextPin: { lat: number; lng: number },
    suggestion: ReverseGeocodeResultDto | null,
  ) {
    setPin(nextPin);
    setPinLookingUp(!suggestion);
    setPinLookupFailed(false);
    // Only a pin the seller just placed: a restored pin looked up again, or a retry, is not a move.
    if (pinPlacedRef.current) pinTrackRef.current = recordPinMove(pinTrackRef.current, nextPin, Date.now());
    pinPlacedRef.current = false;
    if (!suggestion) return;
    setPinNoCity(!suggestion.cityId);
    // Outside every city we list: make the seller choose, rather than keeping a stale default.
    if (!suggestion.cityId) setCityId("");

    if (suggestion.cityId) {
      setCities((prev) =>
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
      onCityChange(suggestion.cityId);
      setPinLookupNote(
        suggestion.isNewCity
          ? `We've added ${suggestion.cityName ?? "this city"} as a new city on Bhavano!`
          : null,
      );
    } else {
      setPinLookupNote(
        suggestion.resolvedLocality
          ? `This place isn't inside a city we list. Pick the city, and we'll save ${suggestion.resolvedLocality} as the area.`
          : "Couldn't confidently match a city here — please pick City and Area below.",
      );
    }

    if (suggestion.resolvedLocality) {
      setAreaId(suggestion.areaId ?? null);
      setAreaQuery(suggestion.resolvedLocality);
      setAreaAlternatives(suggestion.areaAlternatives ?? []);
    }
  }

  // "Whole price vs price per unit" is only offered for a sell/lease listing whose category has
  // an area field — see priceMode's own comment.
  const priceUnitAreaField =
    category && transactionType && allowsPerUnitPrice(transactionType, market.id)
      ? categoryFieldsFor(category, market.id).find((field) => field.type === "area")
      : undefined;
  const currentAreaUnit = (attributes[`${priceUnitAreaField?.key}Unit`] as AreaUnit | undefined) ?? "sqft";
  // 0 is a real, submittable price ("Contact for price") for pg/coworking — see
  // PRICE_ON_REQUEST_CATEGORIES's own doc comment. Every other category still needs a real one.
  const priceOnRequestAllowed = !!category && PRICE_ON_REQUEST_CATEGORIES.has(category);
  // Same range check the server makes, on the total — here so it's caught before the preview and
  // before any photo upload, not after pressing Publish.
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
  // Everything the BFF would reject on Post ad, checked here instead, in form order, so the
  // seller fixes it beside the field rather than meeting it on the preview. `missing` is just
  // not filled in yet (a muted hint); anything else is a value that has to change (red).
  // Every required-field check on this step except title/description, in display order — the
  // single source of truth for both canGenerateCopy below (nothing else needed there) and
  // detailsIssue (checked first, falling through to title/description only once these are all
  // satisfied — so the Preview button's message always surfaces something else missing before it
  // ever asks for Title/Description, now that those two sit at the end of the step).
  // Everything still wrong on this step, in form order (shared with the mobile wizard and tested in
  // packages/types). The first entry is what the one-line "To preview" message used to show; the rest feed the
  // "N left" chip, the jump-to-first-problem on Preview, and the message under each field.
  const issues = postDetailsIssues({
    hasPin: !!pin,
    pinLookingUp,
    pinLookupFailed,
    hasCity: !!cityId,
    areaText: areaQuery,
    areaIsExisting: !!areaId,
    areaMaxLength: AREA_NAME_MAX_LENGTH,
    needsPostedBy: categoryHasPostedBy && !assistedMode,
    postedByAnswered: !!sellerTypeFromBroker(attributes.fromBroker),
    category,
    transactionType,
    attributes,
    priceMissing: !(Number(price) > 0) && !priceOnRequestAllowed,
    priceIssue,
    totalPrice,
    photoCount: photos.length,
    minPhotos: MIN_PHOTOS,
    askSellerType,
    sellerTypeAnswered: !!postedAs,
    assistedProblem: assistedMode ? assistedSellerProblem(assistedSeller, market.id) : null,
    title,
    titleMin: TITLE_MIN_LENGTH,
    description,
    descriptionMin: DESCRIPTION_MIN_LENGTH,
    marketId: market.id,
  });
  /** Photos are all that is missing: the ad can be saved without them and finished later. Never for an ad staff post for a seller. */
  const canSaveForPhotosLater = !assistedMode && issues.length > 0 && issues.every((issue) => issue.target === "photos");
  // The AI copy helper writes the title and description, so only the other problems stop it.
  // In the guided flow photos can be put off until after the text, and the writer does not look at them.
  const firstOtherIssue = issues.find((issue) => issue.group === "other" && !(guidedActive && issue.target === "photos")) ?? null;
  const otherFieldsIssue: { text: string; missing: boolean } | null = firstOtherIssue
    ? { text: firstOtherIssue.text, missing: firstOtherIssue.missing }
    : null;
  const detailsIssue: { text: string; missing: boolean } | null = issues[0]
    ? { text: issues[0].text, missing: issues[0].missing }
    : null;

  // Which problems to put a message under. Nothing appears while the seller is still working through the form: a
  // field's own message shows once they have left it, and every message shows after a blocked Preview tap.
  const [attemptedPreview, setAttemptedPreview] = useState(false);
  const [touchedTargets, setTouchedTargets] = useState<ReadonlySet<string>>(new Set());
  const [highlightTarget, setHighlightTarget] = useState<string | null>(null);

  // "Use details from your last ad": one fetch per category when the seller is signed in. Shown only if it would
  // actually fill something in, and never overwrites what has been typed (docs/plans/post-details-step-experience.md,
  // Phase 2).
  const [lastAd, setLastAd] = useState<LastListingDetailsDto | null>(null);
  const [lastAdCopied, setLastAdCopied] = useState<string[] | null>(null);
  const lastAdFetchedFor = useRef<string | null>(null);
  useEffect(() => {
    if (step !== "details" || !category || !token || assistedMode) return;
    if (lastAdFetchedFor.current === category) return;
    lastAdFetchedFor.current = category;
    void lastListingDetailsAction(category).then((result) => {
      if (result) setLastAd(result);
    });
  }, [step, category, token, assistedMode]);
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
    reportPostFieldEvent("chip_tapped", { field: "reuse_last_ad", category, left: lastAdPreview.copiedKeys.length });
  }

  // Visible autosave: the form is already saved on this device (post-ad-draft-autosave.md); say so.
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const shownMessages: Record<string, string> = {};
  for (const issue of issues) {
    if ((attemptedPreview || touchedTargets.has(issue.target)) && !(issue.target in shownMessages)) {
      shownMessages[issue.target] = issue.text;
    }
  }
  const attributeErrors: Record<string, string> = {};
  for (const [target, text] of Object.entries(shownMessages)) {
    const key = attributeKeyForTarget(target);
    if (key) attributeErrors[key] = text;
  }
  function markTouched(target: string) {
    setTouchedTargets((prev) => (prev.has(target) ? prev : new Set(prev).add(target)));
  }
  function ringFor(target: string): string {
    return highlightTarget === target ? "rounded-[10px] ring-2 ring-danger ring-offset-2 ring-offset-surface" : "";
  }
  function fieldMessage(target: string) {
    const text = shownMessages[target];
    return text ? (
      <p role="alert" className="text-xs text-danger mt-1 mb-0">
        {text}
      </p>
    ) : null;
  }
  // Redesigned form only: how each required field is drawn (a soft red border while empty, solid red once its problem is on screen, green once
  // filled). The same list that drives the "N left" chip says which fields are unfilled. See requiredFieldState.ts.
  const showRequiredBorders = newLook;
  const requiredKeys =
    showRequiredBorders && category && transactionType
      ? categoryFieldsFor(category, market.id).filter((f) => f.required && fieldIsVisible(f, transactionType, attributes, market.id)).map((f) => f.key)
      : [];
  const attributeStates = showRequiredBorders ? requiredAttributeStates(requiredKeys, issues, shownMessages) : undefined;
  const stateOf = (target: string) => (showRequiredBorders ? requiredState(issueForTarget(issues, target), target in shownMessages) : undefined);
  const fieldFeedback: FieldFeedback = {
    errors: attributeErrors,
    highlightKey: highlightTarget ? attributeKeyForTarget(highlightTarget) : null,
    issues,
    states: attributeStates,
    onBlurField: (key) => {
      markTouched(`attr:${key}`);
      if (key === "fromBroker") markTouched("posted_by");
    },
  };
  function flashTarget(target: string) {
    setHighlightTarget(target);
    window.setTimeout(() => setHighlightTarget((current) => (current === target ? null : current)), 2500);
  }

  // Phase 0 of docs/plans/post-details-step-experience.md: where on this step do sellers stall?
  const detailsStartRef = useRef(0);
  const firstTouchSentRef = useRef(false);
  const lastTouchedRef = useRef<string | null>(null);
  const leftViaPreviewRef = useRef(false);
  /** Problems still left, for the exit event. Updated every render. */
  const issuesLeftRef = useRef(0);
  issuesLeftRef.current = issues.length;
  /** Ways of placing the pin already reported in this visit to Details, so a seller dragging it ten times sends one event. */
  const pinMethodsSentRef = useRef(new Set<string>());
  /** The pin moves since the location was last settled, for the `pin_settled` event. */
  const pinTrackRef = useRef<PinTrack | null>(null);
  const pinPlacedRef = useRef(false);
  const categoryRef = useRef<string | null>(null);
  categoryRef.current = category;
  useEffect(() => {
    if (step !== "details") return;
    detailsStartRef.current = Date.now();
    firstTouchSentRef.current = false;
    lastTouchedRef.current = null;
    leftViaPreviewRef.current = false;
    pinMethodsSentRef.current = new Set();
    pinTrackRef.current = null;
    const sendExit = () => {
      if (leftViaPreviewRef.current) return;
      leftViaPreviewRef.current = true;
      reportPostFieldEvent("details_exit", {
        field: lastTouchedRef.current,
        category: categoryRef.current,
        ms: Date.now() - detailsStartRef.current,
        left: issuesLeftRef.current,
      });
    };
    window.addEventListener("pagehide", sendExit);
    return () => {
      window.removeEventListener("pagehide", sendExit);
      sendExit();
    };
  }, [step]);
/** Enter in a single-line box moves to the next field instead of doing nothing. Left alone in a textarea (where it
   * is a new line), on buttons, in selects, and in the map's address search (where it chooses a suggestion). */
  function onDetailsKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (!(target instanceof HTMLInputElement)) return;
    if (!["text", "number", "tel", "email", "search"].includes(target.type)) return;
    if (target.closest("#post-field-location")) return;
    const all = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        "input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]):not([disabled]), select:not([disabled]), textarea:not([disabled])",
      ),
    ).filter((el) => el.offsetParent !== null && !el.closest("#post-field-location"));
    const next = all[all.indexOf(target) + 1];
    if (!next) return;
    event.preventDefault();
    next.focus();
  }
  /** A text box on Details has focus, so on a phone the keyboard is probably open. */
  const [typingInDetails, setTypingInDetails] = useState(false);
  const typingEndRef = useRef<number | undefined>(undefined);
  function isTextEntry(target: EventTarget | null): boolean {
    if (target instanceof HTMLTextAreaElement) return true;
    if (!(target instanceof HTMLInputElement)) return false;
    return !["checkbox", "radio", "file", "button", "submit", "range", "color"].includes(target.type);
  }
  function onDetailsBlur(event: { target: EventTarget | null }) {
    if (!isTextEntry(event.target)) return;
    // Not at once: tapping a button low on the screen ends the typing, and the bar would come back under the finger and take the tap.
    window.clearTimeout(typingEndRef.current);
    typingEndRef.current = window.setTimeout(() => setTypingInDetails(false), 250);
  }
  // Closing the keyboard on Android (back gesture, the keyboard's hide key) leaves the text box focused, so no blur
  // comes and the bottom bar stayed hidden with Preview in it: a seller on 8 Dec 2026 finished the form and never found
  // the button. The visible viewport growing back to the window's height means the keyboard is down, so show the bar.
  useEffect(() => {
    if (!typingInDetails) return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    const onResize = () => {
      // height * scale cancels pinch zoom, which shrinks the visual viewport without any keyboard.
      if (viewport.height * viewport.scale >= window.innerHeight * KEYBOARD_CLOSED_RATIO) setTypingInDetails(false);
    };
    viewport.addEventListener("resize", onResize);
    return () => viewport.removeEventListener("resize", onResize);
  }, [typingInDetails]);

  function onPinMethod(method: PinSetMethod) {
    lastTouchedRef.current = "location";
    pinPlacedRef.current = true;
    if (pinMethodsSentRef.current.has(method)) return;
    pinMethodsSentRef.current.add(method);
    reportPostFieldEvent("pin_set", { field: method, category: categoryRef.current, ms: Date.now() - detailsStartRef.current });
  }
  /** The seller has moved on from the location: how far the pin travelled from where it first landed, in how many moves. */
  function reportPinSettled() {
    if (!pinTrackRef.current) return;
    reportPostFieldEvent("pin_settled", { ...pinSettledDetail(pinTrackRef.current, Date.now()), category: categoryRef.current });
    pinTrackRef.current = null;
  }
  function onPinLookupFailed() {
    setPinLookingUp(false);
    setPinLookupFailed(true);
    // The last area belongs to an earlier pin. Empty, a saved draft looks the pin up again when it is reopened.
    setAreaQuery("");
    setAreaId(null);
    setAreaAlternatives([]);
    reportPostFieldEvent("pin_lookup_failed", { category: categoryRef.current });
  }
  /** Taps count as touching a field too: chips, toggles, the map and buttons do not take keyboard focus on every phone (Safari
   * never focuses a tapped button), so with focus alone the last field touched stayed on the first text box. */
  function onDetailsFocus(event: { target: EventTarget | null; type?: string }) {
    if (event.type === "focus" && isTextEntry(event.target)) {
      window.clearTimeout(typingEndRef.current);
      setTypingInDetails(true);
    }
    const holder = (event.target as HTMLElement).closest<HTMLElement>('[id^="post-field-"]');
    const target = holder ? holder.id.slice("post-field-".length) : null;
    // Guided: the question on screen instead (set by onQuestion), so `details_exit` says which one people leave at.
    if (target && !guidedActive) lastTouchedRef.current = target;
    if (!firstTouchSentRef.current) {
      firstTouchSentRef.current = true;
      reportPostFieldEvent("first_touch", {
        field: target,
        category: categoryRef.current,
        ms: Date.now() - detailsStartRef.current,
      });
    }
  }
  // A reload on Preview (iPhone Safari reloading a tab the seller came back to, pull-to-refresh, a deploy) used to leave
  // the seller at the top of the form under the "restored" notice, with their ad already saved and only the payment
  // left (a seller on 5 Dec 2026 left four seconds later). So reopen Preview through the same
  // onPreview a tap uses (it asks for sign-in again only if the session has gone). Anything that did not come back,
  // such as a photo the browser lost, keeps the seller on Details, where it shows.
  useEffect(() => {
    if (!resumePreviewRef.current || step !== "details") return;
    resumePreviewRef.current = false;
    if (issues.length > 0) return;
    leftViaPreviewRef.current = true;
    void onPreview();
    // Once, on the first render of the restored Details step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  /** Preview with things left does not do nothing: it takes the seller to the first problem. */
  function onPreviewTap() {
    if (issues.length === 0) {
      reportPinSettled();
      leftViaPreviewRef.current = true;
      void onPreview();
      return;
    }
    const first = issues[0];
    setAttemptedPreview(true);
    flashTarget(first.target);
    scrollToTarget(first.target);
    reportPostFieldEvent("preview_blocked", { field: first.target, category, left: issues.length });
  }
  function onChipTap() {
    const first = issues[0];
    if (!first) return;
    flashTarget(first.target);
    scrollToTarget(first.target);
    reportPostFieldEvent("chip_tapped", { field: first.target, category, left: issues.length });
  }

  // AI Generate's whole purpose is to fill title/description, so requiring them first would be
  // circular — hence `otherFieldsIssue` alone, not `detailsIssue`. No listingId sent at this
  // point: the posting wizard's own `listingId` state (above) is a client-generated UUID for
  // upload storage, not a real row — sending it would 404. Tier is always 'free' here regardless
  // (see docs/plans/ai-listing-copy-assist.md); the regenerate-with-Featured flow lives on the
  // success step, once a real, possibly-boosted listing exists.
  const canGenerateCopy = !!category && !!transactionType && !otherFieldsIssue;

  // `opts.listingId` switches this to the post-creation "regenerate with Featured" shape (see
  // the success step below) — structured fields are omitted entirely in that case, since the BFF
  // re-derives everything (and the real tier) from the DB row rather than trusting the client.
  async function handleGenerateCopy(field: "title" | "description", opts?: { listingId?: string; secondLanguage?: IndianLanguage }) {
    if (!opts?.listingId && (!canGenerateCopy || !category || !transactionType)) return;

    // Details-step call (no listingId) always generates both fields together now that there's a
    // single combined button for it — `field` is still threaded through for the listingId/
    // regenerate-banner call below, which stays single-field (description only, Featured-tier)
    // and unrelated to this. Checked before the API call, so cancelling costs nothing — no token
    // fetch, no rate-limit hit.
    if (!opts?.listingId) {
      if (
        ((titleIsOwn && ownTitle.trim()) || (descriptionIsOwn && ownDescription.trim())) &&
        !window.confirm("Replace your current Title and Description with AI-generated versions?")
      ) {
        return;
      }
    } else {
      const existing = field === "title" ? title : description;
      if (
        existing.trim() &&
        !window.confirm(`Replace your current ${field === "title" ? "Title" : "Description"} with an AI-generated one?`)
      ) {
        return;
      }
    }

    setAiGenerateError(null);

    let activeToken = token;
    if (!activeToken) {
      activeToken = await getAccessTokenAction();
      setToken(activeToken);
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
    const result = await generateListingCopyAction(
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
    );
    if (!opts?.listingId) {
      setGeneratingTitle(false);
      setGeneratingDescription(false);
    } else {
      (field === "title" ? setGeneratingTitle : setGeneratingDescription)(false);
    }

    // The BFF's RateLimitGuard records a hit for any request that gets past auth, success or
    // not — NEEDS_LOGIN_ERROR is the one outcome where the request never actually reached it (see
    // generateListingCopyAction), so it's the one case excluded here. A 429 here harmlessly
    // decrements into the same `remaining: 0` the clamp below already lands on.
    if (result.success || result.error !== NEEDS_LOGIN_ERROR) {
      setAiUsage((prev) => (prev ? { ...prev, used: Math.min(prev.limit, prev.used + 1), remaining: Math.max(0, prev.remaining - 1) } : prev));
    }

    if (!result.success) {
      if (result.error === NEEDS_LOGIN_ERROR) {
        requireLogin({ onSuccess: () => void handleGenerateCopy(field, opts) });
        return;
      }
      setAiGenerateError(result.error);
      return;
    }

    if (result.result.title) setTitle(result.result.title.slice(0, TITLE_MAX_LENGTH));
    if (result.result.description) {
      // Reuses the same `description` state the details-step textarea binds to — nothing else
      // reads it once the listing already exists (we're on the success step here), so it
      // doubles as the editable preview buffer for this regenerate-then-Apply flow.
      setDescription(result.result.description.slice(0, DESCRIPTION_MAX_LENGTH));
      setSecondLanguageDescription(result.result.descriptionSecondLanguage ?? null);
      setActiveDescriptionLang("en");
      if (opts?.listingId) {
        setRegeneratedDescriptionReady(true);
        setRegenerateApplied(false);
      }
    }
  }

  async function applyRegeneratedDescription() {
    if (!createdListing) return;
    setRegenerateApplying(true);
    const result = await updateListingAction(createdListing.id, { description });
    setRegenerateApplying(false);
    if (result.success) setRegenerateApplied(true);
    else setAiGenerateError(result.error);
  }

  // Switches which language's text the single description textarea shows. `secondLanguageDescription`
  // always holds whichever language ISN'T currently active (not literally "the non-English one")
  // — both stay cached locally so either can be reselected without a second AI call. Whichever
  // text is visible when the ad is submitted is what gets saved; see
  // docs/plans/ai-listing-copy-assist.md on why this is an in-page toggle, not a second browser
  // tab or a second indexed URL.
  function switchDescriptionLang(lang: "en" | IndianLanguage) {
    if (lang === activeDescriptionLang || secondLanguageDescription === null) return;
    setDescription(secondLanguageDescription);
    setSecondLanguageDescription(description);
    setActiveDescriptionLang(lang);
  }

  /**
   * "Preview Ad" — where the account is first asked for, except in the US (`postPreviewNeedsLogin`), where it is asked for at Publish:
   * nobody there had reached Preview by 2026-12-22, and an owner is asked to sign in only once they have seen their ad
   * (docs/plans/us-fix-first.md).
   *
   * The login used to be a wall on arrival: a modal over an empty page, before the visitor had
   * seen that the form is short and free. It now waits until the details are filled in and the
   * visitor asks to preview, so the preview (and its boost/checkout options) is only ever shown
   * to someone who can actually publish it. `onSuccess` moves straight on to the preview rather
   * than leaving the visitor on the form to press the button again.
   *
   * Same server-side token check as onSubmit below, for the same reason: `token` is seeded from a
   * server-rendered prop and does not update just because a client-side login happened.
   */
  async function onPreview() {
    let activeToken = token;
    if (!activeToken) {
      activeToken = await getAccessTokenAction();
      setToken(activeToken);
    }
    setPhotoNotice(null);
    setError(null);
    setSellerTypeMissing(false);
    if (!activeToken && market.postPreviewNeedsLogin) {
      pushDataLayerEvent("post_login_required", { step });
      reportLoginRequired(step);
      requireLogin({ onSuccess: () => void onPreview() });
      return;
    }
    // Do not await a server call before this: doing so broke the browser's Back from Preview (post-ad-preview-back).
    // The restore notice has done its job once the seller has gone through the details.
    setDraftRestored(false);
    setStep("review");
  }

  /**
   * Publish. Still checks for an account itself: onPreview asked for one, but a session can lapse
   * between previewing and publishing, and a stale preview is not a reason to fail the post.
   *
   * `onSuccess` resumes this same call rather than returning the user to a form with a button to
   * press again, which would read as the first press having failed. It is safe because Google
   * sign-in no longer reloads the page (see AuthGateProvider.handleGoogle); before that, this
   * function's own closure — photos included — would not have survived the round trip.
   */
  async function onSubmit() {
    // Record the confirmed alert channel (best-effort: a failed save must never stop the ad from posting).
    if (!assistedMode && alertChoice.primary) void saveAlertPrimaryChannelAction(alertChoice.primary).catch(() => undefined);

    try {
      setPending(true);
      await previewSaveRef.current;
      setPending(false);
      await publish("post");
    } catch (submitError) {
      // A server action rejects rather than returning `{ error }` when the request itself fails
      // (connection dropped, or a body Next.js can't parse). Without this the button stays on
      // "Posting…" for good.
      setPending(false);
      reportPostError("publish_exception", submitError instanceof Error ? submitError.message : String(submitError));
      setError("Your ad couldn't be sent. Check your internet connection and try again.");
    }
  }

  /** "Save my ad and add photos later": keeps it on the server, hidden, and goes to the page where the photos are added. */
  async function onSaveForPhotosLater() {
    try {
      setPending(true);
      // A save made on an earlier visit to Preview may still be on its way.
      await previewSaveRef.current;
      await publish("photosLater");
    } catch (saveError) {
      setPending(false);
      reportPostError("photos_later_exception", saveError instanceof Error ? saveError.message : String(saveError));
      setError("Your ad couldn't be saved. Check your internet connection and try again.");
    }
  }

  /** "preview" saves the ad, hidden, behind the Preview screen: it asks for nothing and reports only what the seller
   * has to change. "post" is the Post button, which saves over that same ad and publishes it.
   * "photosLater" is a button too, so it asks and reports like "post", but needs no photos and publishes nothing. */
  async function publish(mode: "preview" | "post" | "photosLater") {
    const posting = mode !== "preview";
    const photosLater = mode === "photosLater";
    const resume = () => void (photosLater ? onSaveForPhotosLater() : onSubmit());
    if (!category || !transactionType) return;
    if (!posting && ((askSellerType && !postedAs) || photos.length < MIN_PHOTOS)) return;
    if (askSellerType && !postedAs) {
      backToDetails();
      setSellerTypeMissing(true);
      setTimeout(() => sellerTypeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
      return;
    }
    const assistedProblem = assistedMode ? assistedSellerProblem(assistedSeller, market.id) : null;
    if (assistedProblem) {
      setError(assistedProblem);
      return;
    }
    // Belt-and-suspenders: the Preview button on Details already blocks fewer than MIN_PHOTOS, but
    // if `photos` is ever below it by the time "Post ad" is pressed on Review, the server's own
    // re-check (ListingsService.create) would otherwise reject the request from a screen with no
    // photo-add/remove UI of its own — a dead end that only ever fails the same way again. Sending
    // the visitor back to Details with something to actually do about it, instead of a repeatable
    // server error, is what turned one real session into four identical failures over 40 minutes.
    if (!photosLater && photos.length < MIN_PHOTOS) {
      backToPhotos();
      setPhotoNotice({
        kind: "file",
        text: `Add at least ${MIN_PHOTOS} photos before posting — only ${photos.length} ${photos.length === 1 ? "is" : "are"} ready.`,
      });
      setTimeout(() => photoSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
      return;
    }

    if (posting) {
      setPending(true);
      setError(null);
      setUploadProgress(null);
    }

    // `loggedIn`/`token` are both server-rendered (the latter seeded from an `accessToken`
    // prop) — neither one updates just because a client-side login happened.
    // AuthGateProvider.onLoginSuccess deliberately runs its `resume()` callback (this function,
    // on a resumed call) *before* router.refresh(), so a check gated on those two alone would
    // always see their pre-login values and loop straight back into requireLogin() without ever
    // reaching this fallback — always ask the server directly instead, which by the time this
    // runs (after the login's own server action already set the session) reliably has the
    // answer. A no-op on the ordinary already-logged-in path, where the token was
    // server-rendered into this component and this whole block just re-confirms it.
    let activeToken = token;
    if (!activeToken) {
      activeToken = await getAccessTokenAction();
      setToken(activeToken);
    }
    if (!activeToken) {
      if (!posting) return;
      setPending(false);
      pushDataLayerEvent("post_login_required", { step });
      reportLoginRequired(step);
      requireLogin({ onSuccess: resume });
      return;
    }

    // A verified phone is required to publish (buyers reach the seller by phone; it is also the
    // spam control) but login no longer collects one, so a Google/Apple account arrives here
    // without it. Checked below, after the uploads it has no dependency on have already started —
    // see the result handling below. The BFF re-checks authoritatively on create.
    // Not for an assisted ad: the seller proves their phone when they claim it. Nor in a market with no way to send a
    // code (the US): the BFF does not ask there either.
    const publisherPromise =
      assistedMode || !market.publishRequiresVerifiedPhone ? Promise.resolve(null) : getUserContactAction();

    // The ad is stored on reaching Preview and needs a verified phone, so there it is asked for before any upload.
    if (!posting) {
      const contact = await publisherPromise;
      if (contact && !contact.phone) {
        requireVerifiedPhone({ onSuccess: saveAtPreview });
        return;
      }
    }

    // Uploaded with up to 3 in flight at once (runWithConcurrency) rather than one at a time —
    // see docs/plans/posting-speed-and-progress.md: sequential upload of every photo then every
    // video was the dominant cost in how slow posting felt, since server-side processing
    // (watermarking, variants) already runs in the background and never blocked this. 3 covers
    // MAX_PHOTOS (6) in two waves.
    //
    // Each photo's own result is captured rather than thrown, because a pool worker throwing
    // only fails *that* worker — the original behavior (abort the whole submit on the first
    // failure) has to be reconstructed after the pool settles instead. `photoFailure` also stops
    // new workers from starting real work once set, though an upload already in flight when it's
    // set will still land — exactly zero extra uploads past a failure isn't achievable once work
    // is genuinely concurrent, which is the trade this makes for the speed.
    //
    // A photo that is itself the problem does not stop the others: every bad one is then named at once, and the good ones are
    // already stored for the next try.
    type PhotoFailure = { kind: "needsLogin" | "other"; photoNo: number; message?: string };
    let photosCompleted = 0;
    let photoFailure: PhotoFailure | null = null;
    const refused = new Map<File, string>();
    const photoResultsPromise = runWithConcurrency(photos, 3, async (picked, i) => {
      const photoNo = i + 1;
      if (photoFailure) return null;
      const alreadyStored = uploadedPhotosRef.current.get(picked.file);
      if (alreadyStored && alreadyStored.photoNo === photoNo) {
        photosCompleted++;
        setUploadProgress({ phase: "photos", current: photosCompleted, total: photos.length });
        return alreadyStored;
      }
      // Read up front so a photo whose file iOS has since deleted fails here, by number, instead
      // of being sent as a truncated upload.
      let file: File;
      try {
        file = await inMemoryCopy(picked.file);
      } catch {
        refused.set(picked.file, "This photo can no longer be read. Remove it and add it again.");
        return null;
      }
      const formData = new FormData();
      formData.set("file", file);
      formData.set("listingId", listingId);
      formData.set("photoNo", String(photoNo));
      const uploadResult = await uploadPhotoAction(formData);
      if (uploadResult.refused && uploadResult.error) {
        refused.set(picked.file, uploadResult.error);
        return null;
      }
      if (uploadResult.error || !uploadResult.hash || !uploadResult.ext) {
        photoFailure ??= {
          kind: uploadResult.error === NEEDS_LOGIN_ERROR ? "needsLogin" : "other",
          photoNo,
          message: uploadResult.error,
        };
        return null;
      }
      photosCompleted++;
      setUploadProgress({ phase: "photos", current: photosCompleted, total: photos.length });
      const stored = { photoNo, hash: uploadResult.hash, ext: uploadResult.ext };
      uploadedPhotosRef.current.set(picked.file, stored);
      return stored;
    });

    // Video never blocks the post — if a single upload fails, drop it and continue rather than
    // aborting the whole submission the way a failed photo upload does (photos are required,
    // video is additive). ListingsService.create() also re-validates and silently trims against
    // the caller's current entitlement, so this array is best-effort even before it gets there.
    // Concurrency 2, not 3 like photos — matches the BFF's own global video-upload cap
    // (MAX_CONCURRENT_VIDEO_UPLOADS in video-upload.guard-rails.ts) exactly; going higher only
    // trades client-side parallelism for more 503s from that shared limit.
    const videosToUpload = assistedMode ? [] : videos;
    let videosCompleted = 0;
    const videoResultsPromise = runWithConcurrency(videosToUpload, 2, async (video, i) => {
      const alreadyStored = uploadedVideosRef.current.get(video.file);
      if (alreadyStored) return alreadyStored;
      try {
        const result = await uploadVideoDirect(video.file, listingId, activeToken, (fraction) =>
          setUploadProgress({ phase: "video", current: i + 1, total: videosToUpload.length, fraction }),
        );
        videosCompleted++;
        setUploadProgress({ phase: "video", current: videosCompleted, total: videosToUpload.length });
        uploadedVideosRef.current.set(video.file, result);
        return result;
      } catch (uploadError) {
        if (posting) setError(uploadError instanceof Error ? uploadError.message : "Failed to upload a video");
        return null;
      }
    });

    // The phone check and both upload pools share nothing — none reads a value the others
    // produce — so they run together rather than one after another. (The video pool only ever
    // started after photos fully finished before this change, even though it needs nothing from
    // them either.)
    const [publisher, photoResults, uploadedVideoResults] = await Promise.all([
      publisherPromise,
      photoResultsPromise,
      videoResultsPromise,
    ]);

    if (publisher && !publisher.phone) {
      if (!posting) return;
      setPending(false);
      requireVerifiedPhone({ onSuccess: resume });
      return;
    }

    // Asserted, not just annotated — TS's control-flow narrowing gets confused by a `let`
    // mutated only inside the pool's async closures above (it can't see that `await
    // runWithConcurrency(...)` guarantees every worker already ran), and otherwise narrows
    // `photoFailure` to `null` here regardless of the declared type, making every `.kind`/
    // `.photoNo`/`.message` access below a false "does not exist on type 'never'" error.
    const failure = photoFailure as PhotoFailure | null;
    // Preview has no photo controls, so the seller is taken to the photos, as for a duplicate. Also when Preview's own save finds it:
    // otherwise the ad is silently not saved, and Post fails later for the same reason. A lapsed session is dealt with first.
    setRefusedPhotos(refused);
    if (refused.size > 0 && failure?.kind !== "needsLogin") {
      if (posting) setPending(false);
      const [file, message] = [...refused][0];
      reportPostError(posting ? "publish" : "preview", `Photo ${photos.findIndex((p) => p.file === file) + 1}: ${message}`);
      // Preview's save runs behind the screen: a seller who has already gone back is not moved again.
      if (posting || stepRef.current === "review") {
        backToPhotos();
        setTimeout(() => photoSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
      }
      return;
    }
    if (failure) {
      if (!posting) return;
      setPending(false);
      // A session can lapse between onSubmit's own upfront check and this request (a slow
      // upload in between, a token that expired in the interim) — reopen the login dialog
      // rather than leaving the advertiser looking at a plain error for something a login
      // fixes. onSuccess resumes the whole submit, same as the upfront check's own requireLogin.
      if (failure.kind === "needsLogin") {
        requireLogin({ onSuccess: resume });
      } else {
        // A message written for the person is shown as is, with the photo
        // named. Anything technical becomes a plain retry, which only resends what failed.
        const friendly = failure.message && !failure.message.startsWith("BFF upload failed") ? failure.message : null;
        setError(
          friendly
            ? `Photo ${failure.photoNo}: ${friendly}`
            : `Photo ${failure.photoNo} didn't upload. Check your internet connection and try again. Photos that already uploaded won't be sent twice.`,
        );
      }
      return;
    }
    const uploadedPhotos = photoResults.filter((r): r is NonNullable<typeof r> => r !== null);
    const uploadedVideos = uploadedVideoResults.filter((r): r is NonNullable<typeof r> => r !== null);

    const needsCheckout =
      category &&
      planPricingSettings &&
      listingPublishRequiresCheckout(category, planPricingSettings.platformFee, boostIntent);

    const listingInput: CreateListingInput = {
      id: listingId,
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
      postedAs: profileSellerType ? undefined : (sellerTypeFromBroker(attributes.fromBroker) ?? postedAs ?? undefined),
      ...(needsCheckout
        ? {
            checkoutIntent: boostIntent
              ? {
                  boostDays: boostIntent.duration,
                  includeInstantAlerts: boostIntent.includeInstantAlerts,
                }
              : undefined,
          }
        : {}),
    };
    if (!posting) {
      const saved = await savePreviewListingAction({ ...listingInput, checkoutIntent: undefined });
      if (saved.success) {
        // Paid for or published elsewhere since (My listings, another tab): show it as done, never post it twice.
        if (saved.listing.publishState !== "pending_checkout") {
          setCreatedListing(saved.listing);
          draftSavingRef.current = false;
          void clearPostAdDraft();
          setStep("success");
          return;
        }
        setSavedAtPreview(true);
      } else if (saved.duplicatePhotoNos?.length) {
        setDuplicatePhotoNos(saved.duplicatePhotoNos);
        backToPhotos();
        setTimeout(() => photoSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
      } else if (saved.slotCap) {
        setSlotCap(saved.slotCap);
      } else if (saved.error?.includes(OTHER_OWNERS_AD_MESSAGE)) {
        // This device's draft was saved by another account.
        forgetSavedAd();
      }
      return;
    }

    setUploadProgress({ phase: "creating", current: 1, total: 1 });
    const result = photosLater
      ? await savePhotosLaterListingAction({ ...listingInput, checkoutIntent: undefined })
      : assistedMode && assistedSeller.sellerType
        ? await createAssistedListingAction({
            ...listingInput,
            // A "Posted by Broker / Agent" answer pre-filled from the admin's own profile would
            // otherwise contradict the seller's.
            attributes:
              "fromBroker" in attributes
                ? { ...attributes, fromBroker: assistedSeller.sellerType === "agent" ? "yes" : "no" }
                : attributes,
            claimPhone: assistedSeller.phone,
            claimName: assistedSeller.name.trim(),
            postedAs: assistedSeller.sellerType,
          })
        : await createListingAction({ ...listingInput, deferPostedConfirmation: true });

    if (!result.success) {
      setPending(false);
      if (result.error === NEEDS_LOGIN_ERROR) {
        requireLogin({ onSuccess: resume });
        return;
      }
      // Backstop for a phone that went missing between the check above and this request.
      if (result.error?.includes(PHONE_VERIFICATION_REQUIRED_MESSAGE)) {
        requireVerifiedPhone({ onSuccess: resume });
        return;
      }
      // Same "bounce back to Details with something to actually do about it" reasoning as the
      // MIN_PHOTOS check in publish() above — Review has no photo-add/remove UI of its own, so
      // leaving the error here would be a dead end that only fails the same way again.
      if (result.duplicatePhotoNos?.length) {
        setDuplicatePhotoNos(result.duplicatePhotoNos);
        backToPhotos();
        setTimeout(() => photoSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
        return;
      }
      if (result.error?.includes(OTHER_OWNERS_AD_MESSAGE)) forgetSavedAd();
      setSlotCap(result.slotCap ?? null);
      setError(result.error ?? "Failed to create listing");
      return;
    }
    setSlotCap(null);
    setCreatedListing(result.listing);
    // The listing exists now (even if payment is still pending), so a retry must not recreate it.
    draftSavingRef.current = false;
    void clearPostAdDraft();

    if (photosLater) {
      leftViaPreviewRef.current = true;
      reportPostFieldEvent("saved_without_photos", { field: "photos", category });
      // Left "pending", so the button can't be tapped again while the page changes.
      router.push(`/my-listings/${result.listing.id}/photos?saved=1`);
      return;
    }

    // Not a conversion, and nothing to pay: the seller publishes it when they claim it.
    if (assistedMode) {
      setPending(false);
      setStep("success");
      return;
    }

    if (result.listing.publishState === "pending_checkout") {
      const published = await finishPublishCheckout(result.listing);
      setPending(false);
      if (!published) return;
    } else {
      setPending(false);
    }

    const contact = await getUserContactAction();
    const phoneE164 = toE164(market.id, contact.phone) ?? undefined;
    pushDataLayerEvent("post_ad_success", {
      listingId: result.listing.id,
      user_data: {
        ...(contact.email ? { email: contact.email } : {}),
        ...(phoneE164 ? { phone_number: phoneE164 } : {}),
      },
    });
    setStep("success");
  }

  function saveAtPreview() {
    previewSaveRef.current = previewSaveRef.current.then(() => publish("preview")).catch(() => undefined);
  }

  // Reaching Preview stores the ad, so it is kept (hidden, for an admin to see) even if the seller leaves there.
  useEffect(() => {
    if (step !== "review" || !market.paymentsEnabled || assistedMode || !token || scenarioFilledRef.current) return;
    saveAtPreview();
    // Once per arrival on Preview, with that render's values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, token]);

  /** "Use details from your last ad?", and what it filled in. */
  function renderLastAdBlock() {
    return (
      <>
        {lastAdPreview && lastAdPreview.copiedKeys.length > 0 && (
          <div className="max-w-[720px] rounded-xl border border-border bg-surface-alt/60 px-4 py-3 flex flex-wrap items-center gap-3">
            <p className="m-0 text-[13px] text-text flex-1 min-w-[220px]">
              <span className="font-bold">Use details from your last ad?</span> We can fill in{" "}
              {lastAdPreview.copiedKeys.length} {lastAdPreview.copiedKeys.length === 1 ? "answer" : "answers"} (furnishing,
              amenities, preferences and how you let or sell). Size, price and photos stay yours to enter.
            </p>
            <button type="button" onClick={useLastAd} className={secondaryButtonClass}>
              Fill them in
            </button>
          </div>
        )}
        {lastAdCopied && lastAdCopied.length > 0 && (
          <p className="m-0 text-xs text-green max-w-[720px]" role="status">
            Filled in from your last ad: {lastAdCopied.slice(0, 5).join(", ")}
            {lastAdCopied.length > 5 ? ` and ${lastAdCopied.length - 5} more` : ""}. Check them and change anything that differs.
          </p>
        )}
      </>
    );
  }

  /** The map, and the city and area it resolved to. `bare` leaves out the heading: the guided flow asks in its own words. */
  function renderLocationBlock(bare = false) {
    return (
      <>
        <div id="post-field-location" className={`max-w-[720px] ${ringFor("location")}`}>
          {!bare && (
            <>
              <RequiredLabel text={newLook ? "Where is the property?" : market.id === "us" ? "Pin your exact location" : "Pin the location"} />
              <p className="text-xs text-muted mt-0 mb-2">
                {newLook
                  ? "Search for its address, or use your current location if you are there now. City and area are set from the pin, and buyers see the map on your ad."
                  : "Search an address or drag the pin to the property. City and area are set from the pin, and buyers see the map on your ad."}
              </p>
            </>
          )}
          {newLook && locationMap === "move" ? (
            <LocationSpotPicker
              requiredState={stateOf("location")}
              chosenCity={cities.find((c) => c.id === defaultCityId)}
              defaultCenter={market.id === "us" ? { lat: 39.8, lng: -98.6 } : { lat: 22.5, lng: 79 }}
              initialPin={pin}
              lookupPending={pinLookingUp || pinLookupFailed || !areaQuery.trim()}
              closeIsEnough={market.id !== "us"}
              onPinChange={onPinChange}
              onPinMethod={onPinMethod}
              onLookupFailed={onPinLookupFailed}
            />
          ) : (
          <LocationMapPicker
            variant={newLook ? "v2" : "v1"}
            requiredState={stateOf("location")}
            defaultCenter={
              cities.find((c) => c.id === cityId) ??
              cities[0] ?? { lat: 20.5937, lng: 78.9629 }
            }
            initialPin={pin}
            onPinChange={onPinChange}
            onPinMethod={onPinMethod}
            onLookupFailed={onPinLookupFailed}
            lookupPending={pinLookingUp || pinLookupFailed || !areaQuery.trim()}
            searchNear={pin ?? cities.find((c) => c.id === defaultCityId)}
            closeIsEnough={market.id !== "us"}
          />
          )}
          {pinLookupNote && (
            <p className="text-xs text-muted mt-1.5">{pinLookupNote}</p>
          )}
          {fieldMessage("location")}
        </div>

        {pin && (
          <div className="max-w-[720px]">
            <div className="flex gap-3">
              <div className="flex-1">
                <div className="text-xs text-muted mb-1">City</div>
                <div className="text-sm text-text font-bold">
                  {pinLookingUp ? "Looking up…" : pinLookupFailed ? "Not found yet" : pinNoCity ? "Choose the nearest city below" : cities.find((c) => c.id === cityId)?.name ?? "…"}
                </div>
              </div>
              <div className="flex-1">
                <div className="text-xs text-muted mb-1">Area / locality</div>
                <div className="text-sm text-text font-bold">
                  {pinLookingUp ? "Looking up…" : pinLookupFailed ? "Not found yet" : areaQuery.trim() || "Move the pin a little"}
                </div>
              </div>
            </div>
            {areaAlternatives.length > 0 && (
              <p className="text-xs text-muted mt-1.5 mb-0">
                Not right? Use:{" "}
                {areaAlternatives.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setAreaQuery(name);
                      setAreaId(null);
                    }}
                    className="mr-2 underline bg-transparent border-0 p-0 cursor-pointer text-xs text-muted"
                  >
                    {name}
                  </button>
                ))}
              </p>
            )}
            {pinNoCity && (
              <div className="mt-3 max-w-[320px]">
                <SelectField required value={cityId} onChange={(e) => setCityId(e.target.value)}>
                  <option value="">Select a city</option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </SelectField>
              </div>
            )}
          </div>
        )}
      </>
    );
  }

  function renderPriceBlock() {
    if (!category || !transactionType) return null;
    return (
      <div id="post-field-price" className={`flex flex-col gap-3 ${ringFor("price")}`} onBlur={() => markTouched("price")}>
        {priceUnitAreaField && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPriceMode("total")}
              className={`text-[12.5px] font-bold px-3 py-1.5 rounded-md border ${priceMode === "total" ? "border-green bg-green/10 text-text" : "border-border text-muted"}`}
            >
              Total price
            </button>
            <button
              type="button"
              onClick={() => setPriceMode("perUnit")}
              className={`text-[12.5px] font-bold px-3 py-1.5 rounded-md border ${priceMode === "perUnit" ? "border-green bg-green/10 text-text" : "border-border text-muted"}`}
            >
              Price per {areaUnitShortLabel(currentAreaUnit, 1)}
            </button>
          </div>
        )}
        <div className="flex gap-3">
          <div className="flex-1" data-req={stateOf("price")}>
            <RequiredLabel text={priceMode === "perUnit" ? `Price per ${areaUnitShortLabel(currentAreaUnit, 1)} (${market.currencySymbol})` : `Price (${market.currencySymbol})`} />
            <input
              type="number"
              // Native constraints have to agree with `priceValid` above, or a browser
              // that enforces them (native form submission) blocks a legitimate
              // "Contact for price" pg/coworking post that the JS state already allows.
              required={!priceOnRequestAllowed}
              min={priceOnRequestAllowed ? 0 : 1}
              max={priceMode === "perUnit" ? undefined : maxPriceFor(transactionType)}
              inputMode="numeric"
              value={price}
              // clampPrice's own max (maxPriceFor(transactionType), a whole-price
              // bound) is generous enough to never actually trigger for a realistic
              // per-unit figure — safe to reuse as-is for both modes.
              onChange={(e) => setPrice(clampPrice(e.target.value, transactionType))}
              className={fieldClass}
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
            {priceIssue && <p className="text-xs text-danger mt-1.5 m-0">{priceIssue}</p>}
            {!priceIssue && fieldMessage("price")}
          </div>
          <div className="flex-1">
            <RequiredLabel text="Price qualifier" />
            <SelectField value={priceQualifier} onChange={(e) => setPriceQualifier(e.target.value)}>
              {getPriceQualifierOptions(category, transactionType, market.id).map(
                (opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ),
              )}
            </SelectField>
          </div>
        </div>
      </div>
    );
  }

  /* Was a small gold pill above the fields it fills, easy to scan straight past (users
            * kept missing it and writing the title/description by hand). Promoted to the same
            * loud gold-callout treatment the "restored draft" banner above uses, with its own
            * headline, so it reads as a real option instead of a stray button. Still one button
            * for both fields (handleGenerateCopy always requests both for this no-listingId
            * call) — "generate title, then separately remember to also generate description"
            * is exactly the friction this whole control exists to remove. */
  function renderAiWriterBlock() {
    if (!aiWriterAvailable) return null;
    return (
      <div className="max-w-[720px] rounded-xl border-2 border-[color:var(--gold)] bg-[color:var(--gold)]/10 p-3.5 flex flex-col gap-2.5">
        <div>
          <div className="font-lora font-bold text-[15px] text-text">✨ Let AI write your title and description</div>
          <p className="m-0 mt-0.5 text-[13px] text-text-soft">
            {guidedActive ? "Generate" : "Fill in the details above, then generate"} a polished title and description from{" "}
            {guidedActive ? "your answers and your own words" : "them"}
            {market.indiaContent ? " — in English or your own language." : "."}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {market.indiaContent && (
            <>
              <label className="text-[13px] font-bold text-text-soft shrink-0">Language:</label>
              <SelectField
                narrow
                value={generationLanguage}
                onChange={(e) => setGenerationLanguage(e.target.value as IndianLanguage | "")}
              >
                <option value="">English</option>
                {INDIAN_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {INDIAN_LANGUAGE_LABELS[lang]}
                  </option>
                ))}
              </SelectField>
            </>
          )}
          <button
            type="button"
            onClick={() => void handleGenerateCopy("title")}
            disabled={!canGenerateCopy || generatingTitle || generatingDescription}
            title={canGenerateCopy ? undefined : "Fill in the required details above first"}
            className="inline-flex items-center gap-1.5 text-[14px] font-bold text-on-green bg-green border-0 rounded-lg px-4 py-2 cursor-pointer disabled:opacity-50 shrink-0"
          >
            {generatingTitle || generatingDescription ? "Generating…" : "✨ AI Generate Title + Description"}
          </button>
        </div>
        {aiUsage && (
          <p
            className={`text-xs m-0 ${
              aiUsage.remaining <= 0 ? "text-danger font-bold" : aiUsage.remaining <= 2 ? "text-gold-ink" : "text-muted"
            }`}
          >
            {aiUsage.remaining <= 0
              ? "You've used today's AI-generate limit — try again tomorrow, or write it yourself."
              : `${aiUsage.remaining} of ${aiUsage.limit} AI generations left today.`}
          </p>
        )}
      </div>
    );
  }

  function renderTitleBlock() {
    return (
      <div id="post-field-title" data-req={stateOf("title")} className={ringFor("title")} onBlur={() => markTouched("title")}>
        <label className={labelClass}>
          Title <RequiredPill done={!issues.some((i) => i.target === "title")} text={`Required: at least ${TITLE_MIN_LENGTH} characters`} />
        </label>
        {/* Counter sits beside the input — reads as attached to the text box it's counting.
          * Counts up rather than down, so it reads as progress rather than a warning, and
          * turns amber near the cap instead of only at it — a poster who has run out of room
          * mid-sentence wants to know a few characters earlier. */}
        <div className="flex items-center gap-2 max-w-[720px]">
          <input
            required
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            onChange={(e) => {
              // Typed, even when emptied: clearing the box to write a new title must not bring the suggestion back.
              setOwnTitle(e.target.value.slice(0, TITLE_MAX_LENGTH));
              setTitleIsOwn(true);
            }}
            className={`${fieldClass} flex-1`}
          />
          <span
            className={`text-xs tabular-nums shrink-0 ${title.length >= TITLE_MAX_LENGTH ? "text-danger" : title.length > TITLE_MAX_LENGTH - 20 ? "text-gold" : "text-muted"}`}
          >
            {title.length}/{TITLE_MAX_LENGTH}
          </span>
        </div>
        {!titleIsOwn && suggestedTitle && (
          <p className="text-xs text-muted mt-1 mb-0">Written from your answers. Change it if you like.</p>
        )}
        {fieldMessage("title")}
      </div>
    );
  }

  function renderDescriptionBlock() {
    return (
      <div id="post-field-description" data-req={stateOf("description")} className={ringFor("description")} onBlur={() => markTouched("description")}>
        <label className={labelClass}>
          Description <RequiredPill done={!issues.some((i) => i.target === "description")} text={`Required: at least ${DESCRIPTION_MIN_LENGTH} characters`} />
        </label>
        <textarea
          required
          value={description}
          onChange={(e) => typeDescription(e.target.value)}
          maxLength={DESCRIPTION_MAX_LENGTH}
          rows={5}
          placeholder="Describe the place in your own words — the layout, what the neighbourhood is like, what's nearby, why someone would want to live here."
          className={`${fieldClass} resize-y min-h-[120px] max-w-[720px]`}
        />
        <p className="text-xs text-muted mt-1">
          At least {DESCRIPTION_MIN_LENGTH} characters — ads with a real description get more responses.
        </p>
        {aiGenerateError && <p className="text-xs text-danger mt-1">{aiGenerateError}</p>}
        {fieldMessage("description")}
      </div>
    );
  }

  /** The ad as it will look, from what is filled in so far. */
  function renderLiveCard() {
    if (!category || !transactionType) return null;
    return (
      <ListingPreviewCard
        photoUrls={photos.map((p) => p.previewUrl)}
        category={category}
        transactionType={transactionType}
        title={title.trim() || "Your title appears here"}
        building={guidedActive}
        price={guidedActive && price === "" && guided.answered.includes("price") ? "0" : price}
        priceUnit={priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : undefined}
        priceArea={priceArea}
        priceQualifier={priceQualifier}
        areaName={areaQuery}
        cityName={cities.find((c) => c.id === cityId)?.name ?? ""}
        attributes={attributes}
      />
    );
  }

  /** The answers to "Are you the owner or an agent?", for categories with no "Posted by" field, while the profile has no answer. */
  function renderOwnerTypeButtons() {
    return (
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["owner", "Owner"],
            ["agent", "Agent / broker"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setPostedAs(value);
              setSellerTypeMissing(false);
              setError(null);
            }}
            className={transactionButtonClass(postedAs === value)}
          >
            {label}
          </button>
        ))}
      </div>
    );
  }

  /** The hand-off for someone who gives up on the form: the Contact form, which takes photos, and staff post it with
   * admin-assisted posting (docs/plans/recover-sellers-who-leave-without-posting.md, 2b). Not for staff posting on
   * someone's behalf already. */
  function renderPostForMe() {
    if (isAdmin) return null;
    return (
      <p className="m-0 max-w-[720px] text-right text-[12.5px] text-muted">
        Stuck?{" "}
        <Link
          href={POST_FOR_ME_PATH}
          target="_blank"
          onClick={() => pushDataLayerEvent("post_for_me_clicked", { placement: "details" })}
          className="text-green font-bold"
        >
          Let us post it for you
        </Link>
      </p>
    );
  }

  /** The wizard's own answers in a few words, for the guided flow's lists. Category fields are worded by `questionAnswerText`. */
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
      location: confirmPlace,
      photos: videos.length > 0 ? `${count(photos.length, "photo")}, ${count(videos.length, "video")}` : count(photos.length, "photo"),
      copy: title,
      ...(askSellerType ? { poster: postedAs === "agent" ? "Agent" : "Owner" } : {}),
    };
  }

  const categoryLabel = marketPostCategories(market.id).find((c) => c.value === category)?.label ?? "";

  const currentStepIndex = STEP_TRACKER_ORDER.indexOf(step);

  return (
    <div>
      <StepTracker step={step} entry={entry} loggedIn={loggedIn} form={postFormTrackLabel(formVariant, isAdmin)} map={newLook && !isAdmin ? locationMap : null} />
      {draftRestored && step !== "success" && step !== "offer" && (
        // Deliberately loud: someone who tapped "Post ad" and landed mid-form, possibly in a
        // category they did not choose today, has to understand why before they publish into it.
        <div
          role="status"
          className="mb-5 rounded-xl border-2 border-[color:var(--gold)] bg-[color:var(--gold)]/10 px-4 py-3.5 text-text"
        >
          <div className="font-lora font-bold text-[15px] mb-1">
            We restored the ad you were writing on this device
          </div>
          <p className="m-0 text-[13px] text-text-soft">
            {(() => {
              const label = marketPostCategories(market.id).find((c) => c.value === category)?.label;
              return label ? `You are continuing your ${label} ad from where you left off. ` : "";
            })()}
            Check the category and details before you post, or start a new ad.
          </p>
          <button
            type="button"
            onClick={startOver}
            className="mt-2.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] font-bold text-text cursor-pointer"
          >
            Start a new ad instead
          </button>
        </div>
      )}
      {step !== "success" && step !== "offer" && (
        // Each step is `whitespace-nowrap`, so "4. Preview Ad" can never break after its number on a narrow phone;
        // when the row is too wide the whole steps wrap onto a second line instead. The arrow trails the step it
        // follows, so a wrapped line never starts with a stray arrow.
        <div className="flex flex-wrap gap-x-1.5 gap-y-1 mb-6 text-xs font-bold text-muted">
          {STEP_TRACKER_ORDER.map((s, i) => {
            const label =
              s === "category"
                ? "What you're posting"
                : s === "details"
                  ? "Details"
                  : "Preview Ad";
            const isPast = i < currentStepIndex;
            return (
              <span key={s} className={`whitespace-nowrap ${step === s ? "text-green" : "text-muted"}`}>
                {i + 1}.{" "}
                {isPast ? (
                  // Only a step strictly before the current one is ever a link — there's nothing
                  // to validate against to allow skipping ahead to a later one. Underlined so it
                  // reads as clickable at this font size, where the green/muted color contrast
                  // alone (the only other signal this tracker gives) isn't enough on its own.
                  <button
                    type="button"
                    onClick={() => jumpToStep(s)}
                    className="font-bold underline bg-transparent border-0 p-0 cursor-pointer text-muted hover:text-green"
                  >
                    {label}
                  </button>
                ) : (
                  label
                )}
                {i < STEP_TRACKER_ORDER.length - 1 && " →"}
              </span>
            );
          })}
        </div>
      )}

      {isAdmin && (step === "category" || step === "details") && <AdminFormVersionSwitch current={formVariant} />}

      {isAdmin && step === "details" && (
        <AssistedSellerPanel value={assistedSeller} onChange={setAssistedSeller} />
      )}

      {isAdmin && (step === "category" || step === "details") && (
        <AdminTestScenarios onApply={(id) => void applyTestScenario(id)} busy={scenarioBusy} error={scenarioError} />
      )}

      {step === "category" && (
        <div className="flex flex-col gap-6">
          {slotNotice && <ListingSlotCapPrompt slotCap={slotNotice} where="category" />}
          {offeredDraft && (
            <div
              role="region"
              aria-label="Unfinished ad"
              className="rounded-xl border-2 border-[color:var(--gold)] bg-[color:var(--gold)]/10 px-4 py-3.5 text-text"
            >
              <div className="font-lora font-bold text-[15px] mb-1">You have an unfinished ad on this device</div>
              <p className="m-0 text-[13px] text-text-soft">
                {[
                  marketPostCategories(market.id).find((c) => c.value === offeredDraft.draft.category)?.label,
                  offeredDraft.draft.transactionType ? TRANSACTION_TYPE_LABELS[offeredDraft.draft.transactionType] : null,
                  offeredDraft.draft.title.trim() ? `“${offeredDraft.draft.title.trim()}”` : null,
                  offeredDraft.photos.length > 0
                    ? `${offeredDraft.photos.length} photo${offeredDraft.photos.length === 1 ? "" : "s"}`
                    : null,
                  draftAgeLabel(offeredDraft.savedAt),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => {
                  reportStartTap("draft:continue");
                  continueOfferedDraft();
                }} className={primaryButtonClass}>
                  Continue this ad
                </button>
                <button type="button" onClick={() => {
                  reportStartTap("draft:new");
                  startNewInsteadOfDraft();
                }} className={outlineButtonClass}>
                  Start a new ad
                </button>
              </div>
              <p className="m-0 mt-2 text-[12px] text-muted">
                Picking a category below also starts a new ad and discards this one.
              </p>
            </div>
          )}
          {/* US ad visitors mostly left this screen without choosing (2026-12-22): say what it costs and what happens
              next. The price is Admin's fee, shown once it is known, so it is never a surprise at Preview
              (docs/plans/us-listing-fee-5-dollars.md). The min height keeps the choices below from jumping. */}
          {market.id === "us" && (
            <div className="min-h-[68px]">
              {startFeeLabel && (
                <>
                  <p data-posting-fee className="m-0 font-lora font-bold text-[17px] text-text">{startFeeLabel}. No commission.</p>
                  <p className="m-0 mt-1 text-sm text-text-soft">
                    Add your property details and photos, and see how your ad looks. You sign in{" "}
                    {startFeeRange && startFeeRange.max > 0 ? "and pay " : ""}only when you publish.
                  </p>
                </>
              )}
            </div>
          )}
          <div>
            <h2 className="font-lora text-xl font-semibold text-text m-0 mb-2.5">What would you like to do?</h2>
            <div className="flex flex-wrap gap-2.5">
              {INTENT_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={transactionType === t}
                  onClick={() => {
                    reportStartTap(`intent:${t}`);
                    selectTransactionType(t);
                  }}
                  className={transactionButtonClass(transactionType === t)}
                >
                  {market.id === "us" && t === "lease" ? "Lease out (commercial)" : TRANSACTION_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
            {category && !transactionType && (
              <p className="m-0 mt-2 text-[13px] text-muted">
                Now choose what you want to do with your {marketPostCategories(market.id).find((c) => c.value === category)?.label.toLowerCase()}.
              </p>
            )}
          </div>
          <h2 className="font-lora text-xl font-semibold text-text m-0 -mb-2">What are you listing?</h2>
          {marketPostCategoryGroups(market.id).map((group) => (
            <div key={group.title}>
              <h3 className="text-[13px] font-bold text-text-soft uppercase tracking-wide m-0 mb-2.5">{group.title}</h3>
              {/* Two columns on a phone, three from sm up. Three fixed columns left roughly 100px
                * per tile at 360px, which "Commercial space" and "Storage space" cannot fit. */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {group.options.map((c) => {
                  // With an intent chosen, only the categories that can be posted that way stay available.
                  const available = !transactionType || postableTransactionTypes(c.value, market.id).includes(transactionType);
                  return (
                  <button
                    key={c.value}
                    type="button"
                    disabled={!available}
                    title={available ? undefined : `Not available to ${TRANSACTION_TYPE_LABELS[transactionType!].toLowerCase()}`}
                    onClick={() => {
                      reportStartTap(`category:${c.value}`);
                      selectCategory(c.value);
                    }}
                    className={`${optionButtonClass(category === c.value)} ${available ? "" : "opacity-40 cursor-not-allowed"}`}
                  >
                    {isIconName(c.iconName) && (
                      <span className="text-lg shrink-0 text-green">
                        <Icon name={c.iconName} />
                      </span>
                    )}
                    <span className="min-w-0">{c.label}</span>
                  </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {step === "details" && category && transactionType && guidedActive && (
        <div
          className="flex flex-col gap-4"
          onFocusCapture={onDetailsFocus}
          onBlurCapture={onDetailsBlur}
          onPointerDownCapture={onDetailsFocus}
        >
          <GuidedPostFlow
            category={category}
            transactionType={transactionType}
            subject={`${categoryLabel}, ${transactionType === "sell" ? "for sale" : transactionType === "lease" ? "for lease" : "for rent"}`}
            attributes={attributes}
            onAttributesChange={setAttributes}
            issues={issues}
            errors={attributeErrors}
            otherMessages={shownMessages}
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
            preparingMedia={preparingMedia}
            blocks={{
              lastAd: renderLastAdBlock(),
              price: renderPriceBlock(),
              location: renderLocationBlock(true),
              photos: (
                <>
                  {renderPhotosBlock()}
                  {renderVideoBlock()}
                </>
              ),
              ownerType: <div id="post-field-owner_type">{renderOwnerTypeButtons()}</div>,
              title: renderTitleBlock(),
              description: renderDescriptionBlock(),
              // It needs every other answer first, so it is offered once it can work.
              aiWriter: canGenerateCopy ? renderAiWriterBlock() : null,
              card: renderLiveCard(),
            }}
            savedLabel={
              draftSavedAt === null
                ? null
                : `Saved on this device at ${new Date(draftSavedAt).toLocaleTimeString(market.locale, { hour: "numeric", minute: "2-digit" })}`
            }
            onTouched={(targets) => targets.forEach(markTouched)}
            onQuestion={(id) => {
              lastTouchedRef.current = id;
            }}
            onEvent={(event, detail) => {
              if (event === "question_done" && detail?.field === "location") reportPinSettled();
              reportPostFieldEvent(event, { ...detail, category });
            }}
            onChangeSubject={() => setStep("category")}
            onUseFullForm={() => {
              reportPostFieldEvent("switched_to_form", { field: guided.current, category, left: issues.length });
              setGuided((prev) => ({ ...prev, fullForm: true }));
              window.scrollTo(0, 0);
            }}
            onPreview={onPreviewTap}
            onSaveForPhotosLater={canSaveForPhotosLater ? () => void onSaveForPhotosLater() : undefined}
            savingForPhotosLater={pending}
          />
          {renderPostForMe()}
          <PostExitPrompt enabled={!isAdmin && issues.length > 0} minPhotos={MIN_PHOTOS} guided />
        </div>
      )}

      {step === "details" && category && transactionType && !guidedActive && (
        // Two columns from 1024px (most laptops), not only from 1280px: the live preview and checklist beside the form
        // (docs/plans/post-preview-confirmation-ux-plan.md, F).
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8 lg:items-start xl:grid-cols-[minmax(0,820px)_340px] xl:gap-10">
        <div
          className="flex flex-col gap-4 min-w-0"
          onFocusCapture={onDetailsFocus}
          onBlurCapture={onDetailsBlur}
          onPointerDownCapture={onDetailsFocus}
          onKeyDown={onDetailsKeyDown}
        >
          {issues.length > 0 && (
            <div className="sticky top-[68px] z-30 max-w-[720px]">
              <button
                type="button"
                onClick={onChipTap}
                className="max-w-full min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-[13px] text-text shadow-sm cursor-pointer"
              >
                <span className="font-bold text-danger shrink-0">{issues.length} left</span>
                <span className="truncate text-muted">Next: {issues[0].text}</span>
              </button>
              {/* Below lg there is no side checklist, so the list opens here: every missing item, each one jumps to its field. */}
              <button
                type="button"
                onClick={() => setChecklistOpen((open) => !open)}
                aria-expanded={checklistOpen}
                className="lg:hidden ml-2 min-h-[44px] sm:min-h-0 rounded-full border border-border bg-surface px-3 py-1.5 text-[13px] font-bold text-green shadow-sm cursor-pointer"
              >
                {checklistOpen ? "Hide list" : "See all"}
              </button>
              {checklistOpen && (
                <ul className="lg:hidden m-0 mt-2 p-3 list-none flex flex-col gap-2 rounded-xl border border-border bg-surface shadow-md max-h-[50vh] overflow-y-auto">
                  {issues.map((issue) => (
                    <li key={issue.target + issue.text}>
                      <button
                        type="button"
                        onClick={() => {
                          setChecklistOpen(false);
                          flashTarget(issue.target);
                          scrollToTarget(issue.target);
                        }}
                        className="w-full text-left bg-transparent border-0 p-0 text-[14px] text-text cursor-pointer"
                      >
                        <span className="text-danger" aria-hidden="true">&bull; </span>
                        {issue.text}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <h2 className="font-lora text-xl font-semibold text-text m-0 max-w-[720px]">
            Tell us about the {marketPostCategories(market.id).find((c) => c.value === category)?.label.toLowerCase()} you&apos;re{" "}
            {transactionType === "sell" ? "selling" : transactionType === "rent" ? "renting out" : "leasing out"}
          </h2>
          {draftSavedAt !== null && (
            <p className="m-0 -mt-2 text-xs text-muted max-w-[720px]" aria-live="polite">
              Draft saved on this device at{" "}
              {new Date(draftSavedAt).toLocaleTimeString(market.locale, { hour: "numeric", minute: "2-digit" })}
            </p>
          )}
          {formVariant === "guided" && !assistedMode && (
            <button
              type="button"
              onClick={() => {
                setGuided((prev) => ({ ...prev, fullForm: false, current: null }));
                window.scrollTo(0, 0);
              }}
              className="self-start min-h-[44px] sm:min-h-0 bg-transparent border-0 p-0 text-[13px] text-green font-bold underline cursor-pointer"
            >
              Answer one question at a time instead
            </button>
          )}
          {renderLastAdBlock()}
          {renderLocationBlock()}

          {newLook ? (
            <div className="max-w-[720px] rounded-xl border border-border bg-surface-alt/40 p-4 flex flex-col gap-4">
              <div>
                <div className="font-lora font-bold text-[16px] text-text">Show your property</div>
                <p className="m-0 mt-0.5 text-xs text-muted">Clear photos bring the most enquiries. A short video is optional.</p>
              </div>
              {renderPhotosBlock()}
              {renderVideoBlock()}
            </div>
          ) : (
            renderPhotosBlock()
          )}

          {/* No "specs" box. The card's chips are derived from the category fields right below,
            * which the seller is about to fill in — asking again produced "3bhk", "3 BHK" and
            * "3 Beds" as three spellings of the same number. See deriveCardSpecs. */}

          <div className="border-t border-border pt-4">
            <div className="text-[13px] font-bold text-text mb-3">
              {marketPostCategories(market.id).find((c) => c.value === category)?.label} details
            </div>
            <CategoryFieldsAccordion
              category={category}
              transactionType={transactionType}
              attributes={attributes}
              onAttributesChange={setAttributes}
              fieldNote={brokerageNote}
              feedback={fieldFeedback}
              schoolLocation={pin}
              sectionExtras={{
                pricing: (
                  renderPriceBlock()
                ),
              }}
            />
          </div>

          {formVariant === "v1" && renderVideoBlock()}

          {renderAiWriterBlock()}

          {renderTitleBlock()}

          {renderDescriptionBlock()}

          {/* Asked here, before Preview, not on the preview itself: there it sat under the ad card
            * and sellers kept tapping Post ad straight into "Tap Owner or Agent". */}
          {askSellerType && (
            <div
              id="post-field-owner_type"
              ref={sellerTypeRef}
              className={`flex flex-col gap-2 max-w-[720px] rounded-[12px] p-3 border-2 ${highlightTarget === "owner_type" ? "ring-2 ring-danger " : ""}${
                sellerTypeMissing ? "border-danger bg-danger-soft" : "border-border"
              }`}
            >
              <RequiredLabel text="Are you the owner or an agent?" />
              {renderOwnerTypeButtons()}
              <span className="text-[12px] text-muted">
                Shown on your ads so buyers know who they&rsquo;re talking to. You can change it in
                your profile.
              </span>
            </div>
          )}

          {/* On phones Back and Preview are fixed to the bottom of the screen, instead of at the end of a long form; hidden
            * while a text box has the keyboard open, where a bar would sit on top of the field being typed in. */}
          <div
            data-details-actions
            className={`flex gap-2.5 max-w-[720px] fixed inset-x-0 bottom-0 z-30 px-4 py-3 bg-surface border-t border-border shadow-[0_-4px_16px_rgba(0,0,0,0.08)] sm:static sm:px-0 sm:py-0 sm:border-0 sm:bg-transparent sm:shadow-none ${
              typingInDetails ? "hidden sm:flex" : ""
            }`}
          >
            <button
              onClick={() => setStep("category")}
              className={secondaryButtonClass}
            >
              ← Back
            </button>
            <button
              onClick={onPreviewTap}
              disabled={preparingMedia}
              // While things are left the button names the first one and is outlined, so it reads as "not yet" and
              // not as a button that fails; it stays tappable (the tap scrolls to the problem).
              className={`ml-auto ${issues.length > 0 && !preparingMedia ? outlineButtonClass : primaryButtonClass}`}
            >
              {preparingMedia ? "Preparing media…" : previewButtonLabel(issues)}
            </button>
          </div>
          {detailsIssue && !preparingMedia && (
            <p
              className={`m-0 -mt-2 max-w-[720px] text-right text-[13px] ${detailsIssue.missing ? "text-muted" : "text-danger font-bold"}`}
            >
              To preview: {detailsIssue.text}
              {issues.length > 1 ? ` (and ${issues.length - 1} more)` : ""}
            </p>
          )}
          {canSaveForPhotosLater && (
            <button
              type="button"
              onClick={() => void onSaveForPhotosLater()}
              disabled={pending || preparingMedia}
              className={`${outlineButtonClass} max-w-[720px] self-start min-h-[48px]`}
            >
              {pending ? "Saving your ad…" : "Save my ad, add photos later"}
            </button>
          )}
          {renderPostForMe()}
          <PostExitPrompt enabled={!isAdmin && issues.length > 0} minPhotos={MIN_PHOTOS} />
        </div>
        <aside
          aria-label="Live preview and checklist"
          className="hidden lg:flex flex-col gap-4 sticky top-[88px] self-start"
        >
          <div>
            <p className="m-0 mb-2 text-[13px] font-bold text-muted">How your ad will look</p>
            {renderLiveCard()}
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="m-0 mb-2 text-[13px] font-bold text-text">
              {issues.length === 0 ? "Everything needed is filled in" : `${issues.length} left before you can preview`}
            </p>
            {issues.length > 0 && (
              <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
                {issues.slice(0, 8).map((issue) => (
                  <li key={issue.target + issue.text}>
                    <button
                      type="button"
                      onClick={() => {
                        flashTarget(issue.target);
                        scrollToTarget(issue.target);
                      }}
                      className="w-full text-left bg-transparent border-0 p-0 text-[13px] text-text-soft hover:text-green cursor-pointer"
                    >
                      <span className="text-danger" aria-hidden="true">&bull; </span>
                      {issue.text}
                    </button>
                  </li>
                ))}
                {issues.length > 8 && <li className="text-xs text-muted">and {issues.length - 8} more</li>}
              </ul>
            )}
            {(() => {
              const completeness = listingCompleteness(category, transactionType, attributes, market.id);
              return completeness.total > 0 ? (
                <p className="m-0 mt-3 text-xs text-muted">
                  {completeness.missing.length === 0
                    ? "Optional details: all added."
                    : `Optional details: ${completeness.percent}% added. Each one helps buyers find your ad.`}
                </p>
              ) : null;
            })()}
          </div>
        </aside>
        </div>
      )}

      {step === "review" && category && transactionType && (
        <div className={`w-full mx-auto ${showFeeOnlyButton ? "pb-36" : "pb-24"} sm:pb-0 ${showPublishPanelOnReview ? "max-w-6xl" : "max-w-[340px]"}`}>
          <h2 className="font-lora text-xl font-semibold text-text m-0 mb-2 text-center">Does your ad look right?</h2>
          <PreviewEditLinks onEdit={editFromPreview} />
          <div
            className={showPublishPanelOnReview ? "flex flex-col xl:flex-row gap-6 xl:items-start" : "flex flex-col gap-3"}
          >
            <div className={`w-full min-w-0 ${showPublishPanelOnReview ? "xl:flex-1" : "xl:max-w-[340px] xl:shrink-0"}`}>
              {showPublishPanelOnReview ? (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                  <div className="min-w-0">
                    <ListingPreviewCard
                      photoUrls={photos.map((p) => p.previewUrl)}
                      category={category}
                      transactionType={transactionType}
                      title={title}
                      price={price}
                      priceUnit={priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : undefined}
                      priceArea={priceArea}
                      priceQualifier={priceQualifier}
                      areaName={areaQuery}
                      cityName={cities.find((c) => c.id === cityId)?.name ?? ""}
                      attributes={attributes}
                      selectedForPublish={!boostIntent}
                    />
                    <p className="max-w-[340px] mx-auto mt-2 mb-0 text-center text-[12px] text-muted">
                      Standard placement and styling, without the Featured badge or boost-only benefits.
                    </p>
                  </div>
                  <ListingPreviewCard
                    photoUrls={photos.map((p) => p.previewUrl)}
                    category={category}
                    transactionType={transactionType}
                    title={title}
                    price={price}
                    priceUnit={priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : undefined}
                    priceArea={priceArea}
                    priceQualifier={priceQualifier}
                    areaName={areaQuery}
                    cityName={cities.find((c) => c.id === cityId)?.name ?? ""}
                    attributes={attributes}
                    featured
                    selectedForPublish={!!boostIntent}
                  />
                </div>
              ) : (
                <ListingPreviewCard
                  photoUrls={photos.map((p) => p.previewUrl)}
                  category={category}
                  transactionType={transactionType}
                  title={title}
                  price={price}
                  priceUnit={priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : undefined}
                  priceArea={priceArea}
                  priceQualifier={priceQualifier}
                  areaName={areaQuery}
                  cityName={cities.find((c) => c.id === cityId)?.name ?? ""}
                  attributes={attributes}
                  featured={!!boostIntent}
                />
              )}
            </div>

            {showPublishPanelOnReview && previewBoostDisplay && category && planPricingSettings && (
              <div className="w-full xl:w-[380px] xl:shrink-0 xl:sticky xl:top-24">
                <BoostPlanSelector
                  pricing={previewBoostDisplay}
                  value={selectedBoostPlan}
                  onChange={chooseBoostPlan}
                  category={category}
                  platformFeeSettings={planPricingSettings.platformFee}
                  showPriceSummary={false}
                  effectiveness={planPricingSettings.boostEffectiveness}
                  onSkipAttempt={handleBoostSkipAttempt}
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 mt-3">
          {slotCap ? (
            <ListingSlotCapPrompt slotCap={slotCap} where="review" onCheckAgain={() => setSlotCap(null)} />
          ) : error ? (
            <p className="text-danger text-[13px]">{error}</p>
          ) : publishCheckoutError ? (
            <div className="flex flex-col gap-2">
              <p className="text-danger text-[13px] m-0">{publishCheckoutError}</p>
              {createdListing?.publishState === "pending_checkout" && (
                <>
                  <button
                    type="button"
                    className={primaryButtonClass}
                    onClick={() => void finishPublishCheckout(createdListing).then((ok) => ok && setStep("success"))}
                  >
                    Retry payment
                  </button>
                  {/* With a fee due and no Featured chosen, "Retry payment" is already the fee alone. */}
                  {(!owesFee(createdListing) || boostIntent) && (
                    <button
                      type="button"
                      className={secondaryButtonClass}
                      disabled={postWithoutFeaturedPending}
                      onClick={handlePostWithoutFeaturedAttempt}
                    >
                      {owesFee(createdListing)
                        ? "Pay the platform fee only"
                        : postWithoutFeaturedPending
                          ? "Posting…"
                          : "Post without Featured"}
                    </button>
                  )}
                </>
              )}
            </div>
          ) : null}

          {!assistedMode && <AlertChannelPicker featured={!!boostIntent} featuredSelectable={showPublishPanelOnReview} onChange={setAlertChoice} />}

          <p className="m-0 text-[12px] text-muted">
            {assistedMode
              ? "Saved hidden. It goes live when the seller signs in with their phone and presses Publish."
              : "Your phone/email may be shown to users who unlock this listing\u2019s contact details."}
          </p>

          {!token && !assistedMode && !market.postPreviewNeedsLogin && (
            <p className="m-0 text-[12px] text-muted">
              You sign in next, to publish it. Until then your ad is kept on this device only.
            </p>
          )}

          {savedAtPreview && !assistedMode && !publishCheckoutError && (
            <p className="m-0 text-[12px] text-muted">Your ad is saved. Nobody else can see it until you post it.</p>
          )}

          {!assistedMode && publishTotalRupees > 0 && (
            <PreviewPayBox
              currencySymbol={market.currencySymbol}
              marketId={market.id}
              feeRupees={publishFeeRupees}
              featuredRupees={publishFeaturedRupees}
              featuredDays={boostIntent?.duration ?? null}
              totalRupees={publishTotalRupees}
            />
          )}

          {/* Fixed to the bottom of the screen on phones, where the button otherwise sits below a long page of cards; the
            * padding under the review step keeps the last lines clear of it. */}
          <div
            data-preview-actions
            className="flex flex-wrap gap-2.5 fixed inset-x-0 bottom-0 z-30 px-4 py-3 bg-surface border-t border-border shadow-[0_-4px_16px_rgba(0,0,0,0.08)] sm:static sm:px-0 sm:py-0 sm:border-0 sm:bg-transparent sm:shadow-none"
          >
            <button
              onClick={backFromPreview}
              className={secondaryButtonClass}
            >
              ← Back
            </button>
            {showFeeOnlyButton && (
              <PreviewFeeOnlyButton
                currencySymbol={market.currencySymbol}
                marketId={market.id}
                feeRupees={publishFeeRupees}
                disabled={pending || !!slotCap || !alertChoice.ready}
                onClick={submitFeeOnly}
              />
            )}
            <button
              onClick={() => void onSubmit()}
              disabled={pending || !!slotCap || (!assistedMode && !alertChoice.ready)}
              className={`ml-auto ${showFeeOnlyButton ? "sm:ml-0" : ""} ${primaryButtonClass}`}
            >
              {(pending ? postAdButtonProgressText(uploadProgress) : null) ?? (assistedMode ? "Save for seller" : publishTotalRupees > 0 ? `Pay ${market.currencySymbol}${publishTotalRupees} and publish` : "Post ad")}
            </button>
          </div>
          {!assistedMode && publishTotalRupees > 0 && <PreviewPayTrust marketId={market.id} />}
          </div>
        </div>
      )}

      {feeOnlyNudge && step === "review" && (
        <PreviewFeeOnlyDialog
          currencySymbol={market.currencySymbol}
          marketId={market.id}
          feeRupees={publishFeeRupees}
          featuredRupees={feeOnlyNudge.featuredRupees}
          onPay={() => closeFeeOnlyNudge("paid")}
          onKeepFeatured={() => closeFeeOnlyNudge("kept_featured")}
          onClose={() => closeFeeOnlyNudge("closed")}
          onBackToEdit={feeOnlyNudge.trigger === "back" ? () => closeFeeOnlyNudge("back") : undefined}
        />
      )}

      {showBoostRecovery && previewBoostDisplay && (
        <BoostRecoveryDialog
          pricing={previewBoostDisplay}
          effectiveness={planPricingSettings?.boostEffectiveness ?? null}
          onAddBoost={handleBoostRecoveryAddBoost}
          onSkip={handleBoostRecoverySkip}
          addLabel={boostRecoveryTrigger === "skip" ? "Apply Feature" : undefined}
          cancelLabel={boostRecoveryTrigger === "skip" ? "Cancel" : undefined}
        />
      )}

      {step === "success" && createdListing && assistedMode && (
        <div className="w-full max-w-[440px] mx-auto flex flex-col items-center gap-5 py-4 px-1">
          <div className="text-center">
            <div className="font-lora text-xl sm:text-2xl font-bold text-text">Saved for {assistedSeller.name.trim()}</div>
            <p className="text-sm text-muted mt-1 mb-0">Hidden until they claim it.</p>
          </div>
          <AssistedClaimLinkPanel
            claimUrl={createdListing.assisted?.claimUrl ?? `${SITE_URL}/claim/${createdListing.id}?via=assisted`}
            sellerName={assistedSeller.name}
            sellerPhone={assistedSeller.phone}
            title={createdListing.title}
          />
          {/* A full load, so the next ad starts from an empty wizard rather than this one's state. */}
          <button
            type="button"
            onClick={() => window.location.assign(underBasePath("/post?from=post_another_ad"))}
            className="text-[13px] font-bold text-muted hover:text-text transition-colors bg-transparent border-0 cursor-pointer"
          >
            Post another ad &rarr;
          </button>
        </div>
      )}

      {step === "success" && createdListing && !assistedMode && (
        <div className="w-full max-w-[920px] mx-auto flex flex-col items-center gap-5 py-4 px-1">
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="w-14 h-14 rounded-full bg-green/10 text-green text-2xl flex items-center justify-center">
              <Icon name="celebrate" />
            </span>
            <div>
              {createdListing.publishState === "scheduled" && createdListing.publishAt && !createdListing.isBoosted ? (
                <>
                  <div className="font-lora text-xl sm:text-2xl font-bold text-text">Your ad is posted!</div>
                  <p className="text-sm text-muted mt-1 mb-0">
                    It goes live at {goLiveTimeText(createdListing.publishAt)}, when it becomes visible to{" "}
                    {audienceFor(createdListing.category, createdListing.transactionType)} searching your area. Make it
                    Featured to go live right now.
                  </p>
                </>
              ) : (
                <>
                  <div className="font-lora text-xl sm:text-2xl font-bold text-text">Your ad is live!</div>
                  <p className="text-sm text-muted mt-1 mb-0">
                    It&apos;s now visible to {audienceFor(createdListing.category, createdListing.transactionType)} searching your area.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* The ad itself first, with where it is and the two things a seller does next with it
            * (docs/plans/post-preview-confirmation-ux-plan.md, section 4). */}
          <div data-confirm-ad className="w-full max-w-[340px] flex flex-col items-center gap-2.5">
            <ListingPreviewCard
              photoUrls={photos.map((p) => p.previewUrl)}
              category={createdListing.category}
              transactionType={createdListing.transactionType}
              title={title}
              price={price}
              priceUnit={priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : undefined}
              priceArea={priceArea}
              priceQualifier={priceQualifier}
              areaName={areaQuery}
              cityName={cities.find((c) => c.id === cityId)?.name ?? ""}
              attributes={attributes}
              featured={createdListing.isBoosted}
            />
            {confirmPlace && <p className="m-0 text-[13px] text-muted text-center">&#128205; {confirmPlace}</p>}
            <div className="flex gap-2 justify-center">
              <Link
                href={buildListingPath(createdListing)}
                onClick={() => reportPostAction("live", "view_ad")}
                className="inline-flex items-center rounded-lg bg-green px-3.5 py-2 text-[13px] font-bold text-on-green no-underline"
              >
                View my ad
              </Link>
              <Link
                href={`/my-listings/${createdListing.id}/edit`}
                onClick={() => reportPostAction("live", "edit_ad")}
                className="inline-flex items-center rounded-lg border border-border px-3.5 py-2 text-[13px] font-bold text-text no-underline"
              >
                Edit
              </Link>
            </div>
          </div>

          {boostIntent && (boostCheckoutInFlight || boostCheckoutOutcome === "failed") ? (
            // Only where an ad may go live before payment: Featured chosen on Preview is paid afterwards.
            <div className="w-full max-w-[440px] rounded-2xl border border-[color:var(--gold)]/40 bg-surface-alt/60 p-4 sm:p-5">
              {boostCheckoutInFlight ? (
                <p className="text-sm font-bold text-green m-0">Finishing your Feature purchase…</p>
              ) : (
                <>
                  <p className="text-[13px] text-text-soft mt-0 mb-3">
                    {`Payment for your ${boostIntent.duration}-day Feature didn’t go through.`}
                  </p>
                  <button onClick={retryBoostCheckout} className={primaryButtonClass}>
                    Finish featuring this listing
                  </button>
                </>
              )}
            </div>
          ) : (
            market.paymentsEnabled && !showRegenerateBanner && !boostIntent && !createdListing.isBoosted && (
              // On this screen, not behind a "Make it Featured" link to a second one (which about 4% of posted ads
              // bought from). Above the share and app cards: this is where most Featured sales happen.
              <div
                data-confirm-featured
                className="w-full max-w-[440px] rounded-2xl border border-[color:var(--gold)]/40 bg-surface-alt/60 p-4 sm:p-5 flex flex-col gap-3"
              >
                <div>
                  <p className="text-[15px] font-bold text-text m-0">
                    Show your ad to more {audienceFor(createdListing.category, createdListing.transactionType)}?
                  </p>
                  <p className="text-[13px] text-muted mt-1 mb-0">Optional: your ad stays up either way.</p>
                </div>
                <ul className="flex flex-col gap-1.5 m-0 p-0 list-none">
                  {featuredBenefits(leadContactOn, market.id).map((text) => (
                    <li key={text} className="flex items-start gap-2 text-[13px] text-text-soft">
                      <Icon name="featured" className="text-green mt-[3px] shrink-0" />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
                <BoostBundlePicker
                  listingId={createdListing.id}
                  category={createdListing.category}
                  transactionType={createdListing.transactionType}
                  source="post_success"
                  hideBenefits
                  effectiveness={planPricingSettings?.boostEffectiveness ?? null}
                  onActivating={() => setShowRegenerateBanner(true)}
                  onEvent={(event, days) => reportPostAction("offer", event, days != null ? { days } : undefined)}
                  allowPromoCode={isAdmin}
                  onCancelled={() => {
                    // Stay here: the picker says the payment wasn't completed and lets them retry.
                    pushDataLayerEvent("post_offer_payment_cancelled", { listingId: createdListing.id });
                  }}
                />
              </div>
            )
          )}

          {showRegenerateBanner && (
            <div className="w-full max-w-[440px] rounded-2xl border border-[color:var(--gold)]/40 bg-surface-alt/60 p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-2">
                  {featuredPending ? (
                    <p className="text-sm font-bold text-text m-0">✨ Activating your Featured benefits…</p>
                  ) : (
                    <>
                      <p className="text-sm font-bold text-text m-0">
                        ✨ Your ad is now Featured — you can add up to {PHOTO_LIMITS.elevated.maxPhotos} photos and 5 videos (up to 3 minutes each).
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/my-listings/${createdListing.id}/edit#photos`}
                          className="inline-flex w-fit items-center rounded-lg bg-green px-3.5 py-2 text-[13px] font-bold text-on-green no-underline"
                        >
                          Add more photos
                        </Link>
                        <Link
                          href={`/my-listings/${createdListing.id}/edit#videos`}
                          className="inline-flex w-fit items-center rounded-lg bg-green px-3.5 py-2 text-[13px] font-bold text-on-green no-underline"
                        >
                          Add videos
                        </Link>
                      </div>
                    </>
                  )}
                  {aiWriterAvailable && (
                    <p className="text-sm font-bold text-text m-0 mt-1">
                      Want a richer AI description with nearby landmarks?
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowRegenerateBanner(false)}
                  className="text-xs font-bold text-muted hover:text-text transition-colors shrink-0"
                >
                  Dismiss
                </button>
              </div>

              {aiWriterAvailable && (
                <div className="flex items-center gap-2 flex-wrap">
                  {market.indiaContent && (
                    <SelectField
                      narrow
                      value={secondLanguageChoice}
                      onChange={(e) => setSecondLanguageChoice(e.target.value as IndianLanguage | "")}
                    >
                      <option value="">English only</option>
                      {INDIAN_LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          + {INDIAN_LANGUAGE_LABELS[lang]}
                        </option>
                      ))}
                    </SelectField>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void handleGenerateCopy("description", {
                        listingId: createdListing.id,
                        secondLanguage: secondLanguageChoice || undefined,
                      })
                    }
                    disabled={generatingDescription}
                    className={aiGenerateButtonClass}
                  >
                    {generatingDescription
                      ? "Generating…"
                      : regeneratedDescriptionReady
                        ? "✨ AI Regenerate"
                        : "✨ AI Generate"}
                  </button>
                </div>
              )}

              {aiGenerateError && <p className="text-xs text-danger m-0">{aiGenerateError}</p>}

              {regeneratedDescriptionReady && (
                <div className="flex flex-col gap-2">
                  {secondLanguageDescription !== null && secondLanguageChoice && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => switchDescriptionLang("en")}
                        className={`text-xs font-bold px-2.5 py-1 rounded-full ${activeDescriptionLang === "en" ? "bg-green text-on-green" : "bg-surface text-muted"}`}
                      >
                        English
                      </button>
                      <button
                        type="button"
                        onClick={() => switchDescriptionLang(secondLanguageChoice)}
                        className={`text-xs font-bold px-2.5 py-1 rounded-full ${activeDescriptionLang === secondLanguageChoice ? "bg-green text-on-green" : "bg-surface text-muted"}`}
                      >
                        {INDIAN_LANGUAGE_LABELS[secondLanguageChoice]}
                      </button>
                    </div>
                  )}
                  <textarea
                    value={description}
                    onChange={(e) => typeDescription(e.target.value)}
                    rows={5}
                    className={`${fieldClass} resize-y min-h-[100px]`}
                  />
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void applyRegeneratedDescription()}
                      disabled={regenerateApplying}
                      className={primaryButtonClass}
                    >
                      {regenerateApplying ? "Saving…" : "Apply to my ad"}
                    </button>
                    {regenerateApplied && <span className="text-xs font-bold text-green">Saved ✓</span>}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="w-full max-w-[440px] flex flex-col items-center gap-5">
            <OwnerWhatsAppShare
              listing={createdListing}
              placement="post_success"
              variant="prominent"
            />

            <GetAppCard
              placement="post_success"
              appPath="my-listings"
              heading="Never miss an enquiry"
              body="The Bhavano app notifies you the moment someone messages about your ad, so you can reply first."
            />

            {/* Below the Featured offer, the share card and the app card, never above them: this screen is where most Featured
              * sales happen (docs/plans/post-ad-experience-feedback.md). Only for a logged-in poster, the BFF needs the owner. */}
            {token && <PostFeedbackForm listingId={createdListing.id} source="success_screen" />}
          </div>

          {!showRegenerateBanner && (
            <div className="w-full flex flex-wrap justify-center gap-2">
              <Link
                href={`/my-listings/${createdListing.id}/edit#photos`}
                className="inline-flex items-center rounded-lg border border-border px-3.5 py-2 text-[13px] font-bold text-text no-underline"
              >
                Add more photos
              </Link>
              <Link
                href={`/my-listings/${createdListing.id}/edit#videos`}
                className="inline-flex items-center rounded-lg border border-border px-3.5 py-2 text-[13px] font-bold text-text no-underline"
              >
                Add a video
              </Link>
            </div>
          )}

          <div data-confirm-next className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {/* A full load, so the next ad starts from an empty form; the city comes along, and the seller is still signed
              * in, so their contact details do too. */}
            <button
              type="button"
              onClick={() => {
                reportPostAction("live", "post_another");
                const city = cities.find((c) => c.id === cityId);
                const query = `from=post_another_ad${city ? `&city=${toCitySlug(city.name, market.id)}` : ""}`;
                window.location.assign(underBasePath(`/post?${query}`));
              }}
              className="text-[13px] font-bold text-muted hover:text-text transition-colors bg-transparent border-0 cursor-pointer p-0"
            >
              Post another ad &rarr;
            </button>
            <Link
              href="/my-listings"
              onClick={() => reportPostAction("live", "my_listings")}
              className="text-[13px] font-bold text-muted hover:text-text transition-colors"
            >
              My listings &rarr;
            </Link>
            {/* Every category funnels here — not gated on `category`, since the whole point is
              * catching "this category is missing an attribute" feedback regardless of which
              * one was just posted. Pre-selects the posting_feedback topic and this listing's
              * link so a submission needs nothing more than the actual feedback text. */}
            <Link
              href={`/contact?topic=posting_feedback&listingUrl=${encodeURIComponent(`${SITE_URL}${buildListingPath(createdListing)}`)}`}
              onClick={() => reportPostAction("live", "feedback")}
              className="text-[13px] font-bold text-muted hover:text-text transition-colors"
            >
              Feedback on posting &rarr;
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
