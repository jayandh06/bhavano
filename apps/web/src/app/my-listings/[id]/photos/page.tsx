import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ListingDetailDto } from "@bhavano/types";
import { MIN_PHOTOS } from "@bhavano/types/photoLimits";
import { auth } from "@/auth";
import { BffAuthError, fetchMyListing } from "@/lib/bff";
import { buildListingPath } from "@/lib/listingPath";
import { primaryButtonClass } from "@/lib/formStyles";
import { EditListingPhotos } from "@/components/home/EditListingPhotos";
import { PageHeader } from "@/components/home/PageHeader";
import { CompletePublishPaymentButton, PublishCheckoutRecoveryProvider } from "@/components/home/PublishCheckoutRecovery";
import { RequireLoginPrompt } from "@/components/home/RequireLoginPrompt";

export const metadata: Metadata = { title: "Add photos to your ad", robots: { index: false, follow: false } };

/** Where a seller who saved an ad without photos adds them: right after saving (`?saved=1`), or later from the link we sent. Only photos,
 * unlike the full edit form. docs/plans/save-ad-add-photos-later.md. */
export default async function AddPhotosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, sp, session] = await Promise.all([params, searchParams, auth()]);

  return (
    <div className="min-h-screen bg-bg text-text">
      <PageHeader />
      <div className="w-full max-w-[720px] mx-auto px-4 sm:px-8 pt-6 pb-20">
        <Link href="/my-listings" className="text-[13px] text-muted mb-4 inline-block">
          ← Your listings
        </Link>
        {session?.accessToken ? (
          <AddPhotos accessToken={session.accessToken} id={id} justSaved={sp.saved === "1"} />
        ) : (
          <RequireLoginPrompt message="Log in to add photos to your ad." />
        )}
      </div>
    </div>
  );
}

async function AddPhotos({ accessToken, id, justSaved }: { accessToken: string; id: string; justSaved: boolean }) {
  let listing: ListingDetailDto;
  try {
    listing = await fetchMyListing(accessToken, id);
  } catch (error) {
    if (error instanceof BffAuthError) return <RequireLoginPrompt message="Log in to add photos to your ad." />;
    notFound();
  }

  const added = listing.photosFull.length;
  const isLive = listing.publishState === "live";
  const canFinish = listing.publishState === "pending_checkout" && !listing.photosPending;

  return (
    <div className="flex flex-col gap-5">
      <div role="status">
        <h1 className="font-lora text-2xl font-semibold m-0">
          {isLive ? "Your ad is live" : canFinish ? "One step left" : justSaved ? "Your ad is saved" : "Add photos to your ad"}
        </h1>
        <p className="text-sm text-text-soft mt-1.5 mb-0">
          {isLive ? (
            <>
              <strong className="text-text">{listing.title}</strong> can now be seen by everyone.
            </>
          ) : canFinish ? (
            <>
              <strong className="text-text">{listing.title}</strong> has its photos. Finish posting to put it live.
            </>
          ) : (
            <>
              <strong className="text-text">{listing.title}</strong> is not live yet. It needs at least {MIN_PHOTOS} photos.{" "}
              <strong className="text-text">
                {added} of {MIN_PHOTOS} added.
              </strong>
            </>
          )}
        </p>
        {justSaved && listing.photosPending && (
          <p className="text-sm text-text-soft mt-1.5 mb-0">
            No photos with you now? You can close this page. We&rsquo;re sending you a link to add them when you&rsquo;re ready.
          </p>
        )}
      </div>

      {isLive && (
        <Link href={buildListingPath(listing)} className={`${primaryButtonClass} self-start no-underline`}>
          View my ad
        </Link>
      )}
      {canFinish && (
        <PublishCheckoutRecoveryProvider>
          <div>
            <CompletePublishPaymentButton listing={listing} />
          </div>
        </PublishCheckoutRecoveryProvider>
      )}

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
  );
}
