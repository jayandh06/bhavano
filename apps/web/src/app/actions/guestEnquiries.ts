"use server";

import type { GuestEnquiryInput } from "@bhavano/types/guestEnquiry";
import { confirmGuestEnquiry, createGuestEnquiry } from "@/lib/bff";

const reason = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");

export async function createGuestEnquiryAction(
  enquiry: GuestEnquiryInput & { fax?: string },
): Promise<{ success: true; id: string } | { success: false; error: string }> {
  try {
    return { success: true, id: (await createGuestEnquiry({ ...enquiry })).id };
  } catch (error) {
    return { success: false, error: reason(error) };
  }
}

export async function confirmGuestEnquiryAction(id: string, code: string): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await confirmGuestEnquiry(id, code);
    return { success: true };
  } catch (error) {
    return { success: false, error: reason(error) };
  }
}
