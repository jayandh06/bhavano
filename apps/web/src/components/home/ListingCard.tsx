"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { ListingCardDto } from "@bhavano/types";
import { postedByLabel } from "@bhavano/types/sellerType";
import { useRouter } from "next/navigation";
import { useAuthGate } from "./AuthGateProvider";
import { useBuyCredits } from "./BuyCreditsProvider";
import { toggleFavouriteAction, revealContactAction } from "@/app/actions/listings";
import { hasSessionAction } from "@/app/actions/auth";
import { buildListingPath } from "@/lib/listingPath";
import { toggleGuestSave, useGuestSaves } from "@/lib/guestSaves";
import { pushDataLayerEvent } from "@/lib/gtm";
import { Icon } from "./Icon";
import { ShareButton } from "./ShareButton";
import { GUEST_ENQUIRIES, GuestEnquiryDialog } from "./LazyGuestEnquiryDialog";
import { ListingPrice } from "./PriceWithWords";

/** How long each photo of a Featured card stays up while it cycles. It was 1.2 s, too quick to see what a photo shows; 2.5 s lets each one register. */
const PHOTO_CYCLE_MS = 2500;

/** The grid's card width, matching LISTING_GRID_CLASS: one column on a phone, two from sm, three
 * from lg, four from xl inside the 1280px container (~290px). Beside the browse filter rail it is
 * ~293px at xl and ~255px at 2xl; without the rail ~325px at 2xl (1440px container). 300px covers
 * all of them closely enough. Keep the two in step, or the LCP photo is downloaded at the wrong
 * size. */
const IMAGE_SIZES = "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 300px";
/** The same, for the phone list view (phase 6), where the photo is a 124px thumbnail. */
export const LIST_VIEW_IMAGE_SIZES = "(max-width: 639px) 124px, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 300px";

