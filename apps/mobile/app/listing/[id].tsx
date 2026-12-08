import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, Platform } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { postedByLabel } from "@bhavano/types/sellerType";
import { ownerEnquiryText, whatsAppChatUrl } from "@bhavano/types/whatsapp";
import { useAppTheme } from "../../src/theme/ThemeContext";
import { useHomeSheets } from "../../src/context/HomeSheetsProvider";
import { useListingQuery } from "../../src/lib/queries";
import { IosCreditsSheet } from "../../src/components/home/IosPurchaseSheets";
import { BffError, recordListingInterest, recordView, revealContact, staticMapUrl, toggleFavourite } from "../../src/lib/bffClient";
import { getOrCreateViewerKey } from "../../src/lib/viewerKey";
import { publicWebUrl } from "../../src/lib/appWebUrl";
import { useListingLoginNudge } from "../../src/lib/useListingLoginNudge";
import { useGuestSaveHeart } from "../../src/lib/useGuestSaveHeart";
import { Icon } from "../../src/components/Icon";
import { ListingDescription } from "../../src/components/home/ListingDescription";
import { ListingMediaGallery } from "../../src/components/home/ListingMediaGallery";
import { ListingAttributeSections } from "../../src/components/home/ListingAttributeSections";
import { ScreenHeader } from "../../src/components/home/ScreenHeader";
import { ListingPrice } from "../../src/components/home/PriceWithWords";
import { ReportSheet } from "../../src/components/home/ReportSheet";
import { ContactSharePrompt } from "../../src/components/home/ContactSharePrompt";
import { useMarket } from "../../src/lib/market";
import { mayPointToWebsiteToBuy } from "../../src/lib/storeSale";
import { Trellis } from "../../src/components/Trellis";

/** Same URL shape as the website's ListingDetailView.tsx — no origin, so Google Maps prompts for
 * the visitor's own location instead. `lat`/`lng` are already a server-side jittered
 * approximation of the real pin (see ListingDetailDto's own doc comment), never the exact one,
 * regardless of who's asking. */
function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** Mirrors the map in app/my-listings/index.tsx — kept local rather than shared since it's a
 * 4-value lookup, not worth coupling the two screens over. */
const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  sold: "Sold",
  rented: "Rented",
  deactivated: "Deactivated",
};

