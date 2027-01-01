"use server";

import { cookies } from "next/headers";
import type {
  ClaimSource,
  CreateAssistedListingInput,
  CreateListingInput,
  ListingDetailDto,
  ListingOwnerDto,
  RevealContactResponseDto,
  UpdateListingInput,
} from "@bhavano/types";
import type { ListingSlotCapErrorBody } from "@bhavano/types/listingSlots";
import type { LastListingDetailsDto } from "@bhavano/types/listingReuse";
import { ListingSlotCapError } from "@/lib/listingSlotErrors";
import { DuplicatePhotoError } from "@/lib/duplicatePhotoErrors";
import { auth } from "@/auth";
import {
  BffAuthError,
  InsufficientContactRevealCreditsError,
  ListingAlreadyClaimedError,
  addOwnListingPhoto,
  claimListing,
  createAssistedListing,
  createListing,
  saveListingForPhotosLater,
  savePreviewListing,
  releasePostedConfirmation,
  searchUsersAsAdmin,
  deleteListingVideo,
  deleteOwnListingPhoto,
  fetchMyListings,
  fetchMyListing,
  fetchLastListingDetails,
  recordView,
  renewListing,
  revealContact,
  recordListingInterest,
  fetchListingInterests,
  unlockLeadContact,
  openInterestConversation,
  rotateOwnListingPhoto,
  setOwnListingCoverPhoto,
  toggleFavourite,
  importFavourites,
  updateListing,
  uploadPhoto,
  PhotoRefusedError,
} from "@/lib/bff";
import { isAccessTokenValid } from "@/lib/session";
import { NEEDS_LOGIN_ERROR } from "@/lib/postAdErrors";
import { cookieName } from "@/lib/cookieNames";

export type CreateListingResult =
  | { success: true; listing: ListingDetailDto }
  | { success: false; error: string; slotCap?: ListingSlotCapErrorBody; duplicatePhotoNos?: number[] };

// Doesn't redirect on success — PostAdWizard shows a boost-benefits step first, so the client
// decides when to navigate to the listing, not the server action.
export async function createListingAction(input: CreateListingInput): Promise<CreateListingResult> {
  return submitListing(input, createListing);
}

/** Saves the ad when its seller reaches Preview; createListingAction with the same id posts it. */
export async function savePreviewListingAction(input: CreateListingInput): Promise<CreateListingResult> {
  return submitListing(input, savePreviewListing);
}

/** Saves the ad without its photos; the seller adds them at `/my-listings/<id>/photos`, now or from the link we send. */
export async function savePhotosLaterListingAction(input: CreateListingInput): Promise<CreateListingResult> {
  return submitListing(input, saveListingForPhotosLater);
}

async function submitListing(
  input: CreateListingInput,
  send: (input: CreateListingInput, accessToken: string) => Promise<ListingDetailDto>,
): Promise<CreateListingResult> {
  const session = await auth();
  if (!session || !isAccessTokenValid(session.accessToken)) {
    return { success: false, error: NEEDS_LOGIN_ERROR };
  }

  // See CreateListingInput.sessionId's own doc comment: this lets the BFF record the
  // /post/success trail entry itself once the listing actually goes live, instead of trusting a
  // client-side fire-and-forget request (StepTracker used to send one; it no longer does).
  const sessionId = (await cookies()).get(cookieName("bhavano_sid"))?.value;

  try {
    const listing = await send({ ...input, sessionId }, session.accessToken);
    return { success: true, listing };
  } catch (error) {
    if (error instanceof ListingSlotCapError) {
      return { success: false, error: error.message, slotCap: error.body };
    }
    if (error instanceof DuplicatePhotoError) {
      return { success: false, error: error.message, duplicatePhotoNos: error.body.duplicatePhotoNos };
    }
    return { success: false, error: error instanceof Error ? error.message : "Failed to create listing" };
  }
}

/** `refused`: the photo itself is the problem (damaged, not a photo we take), not the connection or the session. */
export async function uploadPhotoAction(formData: FormData): Promise<{ hash?: string; ext?: string; error?: string; refused?: boolean }> {
  const session = await auth();
  if (!session || !isAccessTokenValid(session.accessToken)) {
    return { error: NEEDS_LOGIN_ERROR };
  }

  try {
    return await uploadPhoto(formData, session.accessToken);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to upload photo", refused: error instanceof PhotoRefusedError };
  }
}

