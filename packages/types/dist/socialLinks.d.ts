/**
 * Bhavano's own social profiles — the single list the web footer, contact page, transactional
 * emails, the app's About screen and the Organization JSON-LD `sameAs` all read, so a profile
 * is added or changed in one place. Only profiles that are live and ours belong here; no X /
 * YouTube / WhatsApp channel exists yet, so none is listed (add it here when it does).
 */
export type SocialNetwork = "facebook" | "instagram" | "linkedin";
export interface SocialLink {
    network: SocialNetwork;
    label: string;
    url: string;
}
export declare const SOCIAL_LINKS: readonly SocialLink[];
