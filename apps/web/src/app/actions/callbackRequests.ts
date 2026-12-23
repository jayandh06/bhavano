"use server";

import type { CallbackRequestCreatedDto, CallbackRequestDto, CallbackRequestInput } from "@bhavano/types/callbackRequest";
import { auth } from "@/auth";
import { confirmCallbackRequest, createCallbackRequest, fetchCallbackRequests, markCallbackContacted } from "@/lib/bff";
import { isAccessTokenValid } from "@/lib/session";

const reason = (error: unknown) => (error instanceof Error && error.message ? error.message : "Something went wrong. Please try again.");

async function token(): Promise<string | undefined> {
  const session = await auth();
  return isAccessTokenValid(session?.accessToken) ? session?.accessToken : undefined;
}

export async function createCallbackRequestAction(
  input: CallbackRequestInput & { fax?: string },
): Promise<({ success: true } & CallbackRequestCreatedDto) | { success: false; error: string }> {
  try {
    // Signed in: their own verified number needs no code.
    return { success: true, ...(await createCallbackRequest({ ...input }, await token())) };
  } catch (error) {
    return { success: false, error: reason(error) };
  }
}

export async function confirmCallbackRequestAction(id: string, code: string): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await confirmCallbackRequest(id, code);
    return { success: true };
  } catch (error) {
    return { success: false, error: reason(error) };
  }
}

/** The owner's requests on one ad, or null when they could not be loaded. Loading them marks them opened. */
export async function fetchCallbackRequestsAction(listingId: string): Promise<CallbackRequestDto[] | null> {
  const accessToken = await token();
  if (!accessToken) return null;
  return fetchCallbackRequests(accessToken, listingId).catch(() => null);
}

export async function markCallbackContactedAction(id: string): Promise<void> {
  const accessToken = await token();
  if (accessToken) await markCallbackContacted(accessToken, id).catch(() => undefined);
}