export async function trackViewAction(listingId: string, viewerKey: string): Promise<void> {
  const session = await auth();
  // Logged-in viewers dedupe by their real BFF user id (consistent across devices);
  // anonymous viewers dedupe by the client-persisted device key.
  await recordView(listingId, viewerKey, session?.accessToken).catch(() => undefined);
}

export type ToggleFavouriteResult = { requiresLogin: true } | { requiresLogin: false; favourited: boolean; likeCount: number };

export async function toggleFavouriteAction(listingId: string): Promise<ToggleFavouriteResult> {
  const session = await auth();
  if (!session || !isAccessTokenValid(session.accessToken)) return { requiresLogin: true };

  const result = await toggleFavourite(session.accessToken, listingId);
  return { requiresLogin: false, ...result };
}

/** Moves device saves onto the account; see lib/guestSaves.ts. */
export async function importGuestSavesAction(listingIds: string[]): Promise<{ saved: number } | null> {
  const session = await auth();
  if (!session || !isAccessTokenValid(session.accessToken) || listingIds.length === 0) return null;
  return importFavourites(session.accessToken, listingIds).catch(() => null);
}

export type RecordInterestResult =
  | { requiresLogin: true }
  | { requiresLogin: false; success: true; notified: boolean }
  | { requiresLogin: false; success: false; error: string };

export async function recordInterestAction(listingId: string): Promise<RecordInterestResult> {
  const session = await auth();
  if (!session?.accessToken) return { requiresLogin: true };

  try {
    const result = await recordListingInterest(session.accessToken, listingId);
    return { requiresLogin: false, success: true, notified: result.notified };
  } catch (error) {
    if (error instanceof BffAuthError) return { requiresLogin: true };
    return {
      requiresLogin: false,
      success: false,
      error: error instanceof Error ? error.message : "Couldn't save your interest",
    };
  }
}

export async function fetchListingInterestsAction(listingId: string) {
  const session = await auth();
  if (!session?.accessToken) return null;
  try {
    return await fetchListingInterests(session.accessToken, listingId);
  } catch {
    return null;
  }
}

export async function openInterestConversationAction(
  listingId: string,
  userId: string,
): Promise<{ requiresLogin: true } | { requiresLogin: false; conversationId?: string; error?: string }> {
  const session = await auth();
  if (!session?.accessToken) return { requiresLogin: true };
  try {
    const { conversationId } = await openInterestConversation(session.accessToken, listingId, userId);
    return { requiresLogin: false, conversationId };
  } catch (error) {
    if (error instanceof BffAuthError) return { requiresLogin: true };
    return {
      requiresLogin: false,
      error: error instanceof Error ? error.message : "Couldn't open the conversation",
    };
  }
}

export type UnlockLeadContactResult =
  | { requiresLogin: true }
  | { requiresLogin: false; insufficientCredits: true }
  | { requiresLogin: false; insufficientCredits: false; phone: string }
  | { requiresLogin: false; insufficientCredits: false; error: string };

/** The owner opens one interested person's number: free on a Featured ad, otherwise one contact-reveal credit. */
export async function unlockLeadContactAction(listingId: string, seekerId: string): Promise<UnlockLeadContactResult> {
  const session = await auth();
  if (!session?.accessToken) return { requiresLogin: true };
  try {
    const { phone } = await unlockLeadContact(session.accessToken, listingId, seekerId);
    return { requiresLogin: false, insufficientCredits: false, phone };
  } catch (error) {
    if (error instanceof BffAuthError) return { requiresLogin: true };
    if (error instanceof InsufficientContactRevealCreditsError) return { requiresLogin: false, insufficientCredits: true };
    return { requiresLogin: false, insufficientCredits: false, error: error instanceof Error ? error.message : "Couldn't unlock this contact" };
  }
}

