"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { City, ListingDetailDto, ListingStatus, SellerType } from "@bhavano/types";
import {
  brokerageFeeIssue,
  brokerageFeeNote,
  categoryFieldsFor,
  listingAttributesIssue,
} from "@bhavano/types/categoryFields";
import { fromBrokerDefault } from "@bhavano/types/sellerType";
import { ownerStatusLabel } from "@bhavano/types/listingStatusInfo";
import { ListingStatusPicker } from "./ListingStatusPicker";
import { getPriceQualifierOptions, PRICE_ON_REQUEST_CATEGORIES, showsAnnualRate } from "@bhavano/types/priceQualifiers";
import { areaUnitShortLabel, formatArea, type AreaUnit } from "@bhavano/types/areaUnit";
import { updateListingAction } from "@/app/actions/listings";
import {
  clampPrice,
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  maxPriceFor,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
} from "@bhavano/types/listingLimits";
import { fieldClass, labelClass, primaryButtonClass } from "@/lib/formStyles";
import { SelectField } from "./SelectField";
import { PerUnitTotalHint, PriceWordsHint } from "./PriceWithWords";
import { CategoryFieldsAccordion } from "./CategoryFieldsAccordion";
import { EditListingPhotos } from "./EditListingPhotos";
import { VideoManager } from "./VideoManager";
import { FeaturedPerformanceCard } from "./FeaturedPerformanceCard";
import { ListingLocationEditor, type ListingLocationChange } from "./ListingLocationEditor";
import { useMarket } from "@/lib/useMarket";
import { allowsPerUnitPrice } from "@bhavano/types/postingRules";
import { AnnualRateInput } from "./AnnualRateInput";

function attributesToStrings(
  attributes: Record<string, unknown>,
): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(attributes)) {
    result[key] = Array.isArray(value)
      ? value.map(String)
      : value === null || value === undefined
        ? ""
        : String(value);
  }
  return result;
}

// Same small helper PostAdWizard.tsx keeps for itself — not shared/exported there, so this is
// its own copy rather than a cross-file import of a private component.
function RequiredLabel({ text }: { text: string }) {
  return (
    <label className={labelClass}>
      {text} <span className="text-danger">*</span>
    </label>
  );
}