export function ListingCard({
  item,
  /** For a horizontal rail (FeaturedRail) where every card sits in the same row and an uneven
   * bottom edge — or, worse, a shorter neighbor making the row's height clip a taller card's own
   * Contact button — actually shows. The grid everywhere else leaves this off on purpose: rows
   * there aren't side by side in one view the way a rail's are, so natural, varying card heights
   * never look wrong the way they do here. */
  fixedHeight = false,
  /** For cards that are on screen at first paint: "preload" is the page's likely LCP image (it is
   * fetched at high priority from the HTML), "eager" just stops it waiting to be lazy-loaded. Every
   * other card keeps Next's default lazy loading. These cards also skip the fade-in: an image that
   * starts at opacity 0 isn't painted for LCP until the animation shows it. */
  imageLoading,
  /** The `sizes` of the card's photo: how wide the card really is. A rail of fixed-width cards
   * passes its own, or phones download a full-screen-wide photo for a 250px card — including the
   * page's LCP image. */
  imageSizes = IMAGE_SIZES,
}: {
  item: ListingCardDto;
  fixedHeight?: boolean;
  imageLoading?: "preload" | "eager";
  imageSizes?: string;
}) {
  const { requireLogin } = useAuthGate();
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const { buyCredits } = useBuyCredits();
  const router = useRouter();
  const [accountFavourited, setIsFavourited] = useState(item.isFavourited);
  const guestSaved = useGuestSaves().some((save) => save.id === item.id);
  const isFavourited = accountFavourited || guestSaved;
  const [likeCount, setLikeCount] = useState(item.likeCount);
  const [contactError, setContactError] = useState<string | null>(null);
  const href = buildListingPath(item);
  // Agency name left to the detail page — a card's location row has no room for it.
  const postedBy = item.fromPublicAd ? "Agent's public ad" : postedByLabel(item.postedBy);

  const [contactRevealed, setContactRevealed] = useState(item.contactRevealed);
  const [ownerPhone, setOwnerPhone] = useState(item.ownerPhone);
  const [ownerEmail, setOwnerEmail] = useState(item.ownerEmail);
  const [revealPending, setRevealPending] = useState(false);

  // A small, cheap benefit of being Featured, not a full swipeable carousel: cycling through
  // every photo would mean loading N images per boosted card up front, on a page that can show a
  // couple dozen cards at once — real risk to LCP on browse pages, which are this site's
  // SEO-critical routes. Two different gestures stand in for "I'm actually looking at this card"
  // depending on the device, each costing nothing for cards nobody is: hovering, for a device
  // with a real pointer (`(hover: hover)`, same idiom CategoryTabs.tsx already uses — a
  // tap-triggered synthetic hover on touch would fire the cycle right before navigating away, for
  // no benefit and a wasted request, which is why this guard still excludes touch from *this*
  // path specifically); the card actually being on screen, via IntersectionObserver, for a touch
  // device/mobile browser with no such gesture (see the effect below) — gated per-card either way,
  // never every Featured card on the page at once.
  const [hoverPhotoIndex, setHoverPhotoIndex] = useState(0);
  const hoverIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canCyclePhotos = item.isBoosted && item.photos.length > 1;
  const cardPhotoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (hoverIntervalRef.current) clearInterval(hoverIntervalRef.current);
    };
  }, []);

  const startCycle = useCallback(() => {
    if (hoverIntervalRef.current) return;
    hoverIntervalRef.current = setInterval(() => {
      setHoverPhotoIndex((i) => (i + 1) % item.photos.length);
    }, PHOTO_CYCLE_MS);
  }, [item.photos.length]);

  const stopCycle = useCallback(() => {
    if (hoverIntervalRef.current) {
      clearInterval(hoverIntervalRef.current);
      hoverIntervalRef.current = null;
    }
    setHoverPhotoIndex(0);
  }, []);

  function startPhotoCycle() {
    if (!canCyclePhotos) return;
    if (typeof window === "undefined" || !window.matchMedia("(hover: hover)").matches) return;
    startCycle();
  }

  // Touch/mobile-browser equivalent of hovering above — a real pointer device gets the cycle from
  // mouseenter; a device with no true hover (phones, most tablets) has no equivalent gesture that
  // means "genuinely looking at this one," so it gets the cycle instead from the card actually
  // being on screen, via IntersectionObserver — scoped per-card, so only the Featured cards
  // actually in view tick, not every Featured card on the page at once (the same LCP/wasted-
  // request concern the comment above already explains, just solved differently for touch).
  // `(hover: hover)` skips this path entirely on a device that already gets it from hovering.
  useEffect(() => {
    if (!canCyclePhotos) return;
    if (typeof window === "undefined" || window.matchMedia("(hover: hover)").matches) return;
    const el = cardPhotoRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) startCycle();
        else stopCycle();
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      stopCycle();
    };
  }, [canCyclePhotos, startCycle, stopCycle]);

  // Logged out, the heart saves on this device (GuestSavesToast then offers a login that moves it
  // to the account) instead of stopping the visitor at a login dialog.
  async function onToggleFavourite(e: React.MouseEvent) {
    e.preventDefault();
    const result = await toggleFavouriteAction(item.id);
    if (result.requiresLogin) {
      toggleGuestSave(item);
      return;
    }
    setIsFavourited(result.favourited);
    setLikeCount(result.likeCount);
  }

  // Whether login is needed is the server's answer, not a guess from client state: an expired
  // session cookie still looks "logged in" to the client, so this asks the server via
  // hasSessionAction rather than trusting anything held here. `onSuccess` resumes the same call
  // once login completes, so the user isn't left having to tap the button a second time.
  async function onMessage(e: React.MouseEvent) {
    e.preventDefault();
    const signedIn = await hasSessionAction();
    if (!signedIn) {
      if (GUEST_ENQUIRIES) setEnquiryOpen(true);
      else requireLogin({ onSuccess: () => void onMessage(e) });
      return;
    }
    pushDataLayerEvent("contact_owner", { listingId: item.id });
    router.push(`/messages/new/${item.id}`);
  }

  async function onViewContact(e?: React.MouseEvent) {
    e?.preventDefault();
    setRevealPending(true);
    setContactError(null);
    const result = await revealContactAction(item.id);
    setRevealPending(false);

    if (result.requiresLogin) {
      requireLogin({ onSuccess: () => void onViewContact() });
      return;
    }
    if (result.insufficientCredits) {
      buyCredits({
        listingId: item.id,
        creditPackSize: item.creditPackSize,
        creditPackPriceRupees: item.creditPackPriceRupees,
        // The webhook grants the credit batch, not the checkout callback — wait a beat, then
        // retry the reveal, which should now succeed.
        onPurchased: () => setTimeout(() => void onViewContact(), 4000),
      });
      return;
    }
    if ("error" in result) {
      setContactError(result.error);
      return;
    }
    setContactRevealed(true);
    setOwnerPhone(result.contact.ownerPhone);
    setOwnerEmail(result.contact.ownerEmail);
    pushDataLayerEvent("contact_reveal", { listingId: item.id });
  }

  return (
    // sm:hover rather than plain hover: below that breakpoint is where touch-primary devices
    // live, and :hover there does not mean "the pointer is over this" the way it does with a
    // mouse — it means "this was the last thing tapped," which reads as the card staying stuck
    // highlighted rather than as an effect at all. Same shadow token the dropdown menus already
    // use, not a new one, so an elevated card matches what "elevated" already looks like
    // elsewhere in the app. Border and shadow only, no scale/translate: the grid's columns sit
    // close together, and a card that grows or shifts on hover jostles its neighbours' edges.
    // A faint resting shadow (border alone read flat against the page's own near-white bg) plus
    // a lighter border, since the two together at full strength double up on the same job.
    // `group` drives the photo zoom below. The focus ring is on the card, not on each link: the
    // photo link is an overlay clipped by the card's overflow-hidden, so its own outline was cut
    // off, and a keyboard user tabbing through a grid needs to see which card they are on.
    // `has-[:focus-visible]` rather than focus-within, so a mouse click does not leave a ring.
    // The data-card* attributes are hooks for the phone list view (globals.css, phase 6), which
    // lays this same markup out as a row: thumbnail left, body right.
    <div
      data-card
      data-listing-id={item.id}
      className={`group bg-surface rounded-2xl overflow-hidden flex flex-col ${imageLoading ? "" : "animate-[fadein_0.4s_ease_both]"} transition-[box-shadow,border-color] duration-200 sm:hover:shadow-raised has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-green has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-bg ${fixedHeight ? "h-full" : ""} ${
        // Featured cards win attention at rest, not only on hover like every other card —
        // the gold badge alone is easy to miss in a dense grid; a matching border/glow carries
        // the same signal across the whole card. See docs/plans/homepage-category-mix-and-boost-page-cap.md.
        item.isBoosted
          ? "border-[1.5px] border-gold/70 shadow-featured sm:hover:border-gold"
          : "border border-border/70 shadow-card sm:hover:border-green/40"
      }`}
      // On the whole card, not just the photo — a visitor's mouse is just as often over the
      // price/title/buttons below as over the photo itself, and all of that still reads as
      // "looking at this card." cardPhotoRef (IntersectionObserver's target, for touch) stays on
      // the photo div below; only the hover trigger itself moves up.
      onMouseEnter={startPhotoCycle}
      onMouseLeave={stopCycle}
    >
      <div
        ref={cardPhotoRef}
        data-card-photo
        // One shape everywhere (grid, rail, favourites): the box's height comes from its width, so
        // it is reserved before the photo loads and nothing below it moves. Was a fixed 200px,
        // which cropped a full-width phone card to a letterbox and a 250px rail card to nearly square.
        className="relative aspect-[4/3] overflow-hidden"
        // Dynamic per-listing placeholder gradient stays inline — it's data, not a static style.
        style={
          item.photos[0]
            ? undefined
            : {
                background: `repeating-linear-gradient(135deg, ${item.imgColors[0]}, ${item.imgColors[0]} 14px, ${item.imgColors[1]} 14px, ${item.imgColors[1]} 28px)`,
              }
        }
      >
        {item.photos[0] && (
          <Image
            src={item.photos[hoverPhotoIndex] ?? item.photos[0]}
            alt={item.title}
            fill
            sizes={imageSizes}
            quality={60}
            // A slight zoom on hover, transform only (no layout change, so the neighbouring cards
            // stay put, which is why the card itself does not lift). `hover:` only applies on a
            // device that can hover, and reduced-motion users get none.
            className="object-cover transition-transform duration-300 ease-out motion-safe:sm:group-hover:scale-[1.03]"
            preload={imageLoading === "preload"}
            fetchPriority={imageLoading === "preload" ? "high" : undefined}
            loading={imageLoading === "eager" ? "eager" : undefined}
          />
        )}
        {/* The resting hint that there's more than one photo, on every device — including the
          * moment before a touch device's own cycle has started (not yet scrolled into the 60%
          * threshold above). Static — a dot-per-photo indicator that tracked hoverPhotoIndex
          * would be reaching back toward carousel territory for a benefit most visitors, hovering
          * or not, wouldn't be looking at the card continuously enough to even see change. */}
        {canCyclePhotos && (
          <span className="absolute bottom-2.5 right-2.5 flex items-center gap-1 bg-[#00000099] text-white text-[11px] font-bold px-2 py-1 rounded-md pointer-events-none">
            <Icon name="camera" /> {item.photos.length}
          </span>
        )}
        {/* TEMP(auth-gate): viewing listing details is open without login for now. */}
        {/* prefetch={false} — the whole card is one link repeated twice (photo + body), and a
          * results grid puts a dozen or more of these in the viewport at once. Next would
          * prefetch every one, and a listing page is fully dynamic: every BFF fetch in this app
          * is cache: "no-store", so each prefetch is a real server render plus real Postgres
          * queries for a page nobody opened. Cheap to give up here specifically, since these
          * open in a new tab (target="_blank"), which Next's router doesn't handle anyway — the
          * prefetched payload can't be used to make the navigation instant. Same reasoning
          * recorded in 9119370 for refusing Chrome's prefetch proxy outright. */}
        <Link href={href} prefetch={false} target="_blank" rel="noopener noreferrer" className="absolute inset-0 flex items-center justify-center">
          {!item.photos[0] && (
            <span className="font-mono text-[11px] tracking-[0.04em] text-[#ffffffcc] bg-[#00000030] px-2.5 py-[5px] rounded-md">
              {item.imgLabel}
            </span>
          )}
          {/* This link is an empty overlay on top of the photo, so with a photo it had no text at
            * all — a crawler (and a screen reader) saw a link to a listing with nothing to say what
            * it was. The title, hidden visually, is its anchor text; the photo's own alt text sits
            * beside it, not inside it. */}
          <span className="sr-only">{item.title}</span>
        </Link>
        <div data-card-badges className="absolute top-3 left-3 flex gap-1.5 pointer-events-none">
          <span className="bg-green text-on-green text-2xs font-bold px-2.5 py-1 rounded-full">{item.tag}</span>
          {item.isBoosted && (
            <span className="bg-gold text-on-gold text-2xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1"><Icon name="featured" filled /> Featured</span>
          )}
          {item.isBoosted && item.quickResponder && (
            <span className="bg-surface text-green text-2xs font-bold px-2.5 py-1 rounded-full" title="This owner usually replies within an hour">Quick responder</span>
          )}
        </div>
        {/* Share sits here rather than in the bottom action row so it's visible on your own
          * listing too, unlike Message/Contact below — a seller sharing their own ad is a real
          * use case those two aren't. Same fixed near-white circle as the favourite button, for
          * the same reason: this overlay sits on a photo, not a themed surface, so its icon color
          * has to be fixed too or it vanishes into the circle in dark mode. */}
        <div className="absolute top-2.5 right-2.5 flex gap-2 z-[1]">
          <ShareButton
            path={href}
            title={item.title}
            listingId={item.id}
            isOwner={item.isOwner}
            referralCode={item.viewerReferralCode}
            className="flex items-center justify-center w-8 h-8 rounded-full bg-[#ffffffee] border-none cursor-pointer text-[15px] text-[#3a3a3a]"
          />
          <button
            onClick={onToggleFavourite}
            aria-label={isFavourited ? "Remove from favourites" : "Save to favourites"}
            aria-pressed={isFavourited}
            className={`w-8 h-8 rounded-full bg-[#ffffffee] border-none cursor-pointer text-[15px] ${
              isFavourited ? "text-[#c0554b]" : "text-[#3a3a3a]"
            }`}
          >
            <Icon name="heart" filled={isFavourited} />
          </button>
        </div>
      </div>

      {/* Compact body (docs/plans/responsive-layout-space-use.md, phase 1): tighter padding and
        * gaps, a two-line title, one line each for place and facts, so more listings fit a screen. */}
      <div data-card-body className="p-3.5 sm:p-4 flex flex-col gap-2 flex-1">
        {/* TEMP(auth-gate): viewing listing details is open without login for now. */}
        {/* prefetch={false}: see the note on the photo link above — same href, same reasoning. */}
        <Link href={href} prefetch={false} target="_blank" rel="noopener noreferrer" className="flex flex-col gap-1.5 text-inherit">
          <div className="flex justify-between items-start gap-2.5">
            <div className="font-lora text-xl font-bold text-green">
              <ListingPrice item={item} compact />
            </div>
            {item.priceQualifier && (
              <div className="text-xs font-bold text-muted bg-surface-alt px-2.5 py-1 rounded-full whitespace-nowrap">
                {item.priceQualifier}
              </div>
            )}
          </div>
          {/* Clamped everywhere now, not only in the rail: a third or fourth line of title made
            * cards in one row uneven and pushed the facts down. The full title is still in the
            * HTML (and in the photo link's sr-only text and alt). */}
          <div className="text-[15px] font-bold text-text leading-[1.35] line-clamp-2" title={item.title}>
            {item.title}
          </div>
          <div className="text-[13px] text-muted flex items-center gap-[5px] min-w-0">
            {/* The listing's own city, not the one being browsed. The all-cities views passed
              * "India" as a stand-in heading word, so every card read "Koramangala, India" — and
              * the app passed an empty string, giving "Koramangala, ". A card states where the
              * place is; that is never a property of the page it happens to appear on. */}
            <Icon name="pin" />
            <span className="truncate">{item.area}, {item.cityName}</span>
            {postedBy && <span className="ml-auto pl-1 text-[12px] font-semibold text-text-soft whitespace-nowrap">{postedBy}</span>}
          </div>
          <div className="flex gap-3 text-[13px] text-text-soft font-semibold overflow-hidden whitespace-nowrap">
            {item.specs.map((spec) => (
              <span key={spec}>{spec}</span>
            ))}
          </div>
        </Link>
        {/* Views/likes and the contact actions share one row rather than stacking — the counts
          * sat above full-width buttons before, which cost the card an extra line. Owner's own
          * card still shows the counts here; the buttons just aren't part of the row for it.
          * No breakpoint prefixes in this block on purpose — one layout on a phone-width card
          * and a desktop grid card alike, not buttons that only appear past some screen size. */}
        {/* flex-wrap: on a ~290px four-column card a revealed phone number can be wider than the
          * room beside the counts; it drops to its own line instead of being clipped. */}
        <div className={`flex flex-wrap items-center justify-between gap-2 ${fixedHeight ? "mt-auto pt-1" : "mt-auto"}`}>
          <div data-card-counts className="flex gap-3 text-[11.5px] text-muted shrink-0">
            <span className="flex items-center gap-1"><Icon name="eye" /> {item.viewCount}</span>
            <span className="flex items-center gap-1"><Icon name="heart" /> {likeCount}</span>
          </div>
          {/* Hidden on your own listing — the same reason as on the detail page, and more
            * visible here since a seller scrolling their own city sees the card among everyone
            * else's. Message and Contact are gated independently (ownerUnverified vs
            * contactUnavailable) — an unclaimed listing with a scraped phone/email on file still
            * offers Contact, just not Message. See ListingDetailActions' matching split. */}
          {!item.isOwner && item.contactUnavailable && (
            <span className="text-[11.5px] text-muted whitespace-nowrap">Owner not verified yet</span>
          )}
          {!item.isOwner && (!item.ownerUnverified || !item.contactUnavailable) && (
            <div className="flex gap-1.5">
              {!item.ownerUnverified && (
                <button
                  onClick={onMessage}
                  aria-label={fixedHeight ? "Message" : undefined}
                  className="flex items-center gap-1 bg-green/10 text-green border-none rounded-lg px-2.5 py-1.5 text-[12px] font-bold cursor-pointer whitespace-nowrap"
                >
                  <Icon name="message" />
                  {/* The rail's cards are narrow enough (250px on a phone browser) that "Message" +
                    * "Contact" (worse once revealed: an actual phone number) as text overflowed the
                    * card width and got clipped by its own overflow-hidden — icon-only here, same
                    * fix the grid's own wider cards never needed. */}
                  {!fixedHeight && "Message"}
                </button>
              )}
              {!item.contactUnavailable &&
                (contactRevealed ? (
                  (ownerPhone || ownerEmail) && (
                    <a
                      href={ownerPhone ? `tel:${ownerPhone}` : `mailto:${ownerEmail}`}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={fixedHeight ? (ownerPhone ?? "Email") : undefined}
                      className="flex items-center gap-1 bg-green text-on-green border-none rounded-lg px-2.5 py-1.5 text-[12px] font-bold whitespace-nowrap no-underline"
                    >
                      <Icon name={ownerPhone ? "phone" : "message"} /> {!fixedHeight && (ownerPhone ?? "Email")}
                    </a>
                  )
                ) : (
                  <button
                    onClick={onViewContact}
                    disabled={revealPending}
                    aria-label={fixedHeight ? (revealPending ? "Unlocking…" : "Contact") : undefined}
                    className="flex items-center gap-1 bg-green text-on-green border-none rounded-lg px-2.5 py-1.5 text-[12px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    <Icon name="phone" />
                    {!fixedHeight && (revealPending ? "Unlocking…" : "Contact")}
                  </button>
                ))}
            </div>
          )}
        </div>
        {contactError && <p className="text-danger text-[12px] mt-1.5">{contactError}</p>}
        {enquiryOpen && (
          <GuestEnquiryDialog
            listingId={item.id}
            listingTitle={item.title}
            askMoveIn={item.transactionType === "rent"}
            onClose={() => setEnquiryOpen(false)}
            onSignIn={() => {
              setEnquiryOpen(false);
              requireLogin({ onSuccess: () => router.push(`/messages/new/${item.id}`) });
            }}
          />
        )}
      </div>
    </div>
  );
}
