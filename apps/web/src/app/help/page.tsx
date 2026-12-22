import Link from "next/link";
import { StaticPageLayout, PageSection } from "@/components/home/StaticPageLayout";
import { FaqGroup, type Faq } from "@/components/home/FaqGroup";
import { marketCopy, spell } from "@/lib/marketCopy";
import { SUPPORT_WHATSAPP_GREETING, supportWhatsAppUrl } from "@bhavano/types/legalEntity";

// Market wording (India's strings unchanged): lib/marketCopy.ts.
const COPY = marketCopy();

export const metadata = {
  title: "Help Centre",
  description: "Answers to common questions about posting, browsing, and managing listings on Bhavano.",
};

const GETTING_STARTED: Faq[] = [
  {
    q: "What is Bhavano, and how is it different from other classifieds sites?",
    a: (
      <>
        {COPY.helpAbout}{" "}
        {COPY.listingsCheckedClaim
          ? "Listings are checked before they go live and our team can take down ones that break the rules. See "
          : "Listings are posted by owners and agents, or added by us from agents' public ads and labeled that way. They are not checked before they appear. See "}
        <Link href="/trust" className="text-green font-bold">
          {COPY.listingsCheckedClaim ? "how we keep listings clean" : "Trust & Safety"}
        </Link>
        {COPY.listingsCheckedClaim ? ", including what we don't verify yet." : " for staying safe and what we do and do not check."}
      </>
    ),
  },
  {
    q: "Do I need an account to browse listings?",
    a: spell("No — browsing and searching listings is open to everyone. You only need to log in to post an ad, favourite a listing, or message a seller."),
  },
  {
    q: "How do I create an account?",
    a: (
      <>
        {COPY.phoneOtpLogin ? (
          <>
            Click <strong>Login</strong> and choose either <strong>Continue with Google</strong> or <strong>Phone
            OTP</strong> (we&apos;ll text you a one-time code). There&apos;s no separate signup step — logging in the
            first time creates your account.
          </>
        ) : (
          <>
            Click <strong>Login</strong> and choose <strong>Continue with Google</strong>. There&apos;s no separate signup
            step — logging in the first time creates your account.
          </>
        )}
      </>
    ),
  },
];

const POSTING: Faq[] = [
  {
    q: "How do I post an ad?",
    a: (
      <>
        Click <strong>+ Post ad</strong>, pick a category, then a transaction type (buy/sell/rent/lease, where
        applicable), fill in the details, review, and post. If your category has a listing fee, you see the amount before you pay.
      </>
    ),
  },
  {
    q: "What can I list?",
    a: COPY.helpWhatCanIList,
  },
  {
    q: "How long does my ad stay live?",
    a: (
      <>
        Ads run for 30 days by default. You can also mark a listing Sold/Rented, or deactivate it early, from{" "}
        <Link href="/my-listings" className="text-green font-bold">
          My listings
        </Link>
        .
      </>
    ),
  },
  {
    q: "Can I edit my ad after posting it?",
    a: (
      <>
        Yes. Open{" "}
        <Link href="/my-listings" className="text-green font-bold">
          My listings
        </Link>{" "}
        and click <strong>Edit</strong> on any listing to change the price, title, specs, category details, or
        status.
      </>
    ),
  },
  {
    q: "I typed a locality but it's not in the suggestions — what happens?",
    a: "If it's a genuinely new area we don't have on file yet, it gets added automatically once you post — you don't need it to already exist.",
  },
];

