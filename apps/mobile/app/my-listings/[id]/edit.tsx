import { useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import type { ListingDetailDto, ListingStatus } from "@bhavano/types";
import { leavingActiveNotice, statusOptionsFor } from "@bhavano/types/listingStatusInfo";
import {
  brokerageFeeIssue,
  brokerageFeeNote,
  categoryFieldsFor,
  fieldIsVisible,
} from "@bhavano/types/categoryFields";
import { getPriceQualifierOptions, PRICE_ON_REQUEST_CATEGORIES, showsAnnualRate } from "@bhavano/types/priceQualifiers";
import { areaUnitShortLabel, formatArea, type AreaUnit } from "@bhavano/types/areaUnit";
import {
  clampPrice,
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  maxPriceFor,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
} from "@bhavano/types/listingLimits";
import { MAX_PHOTOS, PHOTO_LIMITS } from "@bhavano/types/photoLimits";
import { perDay } from "@bhavano/types/featuredPerformance";
import { marketPostCategories } from "@bhavano/types/postCategories";
import { useAppTheme } from "../../../src/theme/ThemeContext";
import { useHomeSheets } from "../../../src/context/HomeSheetsProvider";
import { useCitiesQuery, useMyListingQuery } from "../../../src/lib/queries";
import { addListingPhoto, addListingVideo, deleteListingPhoto, deleteListingVideo, friendlyErrorMessage, updateListing } from "../../../src/lib/bffClient";
import { recordAppPageView } from "../../../src/lib/analyticsSession";
import { checkPickedPhoto } from "../../../src/lib/pickedPhoto";
import { postFieldEventPath } from "@bhavano/types/postFieldEvents";
import { Icon } from "../../../src/components/Icon";
import { ScreenHeader } from "../../../src/components/home/ScreenHeader";
import { PerUnitTotalHint, PriceWordsHint } from "../../../src/components/home/PriceWithWords";
import { CategoryFieldsForm } from "../../../src/components/home/CategoryFieldsForm";
import { ListingLocationEditor, type ListingLocationChange } from "../../../src/components/home/ListingLocationEditor";
import { useMarket } from "../../../src/lib/market";
import { allowsPerUnitPrice } from "@bhavano/types/postingRules";
import { AnnualRateInput } from "../../../src/components/home/AnnualRateInput";
import { Trellis } from "../../../src/components/Trellis";

const ALLOWED_VIDEO_MIME_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/3gpp", "video/x-matroska"];

/** Same shape EditListingForm.tsx keeps on the web — the attributes column is JSONB
 * (Record<string, unknown> on the wire), so a legacy number/boolean needs coercing to the
 * string/string[] the field controls actually edit. */
function attributesToStrings(attributes: Record<string, unknown>): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(attributes)) {
    result[key] = Array.isArray(value) ? value.map(String) : value === null || value === undefined ? "" : String(value);
  }
  return result;
}

export default function EditListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const router = useRouter();
  const { accessToken } = useHomeSheets();
  const { data, isLoading, error } = useMyListingQuery(id, accessToken);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Trellis surface="body" />
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Edit listing" onBack={() => router.back()} />
      {isLoading || !accessToken ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.green} />
        </View>
      ) : error || !data ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
          <Text style={{ color: colors.muted, fontSize: 14, textAlign: "center" }}>
            Couldn&rsquo;t load this listing — it may not be yours, or it may no longer exist.
          </Text>
        </View>
      ) : (
        <EditListingFormBody listing={data} accessToken={accessToken} />
      )}
    </View>
  );
}