export type RevealContactResult =
  | { requiresLogin: true }
  | { requiresLogin: false; insufficientCredits: true }
  | { requiresLogin: false; insufficientCredits: false; contact: RevealContactResponseDto }
  | { requiresLogin: false; insufficientCredits: false; error: string };

export async function revealContactAction(listingId: string): Promise<RevealContactResult> {
  const session = await auth();
  if (!session?.accessToken) return { requiresLogin: true };

  try {
    const contact = await revealContact(session.accessToken, listingId);
    return { requiresLogin: false, insufficientCredits: false, contact };
  } catch (error) {
    if (error instanceof BffAuthError) return { requiresLogin: true };
    if (error instanceof InsufficientContactRevealCreditsError) return { requiresLogin: false, insufficientCredits: true };
    return {
      requiresLogin: false,
      insufficientCredits: false,
      error: error instanceof Error ? error.message : "Failed to unlock contact",
    };
  }
}

export type ClaimListingResult =
  | { requiresLogin: true }
  | { requiresLogin: false; success: true; listing: ListingDetailDto }
  | { requiresLogin: false; success: false; alreadyClaimed: true }
  | { requiresLogin: false; success: false; alreadyClaimed: false; error: string };

/** Admin-assisted posting — the BFF rejects anyone who isn't an admin. */
export async function createAssistedListingAction(input: CreateAssistedListingInput): Promise<CreateListingResult> {
  const session = await auth();
  if (!session || !isAccessTokenValid(session.accessToken)) {
    return { success: false, error: NEEDS_LOGIN_ERROR };
  }
  try {
    const listing = await createAssistedListing(input, session.accessToken);
    return { success: true, listing };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to create listing" };
  }
}

export async function searchUsersAsAdminAction(q: string): Promise<ListingOwnerDto[]> {
  const session = await auth();
  if (!session || !isAccessTokenValid(session.accessToken) || q.trim().length < 2) return [];
  try {
    return await searchUsersAsAdmin(session.accessToken, q.trim());
  } catch {
    return [];
  }
}

export async function claimListingAction(
  listingId: string,
  source?: ClaimSource,
): Promise<ClaimListingResult> {
  const session = await auth();
  if (!session?.accessToken) return { requiresLogin: true };

  try {
    const listing = await claimListing(session.accessToken, listingId, source);
    return { requiresLogin: false, success: true, listing };
  } catch (error) {
    if (error instanceof BffAuthError) return { requiresLogin: true };
    // Someone else already claimed it — an expected outcome (a stale link reopened, a race with
    // another claim attempt), not a malfunction, so this is its own branch rather than folding
    // into the generic error message ClaimListing.tsx shows under "Couldn't verify this listing".
    if (error instanceof ListingAlreadyClaimedError) {
      return { requiresLogin: false, success: false, alreadyClaimed: true };
    }
    return {
      requiresLogin: false,
      success: false,
      alreadyClaimed: false,
      error: error instanceof Error ? error.message : "Couldn't claim this listing",
    };
  }
}

export async function fetchMyListingsAction(): Promise<ListingDetailDto[]> {
  const session = await auth();
  if (!session?.accessToken) return [];
  try {
    return await fetchMyListings(session.accessToken);
  } catch (error) {
    if (error instanceof BffAuthError) return [];
    throw error;
  }
}

export async function fetchMyListingAction(listingId: string): Promise<ListingDetailDto | null> {
  const session = await auth();
  if (!session?.accessToken) return null;
  try {
    return await fetchMyListing(session.accessToken, listingId);
  } catch {
    return null;
  }
}

/** The seller's latest ad in a category, for "Use details from your last ad". Null when not signed in, when they
 * have none, or on any failure: it is only ever a convenience. */
export async function lastListingDetailsAction(category: string): Promise<LastListingDetailsDto | null> {
  const session = await auth();
  if (!session?.accessToken) return null;
  try {
    return await fetchLastListingDetails(session.accessToken, category);
  } catch {
    return null;
  }
}

export type UpdateListingResult = { success: true } | { success: false; error: string };

export async function updateListingAction(listingId: string, input: UpdateListingInput): Promise<UpdateListingResult> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "You must be logged in." };

  try {
    await updateListing(session.accessToken, listingId, input);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to update listing" };
  }
  return { success: true };
}

