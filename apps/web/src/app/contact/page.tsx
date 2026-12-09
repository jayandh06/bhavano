import Link from "next/link";
import {
  LEGAL_ENTITY,
  SUPPORT_WHATSAPP_GREETING,
  entityAddressLines,
  supportWhatsAppUrl,
} from "@bhavano/types/legalEntity";
import { marketCopy } from "@/lib/marketCopy";
import { CONTACT_TOPICS, POST_FOR_ME_MESSAGE, type ContactTopic } from "@bhavano/types/support";
import { auth } from "@/auth";
import { fetchProfile } from "@/lib/bff";
import { isAccessTokenValid } from "@/lib/session";
import { SocialLinks } from "@/components/SocialLinks";
import { ContactForm } from "@/components/home/ContactForm";
import { StaticPageLayout, PageSection } from "@/components/home/StaticPageLayout";

export const metadata = {
  title: "Contact Us",
  description: `Get in touch with ${LEGAL_ENTITY.legalName}, the operator of Bhavano, for support, feedback, or partnership queries.`,
};

const SUPPORT_EMAIL = LEGAL_ENTITY.supportEmail;
// The WhatsApp number is Indian (+91), so only the India site offers it.
const SHOW_WHATSAPP = marketCopy().indiaOrganization;

export default async function ContactPage({
  searchParams,
}: {
  // Reached from the post-ad success screen's "Feedback" link (?topic=posting_feedback&
  // listingUrl=...) as well as directly/logged out — both params are optional and validated
  // below rather than trusted as-is, same as claim/[id]/page.tsx's `via`.
  // `help=post-for-me` is the post-ad form's "Let us post it for you" link (POST_FOR_ME_PATH): the message box starts written.
  searchParams: Promise<{ topic?: string; listingUrl?: string; help?: string }>;
}) {
  const addressLines = entityAddressLines();
  const [sp, session] = await Promise.all([searchParams, auth()]);
  const defaultTopic = CONTACT_TOPICS.includes(sp.topic as ContactTopic)
    ? (sp.topic as ContactTopic)
    : undefined;
  const defaultListingUrl = sp.listingUrl?.trim() || undefined;
  const defaultMessage = sp.help === "post-for-me" ? POST_FOR_ME_MESSAGE : undefined;

  // Phone isn't on the NextAuth session itself (see auth.ts — only id/name/email are), so it's
  // a separate profile fetch. Best-effort: a failure here shouldn't block loading the page, it
  // just means the phone field starts blank instead of prefilled.
  const accessToken = session?.accessToken;
  const profile = isAccessTokenValid(accessToken)
    ? await fetchProfile(accessToken).catch(() => null)
    : null;

  return (
    <StaticPageLayout title="Contact us" updated="26 August 2026">
      <PageSection heading="Registered entity">
        <p className="m-0">
          Bhavano is operated by <span className="text-text font-bold">{LEGAL_ENTITY.legalName}</span>
          {LEGAL_ENTITY.llpin && <> (LLPIN: {LEGAL_ENTITY.llpin})</>}.
        </p>
        {addressLines.length > 0 && (
          <address className="not-italic m-0 mt-2">
            <span className="text-muted">Registered office: </span>
            {addressLines.join(", ")}
          </address>
        )}
        {LEGAL_ENTITY.supportPhone && (
          <p className="m-0 mt-2">
            <span className="text-muted">Phone: </span>
            <a href={`tel:${LEGAL_ENTITY.supportPhone.replace(/\s/g, "")}`} className="text-green font-bold">
              {LEGAL_ENTITY.supportPhone}
            </a>
          </p>
        )}
      </PageSection>

      <PageSection heading="Get in touch">
        <p className="m-0 mb-4">
          Have a question, need help with your account, or want to report a listing? Check our{" "}
          <Link href="/help" className="text-green font-bold">
            Help centre
          </Link>{" "}
          first — if that doesn&apos;t answer it, send us the details below and we&apos;ll get back to
          you as soon as we can. Prefer email? Write to{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-green font-bold">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
        {SHOW_WHATSAPP && (
          <p className="m-0 mb-4">
            Prefer WhatsApp? Message us on{" "}
            <a
              href={supportWhatsAppUrl(SUPPORT_WHATSAPP_GREETING)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-green font-bold"
            >
              {LEGAL_ENTITY.supportWhatsApp}
            </a>
            .
          </p>
        )}
        <ContactForm
          defaultName={session?.user?.name ?? undefined}
          defaultEmail={session?.user?.email ?? undefined}
          defaultPhone={profile?.phone ?? undefined}
          defaultTopic={defaultTopic}
          defaultListingUrl={defaultListingUrl}
          defaultMessage={defaultMessage}
        />
      </PageSection>

      <PageSection heading="What to include">
        <ul className="list-disc m-0 pl-5">
          <li>Account or login issues — the phone number or email your account uses.</li>
          <li>Reporting a listing — a link to the listing (or its title and city) and what&apos;s wrong with it.</li>
          <li>Privacy requests — see our{" "}
            <Link href="/privacy" className="text-green font-bold">
              Privacy Policy
            </Link>{" "}
            for what you can ask us to access or delete.
          </li>
          <li>Anything else — general feedback, partnership queries, or bug reports.</li>
        </ul>
      </PageSection>

      <PageSection heading="Legal">
        <p className="m-0">
          Read our{" "}
          <Link href="/terms" className="text-green font-bold">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-green font-bold">
            Privacy Policy
          </Link>
          .
        </p>
      </PageSection>

      <PageSection heading="Follow us">
        <SocialLinks iconSize={24} className="text-green" />
      </PageSection>
    </StaticPageLayout>
  );
}
