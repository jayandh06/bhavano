import { useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, Share, StyleSheet, Text, View, Linking } from "react-native";
import { useRouter } from "expo-router";
import type { ListingCardDto } from "@bhavano/types";
import { listingPriceText } from "@bhavano/types/priceWords";
import { postedByLabel } from "@bhavano/types/sellerType";
import { useAppTheme } from "../../theme/ThemeContext";
import { useHomeSheets } from "../../context/HomeSheetsProvider";
import { BffError, recordShareTap, revealContact, toggleFavourite } from "../../lib/bffClient";
import { sharedWebUrl } from "../../lib/appWebUrl";
import { getAnalyticsSessionId } from "../../lib/analyticsSession";
import { useGuestSaveHeart } from "../../lib/useGuestSaveHeart";
import { Icon } from "../Icon";
import { ListingPrice } from "./PriceWithWords";
import { PHOTO_CYCLE_MS } from "../../lib/photoCycle";
import { useMarket } from "../../lib/market";
import { mayPointToWebsiteToBuy } from "../../lib/storeSale";

export function ListingCard({
  item,
  /** Mirrors web ListingCard.tsx's hover-cycle, touch's equivalent: there's no mouse to hover
   * here either, so the parent list reports actual on-screen visibility instead (FlatList's
   * `onViewableItemsChanged`) — same reasoning as web's IntersectionObserver path: only a
   * Featured card someone is actually scrolled to should tick, never every Featured card in the
   * list at once. Defaults to false, not true — a screen that doesn't wire up viewability (no
   * FlatList, or one that hasn't been updated yet) gets no cycling rather than cycling for every
   * rendered card unconditionally, which is the one thing this is specifically guarding against. */
  isVisible = false,
}: {
  item: ListingCardDto;
  isVisible?: boolean;
}) {
  const { colors } = useAppTheme();
  const market = useMarket();
  const { requireLogin, accessToken, userId } = useHomeSheets();
  const router = useRouter();
  const [accountFavourited, setIsFavourited] = useState(item.isFavourited);
  const guestHeart = useGuestSaveHeart(item.id);
  const isFavourited = accountFavourited || guestHeart.guestSaved;
  const [likeCount, setLikeCount] = useState(item.likeCount);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactRevealed, setContactRevealed] = useState(item.contactRevealed);
  const [ownerPhone, setOwnerPhone] = useState(item.ownerPhone);
  const [ownerEmail, setOwnerEmail] = useState(item.ownerEmail);
  const [revealPending, setRevealPending] = useState(false);

  // Same "cheap benefit of being Featured, not a full carousel" reasoning as web's
  // ListingCard.tsx: cycling every photo for every Featured card up front would mean loading N
  // images per card on a list that renders many at once — real cost for cards nobody's actually
  // scrolled to. isVisible (see above) is what keeps this to only the cards currently on screen.
  const [photoIndex, setPhotoIndex] = useState(0);
  const canCyclePhotos = item.isBoosted && item.photos.length > 1;
  useEffect(() => {
    if (!canCyclePhotos || !isVisible) {
      setPhotoIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setPhotoIndex((i) => (i + 1) % item.photos.length);
    }, PHOTO_CYCLE_MS);
    return () => clearInterval(interval);
  }, [canCyclePhotos, isVisible, item.photos.length]);

  // TEMP(auth-gate): viewing listing details is open without login for now.
  const openDetail = () => router.push(`/listing/${item.id}`);
  const postedBy = postedByLabel(item.postedBy);

  // A public URL without `app=1` (see publicWebUrl's own doc comment for why not appWebUrl) —
  // `/listings/{id}` redirects to the real canonical page (see apps/web/src/app/listings/[id]/
  // page.tsx), so a recipient with no app installed still lands on a real, working listing page.
  // `message` carries the URL as text on both platforms — Share's own dedicated `url` field is
  // iOS-only, so Android would otherwise get a share sheet with no link in it at all.
  async function onShare() {
    const url = item.isOwner
      ? sharedWebUrl(`/listings/${item.id}`, "owner_share", userId)
      : sharedWebUrl(`/listings/${item.id}`, "listing_share");
    try {
      await Share.share({ message: `${item.title} — ${listingPriceText(item, "compact")}\n${url}`, url, title: item.title });
      if (item.isOwner && accessToken) {
        void recordShareTap(accessToken, getAnalyticsSessionId(), item.id, "share_sheet").catch(() => undefined);
      }
    } catch {
      // Share.share() resolves normally on a plain dismiss — this only catches the share sheet
      // itself genuinely failing to open, which has nothing to recover from or show an error for.
    }
  }

  async function onToggleFavourite() {
    if (!accessToken) {
      guestHeart.toggle(item);
      return;
    }
    const result = await toggleFavourite(accessToken, item.id);
    setIsFavourited(result.favourited);
    setLikeCount(result.likeCount);
  }

  // Opens the new-message screen for this listing — the same thing the detail screen's button
  // does. No BFF call here: the conversation is created atomically with the first message (see
  // docs/plans/message-delete-and-lazy-conversation-creation.md), not by this tap. `onSuccess`
  // resumes this same call once login completes, so the user lands straight there instead of
  // having to tap Message a second time.
  function onMessage() {
    if (!accessToken) {
      requireLogin({ onSuccess: () => onMessage() });
      return;
    }
    router.push(`/messages/new/${item.id}`);
  }

  // No in-app purchase flow on mobile (see docs/plans/contact-reveal-credits.md) — the
  // free-quota/existing-credit-balance path works fully; when neither applies, this points the
  // user at buying credits on the web app instead of a native checkout.
  async function onViewContact() {
    if (!accessToken) {
      requireLogin({ onSuccess: () => void onViewContact() });
      return;
    }
    setRevealPending(true);
    setContactError(null);
    try {
      const contact = await revealContact(accessToken, item.id);
      setContactRevealed(true);
      setOwnerPhone(contact.ownerPhone);
      setOwnerEmail(contact.ownerEmail);
    } catch (e) {
      if (e instanceof BffError && e.status === 402) {
        setContactError(
          market.paymentsEnabled && mayPointToWebsiteToBuy(market, Platform.OS)
            ? "You've used your free reveals. Buy contact-reveal credits at bhavano.com to unlock more."
            : "You've used your free reveals.",
        );
      } else {
        setContactError(e instanceof Error ? e.message : "Failed to unlock contact");
      }
    } finally {
      setRevealPending(false);
    }
  }

  return (
    <Pressable
      onPress={openDetail}
      style={[
        styles.card,
        { backgroundColor: colors.surface },
        // Matches web ListingCard.tsx's resting-state gold border — "wins attention at rest, not
        // only on tap," same reasoning, since there's no hover state here to fall back on either.
        item.isBoosted ? { borderColor: colors.gold, borderWidth: 1.5 } : { borderColor: colors.border, borderWidth: 1 },
      ]}
    >
      <View
        style={[
          styles.imageArea,
          { backgroundColor: item.imgColors[0] },
        ]}
      >
        <View style={[styles.imageOverlayA, { backgroundColor: item.imgColors[1] }]} />
        {item.photos[0] ? (
          <Image source={{ uri: item.photos[photoIndex] ?? item.photos[0] }} style={StyleSheet.absoluteFill} />
        ) : (
          <Text style={styles.imageCaption}>{item.imgLabel}</Text>
        )}
        <View style={styles.tagRow}>
          <View style={[styles.tag, { backgroundColor: colors.green }]}>
            <Text style={{ color: colors.onGreen, fontSize: 10, fontWeight: "700" }}>{item.tag}</Text>
          </View>
          {item.isBoosted && (
            <View style={[styles.tag, styles.featuredTag, { backgroundColor: colors.gold }]}>
              <Icon name="featured" size={11} color="#3a2e0f" filled />
              <Text style={{ color: "#3a2e0f", fontSize: 10, fontWeight: "700" }}>Featured</Text>
            </View>
          )}
          {item.isBoosted && item.quickResponder && (
            <View style={[styles.tag, { backgroundColor: colors.surface }]}>
              <Text style={{ color: colors.green, fontSize: 10, fontWeight: "700" }}>Quick responder</Text>
            </View>
          )}
        </View>
        {/* Same resting hint as web's camera-count badge — there's more than one photo, whether
          * or not this card happens to be cycling right now. */}
        {canCyclePhotos && (
          <View style={styles.photoCountBadge}>
            <Icon name="camera" size={11} color="#fff" />
            <Text style={{ color: "#fff", fontSize: 10.5, fontWeight: "700" }}>{item.photos.length}</Text>
          </View>
        )}
        {/* Sits here rather than the actions row below so it's visible on your own listing too,
          * unlike Message/Contact there — sharing your own ad is a real use case those aren't. */}
        <Pressable onPress={onShare} style={styles.shareButton}>
          <Icon name="share" size={14} color="#000" />
        </Pressable>
        <Pressable onPress={onToggleFavourite} style={styles.heartButton}>
          <Icon name="heart" size={14} filled={isFavourited} color={isFavourited ? "#c0554b" : "#000"} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <View style={styles.priceRow}>
          <ListingPrice item={item} fontSize={17} compact />
          {!!item.priceQualifier && (
            <View style={[styles.qualifierChip, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={{ fontSize: 10.5, fontWeight: "700", color: colors.muted }}>{item.priceQualifier}</Text>
            </View>
          )}
        </View>
        <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>{item.title}</Text>
        {/* The listing's own city, not the one being browsed. The home screen passed the selected
            city, which is an empty string while browsing all cities — so every card read
            "Koramangala, " with a dangling comma. */}
        <View style={styles.metaRow}>
          <Icon name="pin" size={11} color={colors.muted} />
          <Text style={{ fontSize: 12, color: colors.muted, flexShrink: 1 }} numberOfLines={1}>
            {item.area}, {item.cityName}
          </Text>
          {postedBy && (
            <Text style={{ marginLeft: "auto", fontSize: 11.5, fontWeight: "600", color: colors.textSoft }}>{postedBy}</Text>
          )}
        </View>
        <View style={styles.specsRow}>
          {item.specs.map((spec) => (
            <Text key={spec} style={{ fontSize: 11.5, fontWeight: "600", color: colors.textSoft }}>
              {spec}
            </Text>
          ))}
        </View>
        {/* Counts and the contact actions share one row rather than stacking, matching the web
          * card — the counts sat above full-width buttons before, costing an extra line. Owner's
          * own card still shows the counts here; the buttons just aren't part of the row for it
          * (see ListingDetailView's isOwner gate for the reason). */}
        <View style={styles.actionsRow}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={styles.metaRow}>
              <Icon name="eye" size={12} color={colors.muted} />
              <Text style={{ fontSize: 11, color: colors.muted }}>{item.viewCount}</Text>
            </View>
            <View style={styles.metaRow}>
              <Icon name="heart" size={12} filled color={colors.muted} />
              <Text style={{ fontSize: 11, color: colors.muted }}>{likeCount}</Text>
            </View>
          </View>
          {/* Message and Contact are gated independently (ownerUnverified vs
            * contactUnavailable) — an unclaimed listing with a scraped phone/email on file still
            * offers Contact, just not Message. Mirrors web ListingCard.tsx's matching split. */}
          {!item.isOwner && item.contactUnavailable && (
            <Text style={{ fontSize: 11, color: colors.muted }}>Owner not verified yet</Text>
          )}
          {!item.isOwner && (!item.ownerUnverified || !item.contactUnavailable) && (
            <View style={{ flexDirection: "row", gap: 6 }}>
              {/* Light green rather than filled: sharing a row with the counts, a solid button the
                  same weight as before would visually shout over them. */}
              {!item.ownerUnverified && (
                <Pressable onPress={onMessage} style={[styles.contactButton, { backgroundColor: `${colors.green}1a` }]}>
                  <Icon name="message" size={12} color={colors.green} />
                  <Text style={{ color: colors.green, fontWeight: "700", fontSize: 12 }}>Message</Text>
                </Pressable>
              )}
              {!item.contactUnavailable &&
                (contactRevealed && (ownerPhone || ownerEmail) ? (
                  <Pressable
                    onPress={() => void Linking.openURL(ownerPhone ? `tel:${ownerPhone}` : `mailto:${ownerEmail}`).catch(() => undefined)}
                    style={[styles.contactButton, { backgroundColor: colors.green }]}
                  >
                    <Icon name={ownerPhone ? "phone" : "message"} size={12} color={colors.onGreen} />
                    <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 12 }}>{ownerPhone ?? "Email"}</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={onViewContact}
                    disabled={revealPending}
                    style={[styles.contactButton, { backgroundColor: colors.green, opacity: revealPending ? 0.6 : 1 }]}
                  >
                    <Icon name="phone" size={12} color={colors.onGreen} />
                    <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 12 }}>
                      {revealPending ? "Unlocking…" : "Contact"}
                    </Text>
                  </Pressable>
                ))}
            </View>
          )}
        </View>
        {contactError ? (
          <Text style={{ color: "#c0554b", fontSize: 12, marginTop: 6 }}>{contactError}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, overflow: "hidden" },
  // aspectRatio (not a fixed height) so the image scales proportionally at whatever card width
  // results from the grid's column count — a hardcoded height would look squashed at the
  // narrower width a 2-column (tablet) card ends up with (see mobile-filters-and-sort.md).
  imageArea: { aspectRatio: 4 / 3, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  imageOverlayA: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.5 },
  imageCaption: {
    fontSize: 10,
    color: "#ffffffcc",
    backgroundColor: "#00000030",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 5,
  },
  tagRow: { position: "absolute", top: 10, left: 10, flexDirection: "row", gap: 6 },
  tag: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 5 },
  featuredTag: { flexDirection: "row", alignItems: "center", gap: 3 },
  photoCountBadge: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#00000099",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  heartButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#ffffffee",
    alignItems: "center",
    justifyContent: "center",
  },
  // Same 28px circle, same fixed near-white background as heartButton — this sits on a photo,
  // not a themed surface, so a theme-aware color would vanish into it in dark mode just the
  // same way. 8 (heartButton's own right inset) + 28 (its width) + 8 (gap) = 44.
  shareButton: {
    position: "absolute",
    top: 8,
    right: 44,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#ffffffee",
    alignItems: "center",
    justifyContent: "center",
  },
  body: { padding: 14, gap: 8 },
  priceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  qualifierChip: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 5 },
  specsRow: { flexDirection: "row", gap: 10 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  actionsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 4 },
  contactButton: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 10 },
});
