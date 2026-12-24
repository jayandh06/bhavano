import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { BffAuthError, fetchCities, fetchMyListing, fetchProfile } from "@/lib/bff";
import { EditListingForm } from "@/components/home/EditListingForm";
import { PageHeader } from "@/components/home/PageHeader";
import { RequireLoginPrompt } from "@/components/home/RequireLoginPrompt";

export default async function EditListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const session = await auth();

  return (
    <div className="min-h-screen bg-bg text-text">
      <PageHeader />
      <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-8 pt-6 pb-20">
        <Link href="/my-listings" className="text-[13px] text-muted mb-4 inline-block">
          ← Back to your listings
        </Link>
        <h1 className="font-lora text-2xl font-semibold m-0 mb-5">Edit listing</h1>

        {!session?.accessToken ? (
          <RequireLoginPrompt message="Log in to edit this listing." />
        ) : (
          <EditListingFields accessToken={session.accessToken} id={id} addPhotos={sp.add === "photos"} />
        )}
      </div>
    </div>
  );
}

async function EditListingFields({ accessToken, id, addPhotos }: { accessToken: string; id: string; addPhotos: boolean }) {
  let listing;
  try {
    listing = await fetchMyListing(accessToken, id);
  } catch (error) {
    if (error instanceof BffAuthError) {
      return <RequireLoginPrompt message="Log in to edit this listing." />;
    }
    notFound();
  }
  // The link sent to a seller who saved an ad to add photos later (addPhotosPath): straight to the page that only asks for those.
  if (addPhotos && listing.photosPending) redirect(`/my-listings/${id}/photos`);
  // Best-effort: a profile fetch hiccup should never block editing a listing. Used only to pre-fill
  // an unanswered "Posted by" from the account's own answer, same as PostAdWizard — never to force
  // a default when neither the listing nor the profile actually says.
  const profile = await fetchProfile(accessToken).catch(() => null);
  const cities = await fetchCities().catch(() => []);
  return <EditListingForm listing={listing} accessToken={accessToken} sellerType={profile?.sellerType ?? null} cities={cities} />;
}