export function EditListingForm({
  listing,
  accessToken,
  sellerType,
  cities,
}: {
  listing: ListingDetailDto;
  accessToken: string;
  /** The account's own Owner/Agent answer (profile.sellerType) — fills an unanswered "Posted by"
   * so the account's existing answer counts, same as PostAdWizard's identical default. Never used
   * to invent an answer neither the listing nor the profile actually has: `fromBrokerDefault`
   * returns `{}` when `sellerType` is null, leaving the field genuinely blank so PostedByButtons
   * shows neither option enabled until the seller (or their profile) actually says. */
  sellerType: SellerType | null;
  /** For the fallback city choice when a pin lands outside every city we list. */
  cities: City[];
}) {
  const market = useMarket();
  const router = useRouter();
  const isPendingPublish = listing.publishState === "pending_checkout";
  const [initialTitle] = useState(listing.title);
  const [title, setTitle] = useState(initialTitle);
  const [initialPrice] = useState(() => String(listing.price).replace(/[^0-9]/g, ""));
  const [price, setPrice] = useState(initialPrice);
  const [priceQualifier, setPriceQualifier] = useState(listing.priceQualifier);
  // "Whole price vs price per unit" — see PostAdWizard.tsx's identical toggle for the full
  // reasoning. Category/transactionType are fixed in this form (only admin editing can change
  // them), so unlike the wizard, no reset-on-change is needed here.
  const initialPriceMode = listing.priceUnit ? "perUnit" : "total";
  const [priceMode, setPriceMode] = useState<"total" | "perUnit">(initialPriceMode);
  const [initialDescription] = useState(listing.description ?? "");
  const [description, setDescription] = useState(initialDescription);
  // The profile default is spread first so the listing's own saved answer (if any) always wins —
  // this only ever fills in a blank, never overrides what the listing already says.
  const [initialAttributes] = useState(() => ({
    ...fromBrokerDefault(listing.category, sellerType),
    ...attributesToStrings(listing.attributes),
  }));
  const [attributes, setAttributes] = useState<Record<string, string | string[]>>(initialAttributes);
  const [status, setStatus] = useState<ListingStatus>(listing.status);
  // Set when the owner moves the pin; null until the new pin has resolved to a city and area.
  const [locationChange, setLocationChange] = useState<ListingLocationChange | null>(null);
  const [locationMoved, setLocationMoved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fieldConfig = categoryFieldsFor(listing.category, market.id);
  const savedPin =
    listing.exactLat !== undefined && listing.exactLng !== undefined ? { lat: listing.exactLat, lng: listing.exactLng } : null;
  const priceUnitAreaField =
    allowsPerUnitPrice(listing.transactionType, market.id)
      ? fieldConfig.find((field) => field.type === "area")
      : undefined;
  const currentAreaUnit = (attributes[`${priceUnitAreaField?.key}Unit`] as AreaUnit | undefined) ?? "sqft";
  const priceValue = Number(price.replace(/[^0-9.]/g, ""));
  // Attributes are only sent (and so only checked) once edited: a listing posted before a field
  // became required can still have its price or status changed without filling that field in.
  const attributesChanged = JSON.stringify(attributes) !== JSON.stringify(initialAttributes);
  const priceArea = priceUnitAreaField ? Number(attributes[priceUnitAreaField.key]) : NaN;
  const totalPrice =
    priceMode === "perUnit" && priceUnitAreaField
      ? priceArea > 0
        ? Math.round(priceValue * priceArea)
        : null
      : priceValue;
  // The brokerage limits scale with the price, so a price change re-checks them too — same rule
  // as the BFF's applyUpdate.
  const priceChanged = price !== initialPrice || priceMode !== initialPriceMode;
  const attributesIssue = attributesChanged
    ? listingAttributesIssue(listing.category, listing.transactionType, attributes, totalPrice, market.id)
    : priceChanged
      ? brokerageFeeIssue(listing.transactionType, totalPrice, attributes, market.id)
      : null;
  const brokerageNote = brokerageFeeNote(listing.transactionType, totalPrice, attributes, market.id);
  // 0 is a real, submittable price ("Contact for price") for pg/coworking — see
  // PRICE_ON_REQUEST_CATEGORIES's own doc comment. Every other category still needs a real one.
  const priceOnRequestAllowed = PRICE_ON_REQUEST_CATEGORIES.has(listing.category);
  // Only checked when actually touched — same reasoning as attributesChanged above: a listing
  // posted before the 50-character minimum existed can still have its price or status changed
  // without being forced to write a description first.
  // Only checked when the title is touched, like the description: a listing titled before the 20-character minimum can still
  // have its price or status changed without being forced to retitle it.
  const titleChanged = title.trim() !== initialTitle.trim();
  const titleIssue =
    titleChanged && title.trim().length < TITLE_MIN_LENGTH ? `Title needs at least ${TITLE_MIN_LENGTH} characters` : null;
  const descriptionChanged = description.trim() !== initialDescription.trim();
  const descriptionIssue =
    descriptionChanged && description.trim().length < DESCRIPTION_MIN_LENGTH
      ? `Description needs at least ${DESCRIPTION_MIN_LENGTH} characters`
      : null;
  const valid =
    (priceValue > 0 || priceOnRequestAllowed) &&
    title.trim().length > 0 &&
    titleIssue === null &&
    attributesIssue === null &&
    descriptionIssue === null &&
    // A pin that has moved must have resolved to a city and area before it can be saved.
    (!locationMoved || locationChange !== null);

  // The stored value may not appear in today's fixed option list (legacy free-text data from
  // before this dropdown existed) — keep it selectable rather than silently swapping it out.
  const priceQualifierOptions = getPriceQualifierOptions(
    listing.category,
    listing.transactionType,
    market.id,
  );
  const priceQualifierChoices = priceQualifierOptions.some(
    (opt) => opt.value === priceQualifier,
  )
    ? priceQualifierOptions
    : [
        {
          value: priceQualifier,
          label: priceQualifier ? `"${priceQualifier}" (current)` : "(none)",
        },
        ...priceQualifierOptions,
      ];

  async function onSave() {
    setSaving(true);
    setMessage(null);
    const result = await updateListingAction(listing.id, {
      ...(titleChanged ? { title: title.trim() } : {}),
      price: priceValue,
      priceQualifier,
      priceUnit: priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : null,
      ...(descriptionChanged ? { description: description.trim() } : {}),
      ...(attributesChanged ? { attributes } : {}),
      ...(locationMoved && locationChange ? locationChange : {}),
      status,
    });
    setSaving(false);
    if (result.success) {
      setMessage({ type: "success", text: "Listing updated." });
      router.refresh();
    } else {
      setMessage({ type: "error", text: result.error });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {listing.featuredPerformance && <FeaturedPerformanceCard performance={listing.featuredPerformance} />}

      <div className="max-w-[420px]">
        <label className={labelClass}>Category / transaction</label>
        <div className={`${fieldClass} bg-surface-alt text-text-soft`}>
          {listing.category} · {listing.transactionType}
        </div>
      </div>

      <ListingLocationEditor
        cityName={listing.cityName}
        areaName={listing.area}
        cityId={listing.cityId}
        initialPin={
          listing.exactLat !== undefined && listing.exactLng !== undefined
            ? { lat: listing.exactLat, lng: listing.exactLng }
            : null
        }
        cities={cities}
        onChange={(change, moved) => {
          setLocationChange(change);
          setLocationMoved(moved);
        }}
      />

      <div>
        <RequiredLabel text="Title" />
        {/* Counter sits beside the input rather than sharing the label's row — mirrors
          * PostAdWizard's own Title field. */}
        <div className="flex items-center gap-2 max-w-[720px]">
          <input
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX_LENGTH))}
            className={`${fieldClass} flex-1`}
          />
          <span
            className={`text-xs tabular-nums shrink-0 ${title.length >= TITLE_MAX_LENGTH ? "text-danger" : title.length > TITLE_MAX_LENGTH - 20 ? "text-gold" : "text-muted"}`}
          >
            {title.length}/{TITLE_MAX_LENGTH}
          </span>
        </div>
        {titleIssue && <p className="text-xs text-muted mt-1">{titleIssue}</p>}
      </div>

      <div>
        <label className={labelClass}>Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value.slice(0, DESCRIPTION_MAX_LENGTH))}
          maxLength={DESCRIPTION_MAX_LENGTH}
          rows={5}
          placeholder="Describe the place in your own words — the layout, the neighbourhood, what's nearby."
          className={`${fieldClass} resize-y min-h-[120px] max-w-[720px]`}
        />
        {/* Only nagged about once they touch it — see descriptionChanged's own comment. */}
        {descriptionIssue && <p className="text-xs text-muted mt-1">{descriptionIssue}</p>}
      </div>

      {/* Same accordion PostAdWizard.tsx uses for the same CATEGORY_FIELD_CONFIG — Price/Price
        * qualifier fold into the top of "pricing" via sectionExtras rather than sitting outside
        * the grouped sections, matching how the wizard treats them (they're not category-specific
        * fields, but they belong with the rest of "pricing" all the same). */}
      <div>
        <CategoryFieldsAccordion
          category={listing.category}
          transactionType={listing.transactionType}
          attributes={attributes}
          onAttributesChange={setAttributes}
          schoolLocation={locationChange ?? savedPin}
          savedSchoolLocation={savedPin}
          fieldNote={brokerageNote}
          sectionExtras={{
            pricing: (
              <div className="flex flex-col gap-3">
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
                  <div className="flex-1">
                    <RequiredLabel text={priceMode === "perUnit" ? `Price per ${areaUnitShortLabel(currentAreaUnit, 1)} (${market.currencySymbol})` : `Price (${market.currencySymbol})`} />
                    <input
                      type="number"
                      // Native constraints have to agree with `valid` above, or a browser that
                      // enforces them blocks a legitimate "Contact for price" pg/coworking save
                      // that the JS state already allows.
                      required={!priceOnRequestAllowed}
                      min={priceOnRequestAllowed ? 0 : 1}
                      max={priceMode === "perUnit" ? undefined : maxPriceFor(listing.transactionType)}
                      inputMode="numeric"
                      value={price}
                      onChange={(e) => setPrice(clampPrice(e.target.value, listing.transactionType))}
                      className={fieldClass}
                    />
                    <PriceWordsHint
                      value={price}
                      suffix={priceMode === "perUnit" ? ` per ${areaUnitShortLabel(currentAreaUnit, 1)}` : ""}
                    />
                    {priceMode === "perUnit" && priceUnitAreaField && (
                      <PerUnitTotalHint total={totalPrice} area={priceArea > 0 ? formatArea(priceArea, currentAreaUnit, market.id) : null} />
                    )}
                    {showsAnnualRate(listing.category, listing.transactionType, market.id) && (
                      <AnnualRateInput
                        price={price}
                        area={Number(attributes.sqft)}
                        unit={(attributes.sqftUnit as AreaUnit | undefined) ?? "sqft"}
                        onMonthly={(monthly) => setPrice(clampPrice(monthly, listing.transactionType))}
                      />
                    )}
                  </div>
                  <div className="flex-1">
                    <RequiredLabel text="Price qualifier" />
                    <SelectField value={priceQualifier} onChange={(e) => setPriceQualifier(e.target.value)}>
                      {priceQualifierChoices.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                </div>
              </div>
            ),
          }}
        />
      </div>

      {/* Photos, then Video, then Status/Save below — same order PostAdWizard.tsx uses for
        * photos/video relative to the rest of the form (right before its own action-button row).
        * Renders even at zero photos — EditListingPhotos' own "+ Add" control is how a listing
        * with none gets its first post-creation photo; the caller must not gate this on
        * photosFull.length. */}
      <div id="photos" className="max-w-[720px] scroll-mt-24">
        <EditListingPhotos
          listingId={listing.id}
          title={listing.title}
          photos={listing.photosFull.map((url, i) => ({
            url,
            photoNo: listing.photoNos[i],
            updatedAt: listing.photoUpdatedAts[i],
          }))}
          maxPhotos={listing.photoEntitlement?.maxPhotos}
          canUpgradeByBoosting={listing.photoEntitlement?.canUpgradeByBoosting}
        />
      </div>

      {/* Video add/delete — was previously only reachable from the /my-listings row, not this
        * page. `expanded` matches it to EditListingPhotos' UploadZone-style add control above. */}
      <div id="videos" className="max-w-[720px] scroll-mt-24">
        <label className={labelClass}>Videos</label>
        <VideoManager listing={listing} accessToken={accessToken} expanded />
      </div>

      <div className="max-w-[520px]">
        <label className={labelClass}>Status</label>
        <div className="flex flex-wrap gap-2 mb-2">
          <span
            className="text-[11px] font-bold rounded-md px-2 py-0.5 border"
            style={{
              color:
                status === "active" ? "var(--green)" : status === "deactivated" ? "var(--danger)" : "var(--muted)",
              borderColor:
                status === "active" ? "var(--green)" : status === "deactivated" ? "var(--danger)" : "var(--muted)",
            }}
          >
            {ownerStatusLabel(listing.status)}
          </span>
          {isPendingPublish && (
            <span className="text-[11px] font-bold rounded-md px-2 py-0.5 border border-danger text-danger">
              {listing.photosPending ? "Waiting for photos" : listing.previewOnly ? "Not posted yet" : "Not live — payment pending"}
            </span>
          )}
        </div>
        {isPendingPublish && (
          <p className="text-[13px] text-danger m-0 mb-2">
            This ad is not visible to buyers until you{" "}
            {listing.photosPending ? "add photos below" : listing.previewOnly ? "post it on My listings" : "complete publish checkout on My listings"}.
          </p>
        )}
        <ListingStatusPicker
          value={status}
          current={listing.status}
          transactionType={listing.transactionType}
          isBoosted={listing.isBoosted}
          onChange={setStatus}
        />
      </div>

      {message && (
        <p
          className={`text-[13px] m-0 ${message.type === "success" ? "text-green" : "text-danger"}`}
        >
          {message.text}
        </p>
      )}
      {attributesIssue && <p className="text-[13px] m-0 text-muted">To save: {attributesIssue}</p>}
      {locationMoved && !locationChange && (
        <p className="text-[13px] m-0 text-muted">To save: wait for the new location to be found, or move the pin.</p>
      )}

      <button
        onClick={onSave}
        disabled={saving || !valid}
        className={`${primaryButtonClass} self-start`}
      >
        {saving ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
}
