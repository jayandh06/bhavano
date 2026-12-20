"use server";

import { submitBuilderLead } from "@/lib/bff";

export type BuilderLeadInput = {
  contactName: string;
  company: string;
  city: string;
  sells: string;
  email: string;
  phone: string;
  projectName?: string;
  companyWebsite?: string;
  message?: string;
  consent: boolean;
  fax?: string;
};

export async function submitBuilderLeadAction(lead: BuilderLeadInput): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await submitBuilderLead(lead);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Couldn't send your details. Please try again." };
  }
}
