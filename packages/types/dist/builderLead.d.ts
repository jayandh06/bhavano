/** Builders answering our invitation to promote a project (the /builders page). India only.
 * See docs/plans/builder-project-ads.md. */
export declare const BUILDER_CONTACT_EMAIL = "info@bhavano.com";
export declare const BUILDER_CONSENT_TEXT = "Bhavano may contact me by email or phone about promoting our projects.";
export interface AdminBuilderLeadDto {
    id: string;
    contactName: string;
    company: string;
    city: string;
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
