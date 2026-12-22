/** Builders answering our invitation to promote a project (the /builders page). India only.
 * See docs/plans/builder-project-ads.md. */

export const BUILDER_CONTACT_EMAIL = "info@bhavano.com";

export const BUILDER_CONSENT_TEXT = "Bhavano may contact me by email or phone about promoting our projects.";

export const BUILDER_SELLS = ["homes", "plots"] as const;
export type BuilderSells = (typeof BUILDER_SELLS)[number];
export const BUILDER_SELLS_LABELS: Record<BuilderSells, string> = {
  homes: "Apartments or villas",
  plots: "Plots in a layout",
};

export interface AdminBuilderLeadDto {
  id: string;
  contactName: string;
  company: string;
  city: string;
  sells: BuilderSells;
  email: string;
  phone: string;
  projectName: string | null;
  companyWebsite: string | null;
  message: string | null;
  createdAt: string;
}

export interface AdminBuilderLeadPage {
  items: AdminBuilderLeadDto[];
  total: number;
}
