"use server";

import { submitProjectEnquiry } from "@/lib/bff";

export type ProjectEnquiryResult = { success: true } | { success: false; error: string };

export async function submitProjectEnquiryAction(
  slug: string,
  enquiry: { name: string; phone: string; consent: boolean; website?: string },
): Promise<ProjectEnquiryResult> {
  try {
    await submitProjectEnquiry(slug, enquiry);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Couldn't send your enquiry. Please try again." };
  }
}
