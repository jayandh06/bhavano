"use client";

import { buildListingPath } from "@/lib/listingPath";
import { taggedShareUrl, facebookShareHref } from "@/lib/shareLinks";
import { pushDataLayerEvent } from "@/lib/gtm";
import { recordShareTapAction } from "@/app/actions/referrals";
import { reportOwnerShare, type OwnerSharePlacement } from "@/lib/postActionTrail";
import { FacebookIcon } from "./FacebookIcon";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.bhavano.com";

type ShareableListing = Parameters<typeof buildListingPath>[0] & {
  id: string;
  viewerReferralCode?: string;
};

/**
 * The owner sharing their own ad to their own Facebook feed — a different audience from the
 * Bhavano Page's own auto-post (docs/plans/facebook-page-publishing.md), which only reaches the
 * Page's followers, not the owner's friends/family/local groups. Same `owner_share` pattern as
 * OwnerWhatsAppShare (tagged link, referral credit, tap logging), just pointed at Facebook's
 * share dialog instead of wa.me.
 *
 * Facebook's share dialog takes no pre-filled text (see facebookShareHref), so there's no message
 * to compose here the way OwnerWhatsAppShare has one.
 */
export function OwnerFacebookShare({
  listing,
  placement,
  referralCode,
  variant = "compact",
}: {
  listing: ShareableListing;
  /** Which screen it was tapped on, for the `owner_share_facebook` event. */
  placement: OwnerSharePlacement;
  referralCode?: string;
  /** "secondary": the small labelled button under WhatsApp's on the share card. "compact" (default): the
   * icon-only button used inline (e.g. the My Listings row). */
  variant?: "secondary" | "compact";
}) {
  const code = referralCode ?? listing.viewerReferralCode;
  const url = taggedShareUrl(`${SITE_URL}${buildListingPath(listing)}`, "facebook", "owner_share", code);
  const href = facebookShareHref(url);
  const onClick = () => {
    pushDataLayerEvent("owner_share_facebook", { listingId: listing.id, placement });
    reportOwnerShare(placement, "facebook");
    void recordShareTapAction(listing.id, "facebook");
  };

  if (variant === "secondary") {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        className="border border-border bg-surface text-text rounded-lg px-2 py-2.5 text-[13px] font-bold inline-flex items-center justify-center gap-1.5"
      >
        <FacebookIcon size={18} /> Facebook
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      aria-label="Share on Facebook"
      title="Share on Facebook"
      className="text-[15px] font-bold text-green border-[1.5px] border-green rounded-lg px-2.5 py-2 inline-flex items-center"
    >
      <FacebookIcon size={20} />
    </a>
  );
}