const BUYING_RENTING: Faq[] = [
  {
    q: "How do I contact a seller or owner?",
    a: 'Open the listing and use "Contact owner" — it starts a message thread with them, which you can carry on from Messages. You\'ll need to be logged in, and we\'ll ask you to sign in at that point if you aren\'t.',
  },
  {
    q: "Can I save a listing to look at later?",
    a: (
      <>
        Yes — tap the heart on any listing card to {spell("favourite")} it (requires login), then view everything you&apos;ve
        saved under{" "}
        <Link href="/favourites" className="text-green font-bold">
          {spell("Favourites")}
        </Link>
        .
      </>
    ),
  },
  {
    q: "Does Bhavano verify listings or sellers?",
    a: (
      <>
        No — Bhavano is a marketplace that connects buyers and sellers directly; we don&apos;t verify ownership,
        condition, or legal title of anything listed. Always verify documents and inspect a property or item in
        person before paying anyone. See our{" "}
        <Link href="/terms" className="text-green font-bold">
          Terms of Service
        </Link>
        .
      </>
    ),
  },
];

const ACCOUNT: Faq[] = [
  {
    q: "How do I update my name or city?",
    a: (
      <>
        Go to your{" "}
        <Link href="/profile" className="text-green font-bold">
          profile page
        </Link>
        . We can auto-detect your city from your browser&apos;s location, but it&apos;s only ever a suggestion to
        review — it&apos;s never saved without you clicking Save.
      </>
    ),
  },
  {
    q: "Where can I see everything I've posted?",
    a: (
      <>
        <Link href="/my-listings" className="text-green font-bold">
          My listings
        </Link>{" "}
        — it shows every ad you&apos;ve posted, its status (active/sold/rented/deactivated), and view/{spell("favourite")}
        counts.
      </>
    ),
  },
  {
    q: "How do I log out?",
    a: "Click your name in the top-right corner and choose Logout.",
  },
];

const SAFETY: Faq[] = [
  {
    q: "Are the listings verified?",
    a: (
      <>
        {COPY.listingsCheckedClaim
          ? "Every listing goes through automated checks before it goes live (banned content, price sense-check and a duplicate-photo check), and our team reviews and can take down listings that break the standards. We don't inspect properties or verify every owner's documents. Details on our "
          : "No. Listings are posted by owners and agents, or added by us from agents' public ads and labeled that way. They are not checked before they appear. We don't inspect properties or verify ownership, and we may remove listings that break our Terms. Tips and what to watch for are on our "}
        <Link href="/trust" className="text-green font-bold">
          Trust &amp; Safety page
        </Link>
        .
      </>
    ),
  },
  {
    q: "How do I report a listing or a user?",
    a: (
      <>
        <Link href="/contact" className="text-green font-bold">
          Contact us
        </Link>{" "}
        with a link to the listing (or its title and city) and what&apos;s wrong — we&apos;ll take a look.
      </>
    ),
  },
  {
    q: "What data does Bhavano collect about me?",
    a: (
      <>
        See our{" "}
        <Link href="/privacy" className="text-green font-bold">
          Privacy Policy
        </Link>{" "}
        for the full details — in short, your account info, anything you post, and your {spell("favourites")}/messages/views.
      </>
    ),
  },
];

export default function HelpPage() {
  return (
    <StaticPageLayout title="Help centre">
      <FaqGroup title="Getting started" items={GETTING_STARTED} />
      <FaqGroup title="Posting an ad" items={POSTING} />
      <FaqGroup title="Buying & renting" items={BUYING_RENTING} />
      <FaqGroup title="Account & profile" items={ACCOUNT} />
      <FaqGroup title="Trust & safety" items={SAFETY} />

      <PageSection heading="Still need help?">
        <p className="m-0">
          Can&apos;t find your answer here?{" "}
          <Link href="/contact" className="text-green font-bold">
            Contact us
          </Link>{" "}
          and we&apos;ll help you out.
          {COPY.indiaOrganization && (
            <>
              {" "}You can also{" "}
              <a
                href={supportWhatsAppUrl(SUPPORT_WHATSAPP_GREETING)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-green font-bold"
              >
                message us on WhatsApp
              </a>
              .
            </>
          )}
        </p>
      </PageSection>
    </StaticPageLayout>
  );
}