export type RotatePhotoResult = { success: true; rotation: number } | { success: false; error: string };

/** Rotates a photo the owner posted `turns` × 90° and re-triggers variant generation once — the
 * owner-facing counterpart to the admin panel's rotate control. `turns` (1-3) is the full amount
 * decided on after cycling through a local, unsaved preview client-side; this is the one and only
 * server call for that decision, not one per preview click. See
 * docs/plans/listing-photo-cover-and-owner-controls.md. The rotated image isn't ready the instant
 * this resolves — the caller should wait briefly before refreshing for real. */
export async function rotateOwnPhotoAction(listingId: string, photoNo: number, turns: number): Promise<RotatePhotoResult> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "You must be logged in." };

  try {
    const { rotation } = await rotateOwnListingPhoto(session.accessToken, listingId, photoNo, turns);
    return { success: true, rotation };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to rotate photo" };
  }
}

export type SetCoverPhotoResult = { success: true } | { success: false; error: string };

/** Makes a photo the cover (shown first on browse cards and atop the detail gallery). Unlike
 * rotate, this is instant — no reprocessing — so the caller can refresh right away. */
export async function setOwnCoverPhotoAction(listingId: string, photoNo: number): Promise<SetCoverPhotoResult> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "You must be logged in." };

  try {
    await setOwnListingCoverPhoto(session.accessToken, listingId, photoNo);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to set cover photo" };
  }
  return { success: true };
}

export type RenewListingResult =
  | { success: true; listing: ListingDetailDto }
  | { success: false; error: string; slotCap?: ListingSlotCapErrorBody };

export async function renewListingAction(listingId: string): Promise<RenewListingResult> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "You must be logged in." };

  try {
    const listing = await renewListing(session.accessToken, listingId);
    return { success: true, listing };
  } catch (error) {
    if (error instanceof ListingSlotCapError) {
      return { success: false, error: error.message, slotCap: error.body };
    }
    return { success: false, error: error instanceof Error ? error.message : "Failed to renew listing" };
  }
}

export type AddPhotoResult = { success: true; listing: ListingDetailDto } | { success: false; error: string };

/** Adds a photo to an already-existing listing — see ListingsService.addPhoto's own doc comment
 * for why the new photo's URL isn't ready the instant this resolves (variants are generated
 * asynchronously); the caller should wait briefly before refreshing for real, same as rotate. */
export async function addOwnPhotoAction(listingId: string, formData: FormData): Promise<AddPhotoResult> {
  const session = await auth();
  if (!session || !isAccessTokenValid(session.accessToken)) {
    return { success: false, error: "You must be logged in." };
  }

  try {
    const listing = await addOwnListingPhoto(formData, session.accessToken, listingId);
    return { success: true, listing };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to add photo" };
  }
}

export type DeletePhotoResult = { success: true; listing: ListingDetailDto } | { success: false; error: string };

export async function deleteOwnPhotoAction(listingId: string, photoNo: number): Promise<DeletePhotoResult> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "You must be logged in." };

  try {
    const listing = await deleteOwnListingPhoto(session.accessToken, listingId, photoNo);
    return { success: true, listing };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to delete photo" };
  }
}

export type DeleteVideoResult = { success: true; listing: ListingDetailDto } | { success: false; error: string };

// Deleting a video carries no file/body, so — unlike adding one (see lib/videoUpload.ts, which
// must bypass Server Actions' 1MB body limit) — this can be a normal server action.
export async function deleteVideoAction(listingId: string, videoId: string): Promise<DeleteVideoResult> {
  const session = await auth();
  if (!session?.accessToken) return { success: false, error: "You must be logged in." };

  try {
    const listing = await deleteListingVideo(session.accessToken, listingId, videoId);
    return { success: true, listing };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to delete video" };
  }
}

/** Best effort, like every other analytics-adjacent call here: a failure just means the server's
 * delayed sweep sends the message instead. */
export async function releasePostedConfirmationAction(listingId: string): Promise<void> {
  const session = await auth();
  if (!session?.accessToken) return;
  await releasePostedConfirmation(session.accessToken, listingId).catch(() => undefined);
}