// Listing details stay open without login; useListingLoginNudge asks, with a Skip.
export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const market = useMarket();
  const { colors } = useAppTheme();
  const { requireLogin, accessToken } = useHomeSheets();
  const router = useRouter();
  // Usually a real back-navigation, but this screen is also reachable with no history behind it
  // at all (e.g. router.replace()'d straight here, or a deep link) — router.back() throws "GO_BACK
  // was not handled by any navigator" in that case rather than silently doing nothing, so this
  // falls back to Home instead of leaving the header's arrow broken.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const { data: listing, isLoading, refetch, isRefetching } = useListingQuery(id, accessToken);
  useListingLoginNudge(listing);
  const [accountFavourited, setIsFavourited] = useState(false);
  const guestHeart = useGuestSaveHeart(id);
  const isFavourited = accountFavourited || guestHeart.guestSaved;
  const [likeCount, setLikeCount] = useState(0);
  const [contactRevealed, setContactRevealed] = useState(false);
  const [ownerPhone, setOwnerPhone] = useState<string | null>(null);
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [revealPending, setRevealPending] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [insufficientCredits, setInsufficientCredits] = useState(false);
  const [creditsSheetOpen, setCreditsSheetOpen] = useState(false);
  const whatsAppHref = ownerPhone && listing ? whatsAppChatUrl(ownerPhone, ownerEnquiryText(listing.title)) : null;
  const reportSheetRef = useRef<BottomSheetModal>(null);
  // An unclaimed (ownerUnverified) listing can still be revealable — see
  // ListingCardDto.contactUnavailable's own doc comment. Defaults to false (don't hide the
  // button) while the listing is still loading.
  const canViewContact = !listing?.contactUnavailable;

  useEffect(() => {
    if (listing) {
      setIsFavourited(listing.isFavourited);
      setLikeCount(listing.likeCount);
      setContactRevealed(listing.contactRevealed);
      setOwnerPhone(listing.ownerPhone);
      setOwnerEmail(listing.ownerEmail);
    }
  }, [listing]);

  useEffect(() => {
    if (!id) return;
    getOrCreateViewerKey().then((viewerKey) => recordView(id, viewerKey, accessToken).catch(() => undefined));
    // Only track once per screen mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // 99acres-style: logged-in non-owner open registers interest + may notify the advertiser.
  useEffect(() => {
    if (!id || !accessToken || !listing || listing.isOwner) return;
    void recordListingInterest(accessToken, id).catch(() => undefined);
    // Once per listing+session mount — not on every refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, accessToken, listing?.isOwner]);

  async function onToggleFavourite() {
    if (!accessToken) {
      if (listing) guestHeart.toggle(listing);
      return;
    }
    const result = await toggleFavourite(accessToken, id);
    setIsFavourited(result.favourited);
    setLikeCount(result.likeCount);
  }

  // No BFF call here — see docs/plans/message-delete-and-lazy-conversation-creation.md, the
  // conversation is created atomically with the first message on the new-message screen itself.
  function onMessage() {
    if (!accessToken) {
      requireLogin({ onSuccess: () => onMessage() });
      return;
    }
    router.push(`/messages/new/${id}`);
  }

  /** No in-app purchase flow exists on mobile yet (no native Razorpay integration anywhere in
   * this app) — adding one is a real native-dependency addition needing a fresh EAS build, not
   * something to improvise here. The free-quota/existing-credit-balance path works fully
   * (plain API call); when neither applies, this points the user at buying credits on the web
   * app instead of a native checkout. See docs/plans/contact-reveal-credits.md. */
  async function onViewContact() {
    if (!accessToken) {
      requireLogin({ onSuccess: () => void onViewContact() });
      return;
    }
    setRevealPending(true);
    setRevealError(null);
    setInsufficientCredits(false);
    try {
      const contact = await revealContact(accessToken, id);
      setContactRevealed(true);
      setOwnerPhone(contact.ownerPhone);
      setOwnerEmail(contact.ownerEmail);
    } catch (e) {
      if (e instanceof BffError && e.status === 402) {
        setInsufficientCredits(true);
      } else {
        setRevealError(e instanceof Error ? e.message : "Failed to unlock contact");
      }
    } finally {
      setRevealPending(false);
    }
  }

  if (isLoading || !listing) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Trellis surface="body" />
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader title="Listing" onBack={goBack} />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.green} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Trellis surface="body" />
      <Stack.Screen options={{ headerShown: false }} />
      {/* Generic, not listing.title — the body already shows the full title (and lets it wrap,
          rather than truncating to an ellipsis in the header's narrower width alongside the back
          arrow), same reasoning as the message thread's header. */}
      <ScreenHeader
        title="Listing"
        onBack={goBack}
        right={
          <Pressable onPress={() => reportSheetRef.current?.present()} hitSlop={8} accessibilityLabel="Report this listing">
            <Icon name="flag" size={18} color={colors.muted} />
          </Pressable>
        }
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
        refreshControl={<RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            // tintColor is iOS-only and `colors` is the Android equivalent — set both, or the
            // Android spinner falls back to its stock blue. progressBackgroundColor keeps the
            // circle it sits in from staying light against a dark theme.
            tintColor={colors.green}
            colors={[colors.green]}
            progressBackgroundColor={colors.surface}
          />}
      >
      <ListingMediaGallery
        photosFull={listing.photosFull}
        videos={listing.videos}
        title={listing.title}
        tag={listing.tag}
        closedLabel={listing.status !== "active" ? STATUS_LABELS[listing.status] : null}
        imgColors={listing.imgColors}
        imgLabel={listing.imgLabel}
      />

      <View style={styles.priceRow}>
        <ListingPrice item={listing} fontSize={22} />
        {!!listing.priceQualifier && (
          <View style={[styles.qualifierChip, { backgroundColor: colors.surfaceAlt }]}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: colors.muted }}>{listing.priceQualifier}</Text>
          </View>
        )}
      </View>
      {/* Mirrors ListingDetailView.tsx's own note on web — pg/coworking's price=0 ("Contact for
        * price") is already rendered as that literal string by the BFF's toCardDto, but the
        * reason behind it needs spelling out so it doesn't just look like a missing price. */}
      {!!listing.annualRate && <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSoft, marginTop: 4 }}>{listing.annualRate}</Text>}
      {listing.priceOnRequest && !listing.ownerUnverified && (
        <Text style={{ fontSize: 13, color: colors.muted, marginTop: 4 }}>
          Plans and pricing vary — reach out to the owner for a quote.
        </Text>
      )}

      <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text, marginTop: 8 }}>{listing.title}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 }}>
        <Icon name="pin" size={12} color={colors.muted} />
        <Text style={{ fontSize: 13, color: colors.muted }}>
          {listing.area}, {listing.cityName}
          {listing.postedBy && ` · ${postedByLabel(listing.postedBy, listing.postedByAgency, listing.postedByReraVerified)}`}
        </Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Icon name="eye" size={12} color={colors.muted} />
          <Text style={{ fontSize: 11.5, color: colors.muted }}>{listing.viewCount} views</Text>
        </View>
      </View>

      {listing.description ? (
        <View style={{ marginTop: 16 }}>
          <ListingDescription text={listing.description} style={{ fontSize: 14, lineHeight: 21, color: colors.textSoft }} />
        </View>
      ) : null}

      {/* No chip row. It repeated the labelled details below it — a "3bhk" chip above
          "Bedrooms: 3", in the seller's spelling rather than the app's. The chips are for the
          browse cards, which render none of these sections. */}

      {listing.lat !== undefined && listing.lng !== undefined && (
        <View style={{ marginTop: 16 }}>
          <Pressable onPress={() => Linking.openURL(directionsUrl(listing.lat!, listing.lng!))}>
            <Image
              source={{ uri: staticMapUrl(listing.lat, listing.lng) }}
              style={[styles.mapPreview, { backgroundColor: colors.surfaceAlt }]}
              accessibilityLabel="Map preview — tap for directions"
            />
          </Pressable>
          <Pressable
            onPress={() => Linking.openURL(directionsUrl(listing.lat!, listing.lng!))}
            style={[styles.directionsButton, { borderColor: colors.border, backgroundColor: colors.surfaceAlt, marginTop: 8 }]}
          >
            <Icon name="compass" size={16} color={colors.green} />
            <Text style={{ fontSize: 13.5, fontWeight: "700", color: colors.green }}>Get directions</Text>
          </Pressable>
        </View>
      )}

      <View style={{ marginTop: 16 }}>
        <ListingAttributeSections
          category={listing.category}
          transactionType={listing.transactionType}
          attributes={listing.attributes}
        />
      </View>

      {listing.status !== "active" ? (
        <Text style={{ fontSize: 13, color: colors.muted, marginTop: 16 }}>
          This ad has been marked {STATUS_LABELS[listing.status]} and is no longer accepting responses.
        </Text>
      ) : (
        <>
          {/* Message/View Contact are hidden on your own ad — they'd start a conversation with
              yourself or reveal your own number, and offering that reads as the app not knowing
              whose listing it is. Favourite stays: harmless, and the like count is part of the
              page. All three share one compact icon+label style rather than a full-width text
              button, so the row stays legible without crowding the page. */}
          <View style={[styles.actionsRow, { marginTop: 16 }]}>
            <Pressable onPress={onToggleFavourite} style={[styles.actionButton, { borderColor: colors.border }]}>
              <Icon name="heart" size={18} filled={isFavourited} color={isFavourited ? "#c0554b" : colors.text} />
              <Text style={{ fontSize: 10, fontWeight: "700", color: colors.muted }}>{likeCount}</Text>
            </Pressable>
            {!listing.isOwner && !listing.ownerUnverified && (
              <Pressable onPress={onMessage} style={[styles.actionButton, { borderColor: colors.border }]}>
                <Icon name="message" size={18} color={colors.green} />
                <Text style={{ fontSize: 10, fontWeight: "700", color: colors.green }}>Message</Text>
              </Pressable>
            )}
            {!listing.isOwner && canViewContact && !contactRevealed && (
              <Pressable
                onPress={onViewContact}
                disabled={revealPending}
                style={[styles.actionButton, { borderColor: colors.green, opacity: revealPending ? 0.6 : 1 }]}
              >
                <Icon name="phone" size={18} color={colors.green} />
                <Text style={{ fontSize: 10, fontWeight: "700", color: colors.green }}>
                  {revealPending ? "Unlocking…" : "View Contact"}
                </Text>
              </Pressable>
            )}
          </View>
          {!listing.isOwner && listing.ownerUnverified && (
            <Text style={{ fontSize: 13, color: colors.muted, marginTop: 12 }}>
              {canViewContact
                ? "This business hasn’t claimed its listing on Bhavano yet, so it can’t be messaged here — but you can view its contact details below."
                : "The owner hasn’t verified this listing on Bhavano yet, so they can’t be contacted here."}
            </Text>
          )}
          {!listing.isOwner && !listing.ownerUnverified && !!accessToken && (
            <Text style={{ fontSize: 12, color: colors.muted, marginTop: 12 }}>
              The owner may be notified that you viewed this ad and can message you on Bhavano.
            </Text>
          )}
          {!listing.isOwner && !listing.ownerUnverified && !!accessToken && <ContactSharePrompt accessToken={accessToken} />}
          {revealError && <Text style={{ color: "#c0554b", fontSize: 13, marginTop: 8 }}>{revealError}</Text>}
          {insufficientCredits && (!market.paymentsEnabled || (Platform.OS !== "ios" && !mayPointToWebsiteToBuy(market, Platform.OS))) && (
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 8 }}>You&rsquo;ve used your free reveals.</Text>
          )}
          {market.paymentsEnabled && insufficientCredits && Platform.OS === "ios" && (
            // iOS sells credits through the App Store, and never points to the website to buy
            // them (App Review Guideline 3.1.1).
            <View style={{ marginTop: 8, gap: 8 }}>
              <Text style={{ color: colors.muted, fontSize: 13 }}>You&rsquo;ve used your free reveals.</Text>
              <Pressable
                onPress={() => setCreditsSheetOpen(true)}
                style={{ alignSelf: "flex-start", borderWidth: 1.5, borderColor: colors.green, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14 }}
              >
                <Text style={{ color: colors.green, fontWeight: "700", fontSize: 13 }}>Buy contact credits</Text>
              </Pressable>
            </View>
          )}
          {market.paymentsEnabled && insufficientCredits && mayPointToWebsiteToBuy(market, Platform.OS) && (
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 8 }}>
              You&rsquo;ve used your free reveals. Buy contact-reveal credits at bhavano.com to unlock more.
            </Text>
          )}
          {market.paymentsEnabled && Platform.OS === "ios" && (
            <IosCreditsSheet
              visible={creditsSheetOpen}
              onClose={() => setCreditsSheetOpen(false)}
              onPurchased={() => void onViewContact()}
            />
          )}

          {!listing.isOwner && contactRevealed && (ownerPhone || ownerEmail) && (
            <View style={[styles.contactBox, { borderColor: colors.border }]}>
              {ownerPhone && (
                <Text
                  onPress={() => void Linking.openURL(`tel:${ownerPhone}`).catch(() => undefined)}
                  style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 6 }}
                >
                  📞 {ownerPhone}
                </Text>
              )}
              {whatsAppHref && (
                <Text
                  onPress={() => void Linking.openURL(whatsAppHref).catch(() => undefined)}
                  style={{ fontSize: 13, fontWeight: "700", color: colors.green, marginBottom: ownerEmail ? 6 : 0 }}
                >
                  💬 WhatsApp the owner
                </Text>
              )}
              {ownerEmail && (
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>✉️ {ownerEmail}</Text>
              )}
            </View>
          )}
        </>
      )}
      </ScrollView>
      <ReportSheet
        ref={reportSheetRef}
        topic="listing_report"
        context={`Listing: ${listing.title}`}
        listingUrl={publicWebUrl(`/listings/${listing.id}`)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  priceRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 16 },
  qualifierChip: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 6 },
  mapPreview: { width: "100%", height: 160, borderRadius: 12 },
  directionsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
  },
  actionsRow: { flexDirection: "row", gap: 10 },
  actionButton: { flex: 1, borderWidth: 1.5, borderRadius: 8, paddingVertical: 12, alignItems: "center", justifyContent: "center", gap: 4 },
  contactBox: { borderWidth: 1.5, borderRadius: 10, padding: 12, marginTop: 8 },
});
