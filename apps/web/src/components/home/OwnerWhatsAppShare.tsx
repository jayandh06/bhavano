"use client";

import { useState } from "react";
import Link from "next/link";
import type { ListingTotalPriceDto } from "@bhavano/types";
import { listingPriceText } from "@bhavano/types/priceWords";
import { pushDataLayerEvent } from "@/lib/gtm";
import { buildListingPath } from "@/lib/listingPath";
import { taggedShareUrl, whatsappShareHref } from "@/lib/shareLinks";
import { recordShareTapAction } from "@/app/actions/referrals";
import { reportOwnerShare, type OwnerSharePlacement } from "@/lib/postActionTrail";
import { Icon } from "./Icon";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { OwnerFacebookShare } from "./OwnerFacebookShare";
import { underBasePath, withBasePath } from "@/lib/basePath";
import { useMarket } from "@/lib/useMarket";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.bhavano.com";

type ShareableListing = Parameters<typeof buildListingPath>[0] & {
  id: string;
  title: string;
  price: string;
  priceInWords?: string | null;
  totalPrice?: ListingTotalPriceDto | null;
  area: string;
  cityName: string;
  viewerReferralCode?: string;
};

/**
 * The owner sending their own ad to WhatsApp with the message already written. Owners are the one
 * audience that always wants an ad seen, and every share puts it in front of people no ad reaches
 * (society groups, office groups, family). Tagged `owner_share` so those visits are counted
 * separately — see lib/shareLinks.ts and docs/plans/growth-beyond-google-ads.md.
 *
 * With a referral code (the owner's user id — `referralCode`, else the listing's own
 * `viewerReferralCode`) the link also credits them under the referral programme, and the
 * prominent variant says so in one line. Enquiries lead, not the reward: docs/plans/owner-sharing-2026-12.md.
 */
export function OwnerWhatsAppShare({
  listing,
  placement,
  variant,
  referralCode,
}: {
  listing: ShareableListing;
  /** Which screen it was tapped on, for the `owner_share_whatsapp` event. */
  placement: OwnerSharePlacement;
  variant: "prominent" | "compact";
  referralCode?: string;
}) {
  const market = useMarket();
  const code = referralCode ?? listing.viewerReferralCode;
  const url = taggedShareUrl(`${SITE_URL}${buildListingPath(listing)}`, "whatsapp", "owner_share", code);
  const text = `${listing.title}\n${listingPriceText(listing, "compact")} · ${listing.area}, ${listing.cityName}\nPhotos and details on Bhavano — message me there:`;
  const href = whatsappShareHref(text, url);
  const [posterBusy, setPosterBusy] = useState(false);

  // A PNG cannot hold a clickable link, so the poster is sent together with the message text that
  // carries the real link (WhatsApp makes it tappable). Where the browser cannot share files, fall back to
  // downloading the image — the WhatsApp button above still sends the link.
  async function sharePoster() {
    pushDataLayerEvent("owner_share_poster", { listingId: listing.id, placement });
    reportOwnerShare(placement, "poster");
    setPosterBusy(true);
    try {
      const response = await fetch(withBasePath(`/listings/${listing.id}/poster`));
      if (!response.ok) throw new Error("poster unavailable");
      const blob = await response.blob();
      const file = new File([blob], `bhavano-ad-${listing.id}.png`, { type: "image/png" });
      const posterUrl = taggedShareUrl(`${SITE_URL}${buildListingPath(listing)}`, "poster", "owner_share", code);
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: `${text}\n${posterUrl}` });
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = file.name;
      anchor.click();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      // The share sheet being dismissed is not an error worth showing.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        window.open(underBasePath(`/listings/${listing.id}/poster`), "_blank", "noopener");
      }
    } finally {
      setPosterBusy(false);
    }
  }

  const onClick = () => {
    pushDataLayerEvent("owner_share_whatsapp", { listingId: listing.id, placement });
    reportOwnerShare(placement, "whatsapp");
    void recordShareTapAction(listing.id, "whatsapp");
  };

  if (variant === "compact") {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        aria-label="Share on WhatsApp"
        title="Share on WhatsApp"
        className="text-[15px] font-bold text-green border-[1.5px] border-green rounded-lg px-2.5 py-2 inline-flex items-center gap-1.5"
      >
        <WhatsAppIcon size={20} /> Share
      </a>
    );
  }

  return (
    <div data-owner-share={placement} className="w-full rounded-2xl border border-border bg-surface-alt p-4 sm:p-5 flex flex-col gap-3">
      <div>
        <div className="text-[15px] font-bold text-text">
          {placement === "listing_page" ? "Your ad is live. Send it to your groups" : "Get enquiries sooner: send your ad to your groups"}
        </div>
        <p className="text-[13px] text-text-soft m-0 mt-1">
          People in your society, office or family WhatsApp groups often know someone looking.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClick}
          className="bg-green text-on-green rounded-lg px-5 py-3 text-[15px] font-bold text-center inline-flex items-center justify-center gap-2"
        >
          <WhatsAppIcon size={22} /> Share on WhatsApp
        </a>
        <div className="grid grid-cols-2 gap-2">
          <OwnerFacebookShare listing={listing} placement={placement} referralCode={code} variant="secondary" />
          {/* A ready-made picture of the ad for WhatsApp status, groups or print. Public data only —
            * docs/plans/featured-ad-benefits-and-media-limits.md (share kit). */}
          <button
            type="button"
            onClick={() => void sharePoster()}
            disabled={posterBusy}
            className="border border-border bg-surface text-text rounded-lg px-2 py-2.5 text-[13px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Icon name="camera" /> {posterBusy ? "Preparing…" : "Ad poster"}
          </button>
        </div>
      </div>
      {code && (
        <p className="text-[12.5px] text-muted m-0">
          If someone joins from your link and their first ad is approved, you get a free Feature.
          {market.paymentsEnabled && (
            <>
              {" "}
              <Link href="/referrals" className="font-bold text-green">
                How referrals work
              </Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}
