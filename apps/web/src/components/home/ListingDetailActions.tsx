"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthGate } from "./AuthGateProvider";
import { useBuyCredits } from "./BuyCreditsProvider";
import { ContactShareNotice } from "./ContactShareNotice";
import { toggleFavouriteAction, revealContactAction } from "@/app/actions/listings";
import { hasSessionAction } from "@/app/actions/auth";
import { pushDataLayerEvent } from "@/lib/gtm";
import type { ListingCardDto } from "@bhavano/types";
import { ownerEnquiryText, whatsAppChatUrl } from "@bhavano/types/whatsapp";
import { toggleGuestSave, useGuestSaves } from "@/lib/guestSaves";
import { Icon } from "./Icon";
import { GUEST_ENQUIRIES, GuestEnquiryDialog } from "./LazyGuestEnquiryDialog";
import { CallbackRequestDialog } from "./LazyCallbackRequestDialog";
import { reportCallback } from "@/lib/callbackTrail";
import type { CallbackKind } from "@bhavano/types/callbackRequest";
import { spell } from "@/lib/marketCopy";
import { buildMarket } from "@/lib/marketRobots";

export function ListingDetailActions({
  listingId,
  listingTitle,
  guestSave,
  initialIsFavourited,
  initialLikeCount,
  isOwner,
  ownerUnverified,
  contactUnavailable,
  fromPublicAd,
  askMoveIn,
  callbackKind,
  similarHref,
  isLoggedIn,
  initialContactRevealed,
  initialOwnerPhone,
  initialOwnerEmail,
  revealMethod,
  creditPackSize,
  creditPackPriceRupees,
  barPrice,
  barPriceQualifier,
}: {
  listingId: string;
  /** Pre-fills the WhatsApp message once contact is revealed. */
  listingTitle: string;
  /** What a logged-out save stores on the device (toGuestSave of this listing). */
  guestSave: ListingCardDto;
  initialIsFavourited: boolean;
  initialLikeCount: number;
  /** The poster's own view. Contact is hidden — it would start a conversation with yourself,
   * and offering it reads as the page not knowing whose ad it is. Favourite stays: an owner
   * bookmarking their own listing is harmless and the like count is part of how the page reads. */
  isOwner: boolean;
  /** Unclaimed scraped listing — see ListingCardDto.ownerUnverified. */
  ownerUnverified: boolean;
  /** True only when there's truly nothing to reveal — see ListingCardDto.contactUnavailable.
   * Independent of ownerUnverified: an unclaimed listing can still have a real scraped phone/
   * email to show, in which case this stays false even though ownerUnverified is true. */
  contactUnavailable: boolean;
  /** US: added from an agent's public ad (ListingCardDto.fromPublicAd). */
  fromPublicAd?: boolean;
  /** A rental, so an enquiry without an account asks for the move-in date. */
  askMoveIn: boolean;
  /** India: this ad offers "Request a callback" (Admin -> Settings -> Callback requests), and which questions it asks. Null hides it. */
  callbackKind: CallbackKind | null;
  /** Where to send a visitor when nobody can be contacted about this one: the city's page. */
  similarHref: string;
  /** Logged-in non-owners get a short disclosure that viewing notifies the advertiser. */
  isLoggedIn: boolean;
  initialContactRevealed: boolean;
  initialOwnerPhone: string | null;
  initialOwnerEmail: string | null;
  /** Only meaningful when not yet revealed — what clicking "View Contact" will do. Undefined for
   * an anonymous viewer (not logged in yet), who gets the login gate first regardless. */
  revealMethod?: "free" | "credit" | "insufficient";
  creditPackSize?: number;
  creditPackPriceRupees?: number;
  /** The compact price shown at the left of the pinned bottom bar (below lg). */
  barPrice?: ReactNode;
  /** "/month", "negotiable": without it a rent reads as a sale price in the bar. */
  barPriceQualifier?: string | null;
}) {
  const { requireLogin } = useAuthGate();
  const { buyCredits } = useBuyCredits();
  const router = useRouter();
  const [accountFavourited, setIsFavourited] = useState(initialIsFavourited);
  const guestSaved = useGuestSaves().some((save) => save.id === listingId);
  const isFavourited = accountFavourited || guestSaved;
  const [likeCount, setLikeCount] = useState(initialLikeCount);

  const [contactRevealed, setContactRevealed] = useState(initialContactRevealed);
  const [ownerPhone, setOwnerPhone] = useState(initialOwnerPhone);
  const [ownerEmail, setOwnerEmail] = useState(initialOwnerEmail);
  const [revealPending, setRevealPending] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [callbackSent, setCallbackSent] = useState(false);
  const whatsAppHref = ownerPhone ? whatsAppChatUrl(ownerPhone, ownerEnquiryText(listingTitle)) : null;
  const canViewContact = !contactUnavailable;

  // Logged out, saves on this device; see ListingCard's matching handler.
  async function onToggleFavourite() {
    const result = await toggleFavouriteAction(listingId);
    if (result.requiresLogin) {
      toggleGuestSave(guestSave);
      return;
    }
    setIsFavourited(result.favourited);
    setLikeCount(result.likeCount);
  }

  async function onMessage() {
    const signedIn = await hasSessionAction();
    if (!signedIn) {
      if (GUEST_ENQUIRIES) setEnquiryOpen(true);
      else {
        reportCallback("message_login", callbackKind);
        requireLogin({ onSuccess: () => void onMessage() });
      }
      return;
    }
    pushDataLayerEvent("contact_owner", { listingId });
    router.push(`/messages/new/${listingId}`);
  }

  async function onViewContact() {
    setRevealPending(true);
    setRevealError(null);
    const result = await revealContactAction(listingId);
    setRevealPending(false);

    if (result.requiresLogin) {
      reportCallback("contact_login", callbackKind);
      requireLogin({ onSuccess: () => void onViewContact() });
      return;
    }
    if (result.insufficientCredits) {
      buyCredits({
        listingId,
        creditPackSize,
        creditPackPriceRupees,
        onPurchased: () => {
          // The webhook (not the checkout callback) grants the credit batch — give it a few
          // seconds, then retry the reveal, which should now succeed.
          setUnlocking(true);
          setTimeout(async () => {
            await onViewContact();
            setUnlocking(false);
          }, 4000);
        },
      });
      return;
    }
    if ("error" in result) {
      setRevealError(result.error);
      return;
    }
    setContactRevealed(true);
    setOwnerPhone(result.contact.ownerPhone);
    setOwnerEmail(result.contact.ownerEmail);
    pushDataLayerEvent("contact_reveal", { listingId });
  }

  function onCallback() {
    reportCallback("tapped", callbackKind);
    pushDataLayerEvent("callback_request_open", { listingId, kind: callbackKind });
    setCallbackOpen(true);
  }

  const canMessage = !isOwner && !ownerUnverified;
  // Once they hold the owner's number, calling is quicker than waiting for a call.
  const showCallback = callbackKind !== null && !isOwner && !contactRevealed;
  const showContactButton = !isOwner && canViewContact && !contactRevealed;
  const revealLabel = revealPending || unlocking ? "Unlocking…" : "View contact";
  const revealTitle =
    revealMethod === "credit"
      ? "Uses 1 credit"
      : revealMethod === "insufficient"
        ? buildMarket().paymentsEnabled
          ? "Buy credits to unlock"
          : "No free reveals left"
        : "Free";
  // The pinned bar is for a visitor who can do something: not the owner, and not a listing with
  // neither Message nor a contact to reveal.
  const showBar = !isOwner && (canMessage || canViewContact);

  return (
    <div>
      {/* Contact first and full width: it is the action the page exists for. Message and
        * Favourite share the second row (docs/plans/responsive-layout-space-use.md, phase 3). */}
      {/* First where it is offered: it needs no account, and most visitors have none (docs/plans/callback-requests.md). */}
      {showCallback && (
        <>
          <button
            onClick={onCallback}
            disabled={callbackSent}
            className="w-full flex items-center justify-center gap-2 bg-green text-on-green border-0 rounded-lg py-3 text-[15px] font-bold cursor-pointer disabled:opacity-60 disabled:cursor-default"
          >
            <Icon name="phone" /> {callbackSent ? "Callback requested" : "Request a callback"}
          </button>
          <p className="m-0 mt-1 mb-2 text-center text-[12px] text-muted">
            {callbackSent ? "The owner has your number." : "Free, no account needed. The owner calls you."}
          </p>
        </>
      )}
      {showContactButton && (
        <button
          onClick={onViewContact}
          disabled={revealPending || unlocking}
          title={revealTitle}
          className={`w-full flex items-center justify-center gap-2 border-0 rounded-lg py-3 text-[15px] font-bold cursor-pointer disabled:opacity-60 mb-2 ${
            showCallback ? "bg-green/10 text-green" : "bg-green text-on-green"
          }`}
        >
          <Icon name="phone" /> {revealLabel}
        </button>
      )}
      <div className="flex gap-2">
        {canMessage && (
          <button
            onClick={onMessage}
            title="Message owner"
            className="flex-1 flex items-center justify-center gap-2 bg-green/10 text-green border-0 rounded-lg py-2.5 text-[14px] font-bold cursor-pointer"
          >
            <Icon name="message" /> Message
          </button>
        )}
        <button
          onClick={onToggleFavourite}
          title={spell("Favourite")}
          aria-label={isFavourited ? "Remove from favourites" : "Save to favourites"}
          aria-pressed={isFavourited}
          className={`${canMessage ? "" : "flex-1"} flex items-center justify-center gap-1.5 bg-surface border-[1.5px] border-border rounded-lg px-4 py-2.5 text-[14px] font-bold cursor-pointer ${
            isFavourited ? "text-[#c0554b]" : "text-text-soft"
          }`}
        >
          <Icon name="heart" filled={isFavourited} /> {likeCount}
        </button>
      </div>

      {revealError && <p className="text-danger text-[13px] mt-2">{revealError}</p>}

      {!isOwner && ownerUnverified && (
        <p className="m-0 mt-3 text-[13px] text-text-soft">
          {fromPublicAd
            ? canViewContact
              ? "We added this listing from an agent's public ad. The agent hasn't joined Bhavano, so they can't be messaged here, but you can view their contact details."
              : "We added this listing from an agent's public ad and have no contact details for it, so nobody can be reached about it here."
            : canViewContact
            ? "This business hasn't claimed its listing on Bhavano yet, so it can't be messaged here — but you can view its contact details below."
            : "The owner hasn't verified this listing on Bhavano yet, so they can't be contacted here."}
        </p>
      )}

      {fromPublicAd && !canViewContact && (
        <Link href={similarHref} className="mt-2 inline-block text-[13px] font-bold text-green">
          See listings you can ask about
        </Link>
      )}

      {callbackOpen && callbackKind && (
        <CallbackRequestDialog
          listingId={listingId}
          listingTitle={listingTitle}
          kind={callbackKind}
          onClose={() => setCallbackOpen(false)}
          onSent={() => setCallbackSent(true)}
        />
      )}

      {enquiryOpen && (
        <GuestEnquiryDialog
          listingId={listingId}
          listingTitle={listingTitle}
          askMoveIn={askMoveIn}
          onClose={() => setEnquiryOpen(false)}
          onSignIn={() => {
            setEnquiryOpen(false);
            requireLogin({ onSuccess: () => void onMessage() });
          }}
        />
      )}

      {!isOwner && !ownerUnverified && isLoggedIn && (
        <p className="m-0 mt-3 text-[12px] text-muted">
          The owner may be notified that you viewed this ad and can message you on Bhavano.
        </p>
      )}
      {!isOwner && !ownerUnverified && isLoggedIn && <ContactShareNotice />}

      {!isOwner && contactRevealed && (ownerPhone || ownerEmail) && (
        <div className="mt-2 border-[1.5px] border-border rounded-lg p-3 flex flex-col gap-1.5">
          {ownerPhone && (
            <a href={`tel:${ownerPhone}`} className="flex items-center gap-2 text-[13px] font-bold text-text no-underline">
              <Icon name="phone" className="text-green" /> {ownerPhone}
            </a>
          )}
          {whatsAppHref && (
            <a
              href={whatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => pushDataLayerEvent("contact_owner_whatsapp", { listing_id: listingId })}
              className="flex items-center gap-2 text-[13px] font-bold text-text no-underline"
            >
              💬 WhatsApp the owner
            </a>
          )}
          {ownerEmail && (
            <a href={`mailto:${ownerEmail}`} className="flex items-center gap-2 text-[13px] font-bold text-text no-underline">
              ✉️ {ownerEmail}
            </a>
          )}
        </div>
      )}

      {/* Pinned to the bottom below lg, where the panel above sits at the very end of the page.
        * Same state as the panel (one component), so revealing in either shows in both. It sits
        * above OpenInAppStrip (bottom: --app-strip-h) rather than replacing it; globals.css sets
        * --action-bar-h while it is on the page, which pads <body> and lifts the other pinned
        * prompts above it. */}
      {showBar && (
        <div
          data-listing-action-bar
          className="lg:hidden fixed inset-x-0 z-40 bottom-[var(--app-strip-h,0px)] bg-surface border-t border-border shadow-[0_-4px_16px_rgba(0,0,0,0.08)] flex items-center gap-2 px-4 pt-2.5 pb-[max(10px,calc(env(safe-area-inset-bottom)-var(--app-strip-h,0px)))]"
        >
          <div className="min-w-0 flex-1 truncate">
            <span className="font-lora text-[18px] font-bold text-green">{barPrice}</span>
            {barPriceQualifier && <span className="ml-1 text-[12px] font-semibold text-muted">{barPriceQualifier}</span>}
          </div>
          {/* Three buttons do not fit a phone beside the price: the callback takes Message's place here, and Message stays in the panel. */}
          {showCallback && (
            <button
              onClick={onCallback}
              disabled={callbackSent}
              className="flex items-center gap-1.5 bg-green text-on-green border-0 rounded-lg px-3.5 py-2.5 text-[14px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Icon name="phone" /> {callbackSent ? "Requested" : "Callback"}
            </button>
          )}
          {canMessage && !showCallback && (
            <button
              onClick={onMessage}
              className="flex items-center gap-1.5 bg-green/10 text-green border-0 rounded-lg px-3.5 py-2.5 text-[14px] font-bold cursor-pointer whitespace-nowrap"
            >
              <Icon name="message" /> Message
            </button>
          )}
          {showContactButton && (
            <button
              onClick={onViewContact}
              disabled={revealPending || unlocking}
              title={revealTitle}
              className={`flex items-center gap-1.5 border-0 rounded-lg px-3.5 py-2.5 text-[14px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                showCallback ? "bg-green/10 text-green" : "bg-green text-on-green"
              }`}
            >
              {!showCallback && <Icon name="phone" />} {revealPending || unlocking ? "Unlocking…" : "Contact"}
            </button>
          )}
          {!isOwner && contactRevealed && ownerPhone && (
            <a
              href={`tel:${ownerPhone}`}
              className="flex items-center gap-1.5 bg-green text-on-green rounded-lg px-3.5 py-2.5 text-[14px] font-bold whitespace-nowrap no-underline"
            >
              <Icon name="phone" /> Call
            </a>
          )}
          {!isOwner && contactRevealed && whatsAppHref && (
            <a
              href={whatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => pushDataLayerEvent("contact_owner_whatsapp", { listing_id: listingId })}
              className="flex items-center gap-1.5 bg-[#25D366] text-white rounded-lg px-3.5 py-2.5 text-[14px] font-bold whitespace-nowrap no-underline"
            >
              WhatsApp
            </a>
          )}
          {!isOwner && contactRevealed && !ownerPhone && ownerEmail && (
            <a
              href={`mailto:${ownerEmail}`}
              className="flex items-center gap-1.5 bg-green text-on-green rounded-lg px-3.5 py-2.5 text-[14px] font-bold whitespace-nowrap no-underline"
            >
              Email
            </a>
          )}
        </div>
      )}
    </div>
  );
}