function EditListingFormBody({ listing: initialListing, accessToken }: { listing: ListingDetailDto; accessToken: string }) {
  const market = useMarket();
  const { colors } = useAppTheme();
  const router = useRouter();
  // Photos/videos live on `listing` and are refreshed straight from each mutation's own response
  // (every photo/video endpoint returns the full updated ListingDetailDto) — title/price/etc.
  // below are held separately and only sent on "Save changes", same split web's EditListingForm +
  // EditListingPhotos/VideoManager draw between the two.
  const [listing, setListing] = useState(initialListing);
  const [initialTitle] = useState(initialListing.title);
  const [title, setTitle] = useState(initialTitle);
  const [initialDescription] = useState(initialListing.description ?? "");
  const [description, setDescription] = useState(initialDescription);
  const [price, setPrice] = useState(String(initialListing.price).replace(/[^0-9]/g, ""));
  const [priceQualifier, setPriceQualifier] = useState(initialListing.priceQualifier);
  // "Whole price vs price per unit" — see web EditListingForm.tsx's identical toggle. Category/
  // transactionType are fixed in this screen (owner editing can't change them), so no
  // reset-on-change is needed here.
  const [priceMode, setPriceMode] = useState<"total" | "perUnit">(initialListing.priceUnit ? "perUnit" : "total");
  const [attributes, setAttributes] = useState<Record<string, string | string[]>>(
    attributesToStrings(initialListing.attributes),
  );
  const [status, setStatus] = useState<ListingStatus>(initialListing.status);
  // Set when the owner moves the pin; null until the new pin has resolved to a city and area.
  const [locationChange, setLocationChange] = useState<ListingLocationChange | null>(null);
  const [locationMoved, setLocationMoved] = useState(false);
  const { data: cityList } = useCitiesQuery(undefined, true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [photoUploading, setPhotoUploading] = useState(false);
  const [deletingPhotoNo, setDeletingPhotoNo] = useState<number | null>(null);
  const [videoUploading, setVideoUploading] = useState(false);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const fieldConfig = categoryFieldsFor(listing.category, market.id);
  const savedPin =
    initialListing.exactLat !== undefined && initialListing.exactLng !== undefined
      ? { lat: initialListing.exactLat, lng: initialListing.exactLng }
      : null;
  const visibleFields = fieldConfig.filter((field) => fieldIsVisible(field, listing.transactionType, attributes, market.id));
  const priceUnitAreaField =
    allowsPerUnitPrice(listing.transactionType, market.id)
      ? fieldConfig.find((field) => field.type === "area")
      : undefined;
  const currentAreaUnit = (attributes[`${priceUnitAreaField?.key}Unit`] as AreaUnit | undefined) ?? "sqft";
  const priceValue = Number(price.replace(/[^0-9.]/g, ""));
  const requiredAttributesFilled = visibleFields.every((field) => {
    if (!field.required) return true;
    const value = attributes[field.key];
    return Array.isArray(value) ? value.length > 0 : (value ?? "").length > 0;
  });
  const priceArea = priceUnitAreaField ? Number(attributes[priceUnitAreaField.key]) : NaN;
  const totalPrice =
    priceMode === "perUnit" && priceUnitAreaField ? (priceArea > 0 ? Math.round(priceValue * priceArea) : null) : priceValue;
  const brokerageIssue = brokerageFeeIssue(listing.transactionType, totalPrice, attributes, market.id);
  const brokerageNote = brokerageFeeNote(listing.transactionType, totalPrice, attributes, market.id);
  const priceOnRequestAllowed = PRICE_ON_REQUEST_CATEGORIES.has(listing.category);
  // Only checked once actually touched — a listing posted before the 50-character minimum existed
  // can still have its price or status changed without being forced to write a description first.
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
    requiredAttributesFilled &&
    !brokerageIssue &&
    descriptionIssue === null;

  const priceQualifierOptions = getPriceQualifierOptions(listing.category, listing.transactionType, market.id);
  const priceQualifierChoices = priceQualifierOptions.some((opt) => opt.value === priceQualifier)
    ? priceQualifierOptions
    : [
        { value: priceQualifier, label: priceQualifier ? `"${priceQualifier}" (current)` : "(none)" },
        ...priceQualifierOptions,
      ];

  async function onSave() {
    setSaving(true);
    setMessage(null);
    try {
      const updated = await updateListing(accessToken, listing.id, {
        ...(titleChanged ? { title: title.trim() } : {}),
        price: priceValue,
        priceQualifier,
        priceUnit: priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : null,
        ...(descriptionChanged ? { description: description.trim() } : {}),
        attributes,
        ...(locationMoved && locationChange ? locationChange : {}),
        status,
      });
      setListing(updated);
      setMessage({ type: "success", text: "Listing updated." });
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Failed to update listing" });
    } finally {
      setSaving(false);
    }
  }

  // Server-resolved tier (6, or 12 when Featured / Agent Pro) — never derived from boostedUntil here.
  const maxPhotos = listing.photoEntitlement?.maxPhotos ?? MAX_PHOTOS;

  async function pickAndAddPhotos() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const room = maxPhotos - listing.photosFull.length;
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

    setMediaError(null);
    setPhotoUploading(true);
    // Every problem is kept, so one bad photo's note isn't overwritten by the next one's.
    const problems: string[] = [];
    const note = (text: string) => {
      problems.push(text);
      setMediaError(problems.join("\n"));
    };
    for (const asset of result.assets) {
      const checked = await checkPickedPhoto(asset, Platform.OS);
      if (!checked.ok) {
        note(checked.message);
        void recordAppPageView(postFieldEventPath("photo_rejected", { field: checked.reason, category: listing.category }));
        continue;
      }
      try {
        const updated = await addListingPhoto(checked.uri, listing.id, accessToken);
        setListing(updated);
      } catch (e) {
        const what = asset.fileName ? `"${asset.fileName}"` : "A photo";
        note(`${what}: ${friendlyErrorMessage(e, "didn't upload. Check your internet connection and try again.")}`);
      }
    }
    setPhotoUploading(false);
  }

  async function onDeletePhoto(photoNo: number) {
    setDeletingPhotoNo(photoNo);
    setMediaError(null);
    try {
      const updated = await deleteListingPhoto(accessToken, listing.id, photoNo);
      setListing(updated);
    } catch (e) {
      setMediaError(e instanceof Error ? e.message : "Failed to delete photo");
    } finally {
      setDeletingPhotoNo(null);
    }
  }

  async function pickAndAddVideo() {
    if (!listing.videoEntitlement || listing.videos.length >= listing.videoEntitlement.maxVideos) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], quality: 0.8 });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset) return;
    if (asset.mimeType && !ALLOWED_VIDEO_MIME_TYPES.includes(asset.mimeType)) {
      setMediaError(`"${asset.fileName ?? "That video"}" isn't a supported format.`);
      return;
    }

    setMediaError(null);
    setVideoUploading(true);
    try {
      const updated = await addListingVideo(asset.uri, listing.id, accessToken);
      setListing(updated);
    } catch (e) {
      setMediaError(friendlyErrorMessage(e, "Failed to add video"));
    } finally {
      setVideoUploading(false);
    }
  }

  async function onDeleteVideo(videoId: string) {
    setDeletingVideoId(videoId);
    setMediaError(null);
    try {
      const updated = await deleteListingVideo(accessToken, listing.id, videoId);
      setListing(updated);
    } catch (e) {
      setMediaError(e instanceof Error ? e.message : "Failed to delete video");
    } finally {
      setDeletingVideoId(null);
    }
  }

  // react-native-keyboard-controller's KeyboardAwareScrollView — see ProfileFields' identical
  // comment for why this replaces a KeyboardAvoidingView+ScrollView pair: that combination only
  // shrinks the available space, it never scrolls a newly-focused field (this form's fields nest
  // several conditional levels deep) into the space it shrunk.
  return (
    <KeyboardAwareScrollView contentContainerStyle={styles.container}>
      {listing.featuredPerformance && (
        <View style={{ borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.surfaceAlt, borderRadius: 14, padding: 14, marginBottom: 12, gap: 6 }}>
          <Text style={{ fontFamily: "serif", fontWeight: "700", fontSize: 15, color: colors.text }}>
            {listing.featuredPerformance.active ? "Your Featured ad so far" : "Your last Featured period"}
          </Text>
          <Text style={{ fontSize: 12, color: colors.muted }}>
            {new Date(listing.featuredPerformance.since).toLocaleDateString(market.locale, { day: "numeric", month: "short" })} –{" "}
            {new Date(listing.featuredPerformance.until).toLocaleDateString(market.locale, { day: "numeric", month: "short" })}
            {listing.featuredPerformance.active ? " · running now" : ""}
          </Text>
          <View style={{ flexDirection: "row", marginTop: 6 }}>
            {(
              [
                ["New viewers", listing.featuredPerformance.views],
                ["Enquiries", listing.featuredPerformance.enquiries],
                ["Contact reveals", listing.featuredPerformance.contactReveals],
              ] as const
            ).map(([label, value]) => (
              <View key={label} style={{ flex: 1, alignItems: "center" }}>
                <Text style={{ fontSize: 22, fontWeight: "700", color: colors.green }}>{value}</Text>
                <Text style={{ fontSize: 12, color: colors.muted }}>{label}</Text>
              </View>
            ))}
          </View>
          {listing.featuredPerformance.before &&
          perDay(listing.featuredPerformance.before.views, listing.featuredPerformance.before.days) > 0 &&
          perDay(listing.featuredPerformance.views, listing.featuredPerformance.daysFeatured) > 0 ? (
            <Text style={{ fontSize: 13, color: colors.textSoft, marginTop: 6 }}>
              About {perDay(listing.featuredPerformance.views, listing.featuredPerformance.daysFeatured)} new viewers a day while Featured, against{" "}
              {perDay(listing.featuredPerformance.before.views, listing.featuredPerformance.before.days)} a day before.
            </Text>
          ) : listing.featuredPerformance.views === 0 && listing.featuredPerformance.active ? (
            <Text style={{ fontSize: 13, color: colors.textSoft, marginTop: 6 }}>
              No new viewers yet — share your ad on WhatsApp to get the first ones in.
            </Text>
          ) : null}
        </View>
      )}
      <Text style={[styles.label, { color: colors.textSoft }]}>Category / transaction</Text>
      <View style={[styles.readOnlyRow, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
        <Text style={{ color: colors.textSoft, fontSize: 14 }}>
          {marketPostCategories(market.id).find((c) => c.value === listing.category)?.label} · {listing.transactionType}
        </Text>
      </View>

      <ListingLocationEditor
        cityName={listing.cityName}
        areaName={listing.area}
        cityId={listing.cityId}
        initialPin={
          listing.exactLat !== undefined && listing.exactLng !== undefined
            ? { lat: listing.exactLat, lng: listing.exactLng }
            : null
        }
        cities={cityList ?? []}
        onChange={(change, moved) => {
          setLocationChange(change);
          setLocationMoved(moved);
        }}
      />

      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
        <Text style={[styles.label, { color: colors.textSoft }]}>Title</Text>
        <Text
          style={{
            fontSize: 12,
            color:
              title.length >= TITLE_MAX_LENGTH ? "#b3413a" : title.length > TITLE_MAX_LENGTH - 20 ? colors.green : colors.muted,
          }}
        >
          {title.length}/{TITLE_MAX_LENGTH}
        </Text>
      </View>
      <TextInput
        value={title}
        maxLength={TITLE_MAX_LENGTH}
        onChangeText={(v) => setTitle(v.slice(0, TITLE_MAX_LENGTH))}
        style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
      />
      {titleIssue && <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>{titleIssue}</Text>}

      <Text style={[styles.label, { color: colors.textSoft }]}>Description</Text>
      <TextInput
        value={description}
        onChangeText={(v) => setDescription(v.slice(0, DESCRIPTION_MAX_LENGTH))}
        maxLength={DESCRIPTION_MAX_LENGTH}
        multiline
        numberOfLines={5}
        placeholder="Describe the place in your own words — the layout, the neighbourhood, what's nearby."
        placeholderTextColor={colors.muted}
        style={[styles.input, styles.textarea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
      />
      {/* Only nagged about once they touch it — see descriptionChanged's own comment. */}
      {descriptionIssue && (
        <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>{descriptionIssue}</Text>
      )}

      <View style={[styles.divider, { borderColor: colors.border, marginTop: 18 }]}>
        <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>
          {marketPostCategories(market.id).find((c) => c.value === listing.category)?.label} details
        </Text>
        <CategoryFieldsForm
          category={listing.category}
          transactionType={listing.transactionType}
          attributes={attributes}
          onAttributesChange={setAttributes}
          fieldNote={brokerageNote}
          schoolLocation={locationChange ?? savedPin}
          savedSchoolLocation={savedPin}
          sectionExtras={{
            // Folded into the top of the "Pricing & fees" box CategoryFieldsForm itself renders
            // for the category's own pricing fields (brokerage, maintenance), rather than left to
            // render here with no heading, disconnected from where a category's other pricing
            // fields show up further down — see CategoryFieldsForm's own comment on this prop.
            pricing: (
              <View style={{ gap: 4, marginBottom: 8 }}>
                {priceUnitAreaField && (
                  <View style={[styles.chipRow, { marginTop: 0 }]}>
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
                      <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: "700" }}>Price per {areaUnitShortLabel(currentAreaUnit, 1)}</Text>
                    </Pressable>
                  </View>
                )}
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, { color: colors.textSoft }]}>
                      {priceMode === "perUnit" ? `Price per ${areaUnitShortLabel(currentAreaUnit, 1)} (${market.currencySymbol}) *` : `Price (${market.currencySymbol}) *`}
                    </Text>
                    <TextInput
                      value={price}
                      onChangeText={(v) => setPrice(clampPrice(v, listing.transactionType))}
                      keyboardType="number-pad"
                      style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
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
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, { color: colors.textSoft }]}>Price qualifier</Text>
                    <View style={[styles.chipRow, { marginTop: 0 }]}>
                      {priceQualifierChoices.map((opt) => (
                        <Pressable
                          key={opt.value}
                          onPress={() => setPriceQualifier(opt.value)}
                          style={[styles.chip, { borderColor: colors.border, backgroundColor: priceQualifier === opt.value ? colors.surfaceAlt : "transparent" }]}
                        >
                          <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{opt.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </View>
                {price.length > 0 && priceValue <= 0 && !priceOnRequestAllowed && (
                  <Text style={styles.fieldError}>Enter a price greater than 0.</Text>
                )}
                {priceValue > maxPriceFor(listing.transactionType) && (
                  <Text style={styles.fieldError}>That&rsquo;s above the allowed maximum.</Text>
                )}
              </View>
            ),
          }}
        />
      </View>

      <Text style={[styles.label, { color: colors.textSoft, marginTop: 18 }]}>Photos (up to {maxPhotos})</Text>
      {listing.photosFull.length < maxPhotos && (
        <Pressable
          onPress={pickAndAddPhotos}
          disabled={photoUploading}
          style={[styles.photoButton, { borderColor: colors.green, backgroundColor: colors.surfaceAlt, opacity: photoUploading ? 0.6 : 1 }]}
        >
          <Icon name="camera" size={22} color={colors.green} />
          <Text style={{ color: colors.green, fontWeight: "700", fontSize: 14 }}>
            {photoUploading ? "Uploading…" : listing.photosFull.length > 0 ? "Add more photos" : "Add photos"}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{maxPhotos - listing.photosFull.length} more allowed</Text>
        </Pressable>
      )}
      {listing.photosFull.length >= maxPhotos && market.paymentsEnabled && listing.photoEntitlement?.canUpgradeByBoosting && (
        <Text style={{ color: colors.muted, fontSize: 12 }}>Feature this listing to add up to {PHOTO_LIMITS.elevated.maxPhotos} photos.</Text>
      )}
      {listing.photosFull.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
          {listing.photosFull.map((url, i) => {
            const photoNo = listing.photoNos[i];
            const deleting = deletingPhotoNo === photoNo;
            return (
              <View key={photoNo}>
                <Image source={{ uri: `${url}?t=${listing.photoUpdatedAts[i]}` }} style={[styles.photoThumb, { opacity: deleting ? 0.5 : 1 }]} />
                {i === 0 && (
                  <View style={[styles.coverBadge, { backgroundColor: colors.green }]}>
                    <Text style={{ color: colors.onGreen, fontSize: 9, fontWeight: "700" }}>Cover</Text>
                  </View>
                )}
                <Pressable
                  onPress={() => onDeletePhoto(photoNo)}
                  disabled={deleting}
                  style={[styles.removeBadge, { backgroundColor: colors.surface }]}
                >
                  <Icon name="close" size={13} color="#c0554b" />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}

      {listing.videoEntitlement && (
        <>
          <Text style={[styles.label, { color: colors.textSoft, marginTop: 18 }]}>
            Videos (optional, up to {listing.videoEntitlement.maxVideos})
          </Text>
          {listing.videos.length < listing.videoEntitlement.maxVideos ? (
            <Pressable
              onPress={pickAndAddVideo}
              disabled={videoUploading}
              style={[styles.photoButton, { borderColor: colors.green, backgroundColor: colors.surfaceAlt, opacity: videoUploading ? 0.6 : 1 }]}
            >
              <Icon name="video" size={22} color={colors.green} />
              <Text style={{ color: colors.green, fontWeight: "700", fontSize: 14 }}>
                {videoUploading ? "Uploading…" : listing.videos.length > 0 ? "Add another video" : "Add a video"}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>up to {listing.videoEntitlement.maxDurationSec}s</Text>
            </Pressable>
          ) : (
            market.paymentsEnabled && listing.videoEntitlement.canUpgradeByBoosting && (
              <Text style={{ color: colors.muted, fontSize: 12 }}>Boost this listing to add up to 5 videos, up to 3 minutes each.</Text>
            )
          )}
          {listing.videos.length > 0 && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
              {listing.videos.map((video) => {
                const deleting = deletingVideoId === video.id;
                return (
                  <View key={video.id}>
                    <View style={[styles.videoThumb, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, opacity: deleting ? 0.5 : 1 }]}>
                      <Icon name="video" size={20} color={colors.textSoft} />
                      <Text style={{ color: colors.textSoft, fontSize: 10.5, fontWeight: "700", marginTop: 4, textAlign: "center" }}>
                        {video.status === "done" ? `${Math.round(video.durationSec)}s` : video.status === "failed" ? "Failed" : "Processing…"}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => onDeleteVideo(video.id)}
                      disabled={deleting}
                      style={[styles.removeBadge, { backgroundColor: colors.surface }]}
                    >
                      <Icon name="close" size={13} color="#c0554b" />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </>
      )}
      {mediaError && <Text style={{ color: "#c0554b", fontSize: 13, marginTop: 8 }}>{mediaError}</Text>}

      <Text style={[styles.label, { color: colors.textSoft, marginTop: 18 }]}>Status</Text>
      <Text style={{ color: colors.muted, fontSize: 12.5, marginBottom: 8 }}>
        Deal done: choose Sold or Rented. Just not available right now: choose Paused.
      </Text>
      <View style={{ gap: 8, marginBottom: 8 }}>
        {statusOptionsFor(initialListing.transactionType, initialListing.status).map((opt) => {
          const selected = status === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => setStatus(opt.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[
                styles.statusOption,
                { borderColor: selected ? colors.green : colors.border, backgroundColor: selected ? colors.surfaceAlt : colors.surface },
              ]}
            >
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>
                {opt.title}
                {opt.value === initialListing.status ? <Text style={{ color: colors.muted, fontSize: 11, fontWeight: "600" }}>  current</Text> : null}
              </Text>
              <Text style={{ color: colors.textSoft, fontSize: 13, marginTop: 2 }}>{opt.summary}</Text>
              {opt.effects.map((line) => (
                <Text key={line} style={{ color: colors.muted, fontSize: 12.5, marginTop: 2 }}>
                  {"• "}{line}
                </Text>
              ))}
            </Pressable>
          );
        })}
      </View>
      {leavingActiveNotice(status, initialListing.status, { featured: initialListing.isBoosted }) && (
        <Text
          style={{
            color: colors.text,
            fontSize: 13,
            lineHeight: 18,
            marginBottom: 8,
            padding: 10,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surfaceAlt,
          }}
        >
          {leavingActiveNotice(status, initialListing.status, { featured: initialListing.isBoosted })}
        </Text>
      )}

      {message && (
        <Text style={{ color: message.type === "success" ? colors.green : "#c0554b", fontSize: 13, marginTop: 12 }}>
          {message.text}
        </Text>
      )}

      {brokerageIssue && <Text style={{ color: "#b3413a", fontSize: 13, marginTop: 12 }}>{brokerageIssue}</Text>}
      {locationMoved && !locationChange && (
        <Text style={{ color: colors.muted, fontSize: 13, marginTop: 12 }}>To save: wait for the new location to be found, or move the pin.</Text>
      )}
      <Pressable
        onPress={onSave}
        disabled={saving || !valid || (locationMoved && !locationChange)}
        style={[styles.saveButton, { backgroundColor: colors.green, opacity: saving || !valid || (locationMoved && !locationChange) ? 0.5 : 1 }]}
      >
        {saving ? <ActivityIndicator color={colors.onGreen} /> : <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 14 }}>Save changes</Text>}
      </Pressable>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48, gap: 4 },
  label: { fontSize: 13, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 9, paddingVertical: 12, paddingHorizontal: 14, fontSize: 14 },
  textarea: { minHeight: 110, textAlignVertical: "top" },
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
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  chip: { borderWidth: 1, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 12 },
  fieldError: { color: "#c0554b", fontSize: 12, marginTop: 4 },
  divider: { borderTopWidth: 1, paddingTop: 12, gap: 4 },
  photoButton: { borderWidth: 1.5, borderStyle: "dashed", borderRadius: 12, paddingVertical: 18, alignItems: "center", gap: 6 },
  photoThumb: { width: 90, height: 90, borderRadius: 8 },
  videoThumb: {
    width: 90,
    height: 90,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  coverBadge: { position: "absolute", top: 6, left: 6, borderRadius: 4, paddingVertical: 2, paddingHorizontal: 5 },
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
  statusOption: { borderWidth: 1.5, borderRadius: 10, padding: 12 },
  saveButton: { borderRadius: 9, paddingVertical: 14, alignItems: "center", marginTop: 20 },
});
