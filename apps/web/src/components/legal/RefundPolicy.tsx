import Link from "next/link";
import { ENTITY_TAGLINE } from "@bhavano/types/legalEntity";
import { MARKETS, type MarketId } from "@bhavano/types/market";
import { StaticPageLayout, PageSection } from "@/components/home/StaticPageLayout";

/** The date shown on both pages. Change it with the wording. */
export const POLICY_UPDATED = "29 November 2026";
/** The US refund page, which gained the iPhone app's wording after the shared date. */
export const US_REFUND_UPDATED = "30 November 2026";
/** India's refund page, which names the platform fee. The US charges none. */
export const INDIA_REFUND_UPDATED = "5 December 2026";

const contact = (
  <Link href="/contact" className="text-green font-bold">
    Contact page
  </Link>
);

/**
 * Refunds and cancellation, as the owner approved it on 2026-11-29, with India's platform fee added on 2026-12-05 (docs/plans/refund-and-delivery-policy-draft.md). One
 * wording for both markets, except that a market whose apps sell also names the apps, and Apple's subscriptions.
 */
export function RefundPolicy({ marketId }: { marketId: MarketId }) {
  const { androidPaymentsEnabled: androidSells, iosPaymentsEnabled: appleSells } = MARKETS[marketId];
  return (
    <StaticPageLayout title="Refund and cancellation policy" updated={marketId === "us" ? US_REFUND_UPDATED : INDIA_REFUND_UPDATED}>
      <PageSection heading="What this covers">
        <p className="m-0">{ENTITY_TAGLINE}.</p>
        <p className="m-0 mt-2">
          Paid features bought on the Bhavano website{androidSells ? " or Android app" : ""}: Featured ads, Instant Alerts, plans and
          contact credits.{marketId === "in" && " Also the platform fee for publishing an ad, where one applies."}
        </p>
      </PageSection>

      <PageSection heading="When they start">
        <p className="m-0">
          Each is a digital service that starts when your payment is confirmed. Once it has started, the payment is not refundable,
          including when you sell or rent the property, close your ad, or do not use the whole period or all credits.
        </p>
        {marketId === "in" && (
          <p className="m-0 mt-2">
            The platform fee is a one-time charge to publish one ad, and its service starts when the ad is published. It does not make
            the ad Featured, and it does not promise any enquiry, sale or rental.
          </p>
        )}
      </PageSection>

      <PageSection heading="When we refund">
        <p className="m-0">We refund the amount you paid if:</p>
        <ul className="m-0 mt-1 pl-5 list-disc">
          <li>you were charged more than once for the same purchase;</li>
          <li>you were charged and the service did not start, and we cannot start it;</li>
          <li>we removed your ad or ended the service by our own mistake.</li>
        </ul>
        <p className="m-0 mt-2">We do not refund when an ad or account is removed for breaking our Terms of Service.</p>
      </PageSection>

      <PageSection heading="How to ask">
        <p className="m-0">
          Write to us through the {contact} within 7 days of the charge, with the email or phone number on your account and the payment
          date and amount.
        </p>
      </PageSection>

      <PageSection heading="How you are paid back">
        <p className="m-0">
          To the original payment method. We start an approved refund within 7 working days; your bank may take longer to show it. For
          payments made in another currency, your bank&apos;s exchange rate and fees may make the amount differ.
        </p>
      </PageSection>

      <PageSection heading="Cancellation">
        <p className="m-0">
          Purchases on the website are one-time payments and do not renew automatically.
          {appleSells &&
            " Subscriptions bought in the iPhone app renew through Apple: cancel them in your Apple ID settings, and ask Apple for refunds on them."}
        </p>
      </PageSection>
    </StaticPageLayout>
  );
}

/** Delivery (what payment companies call a shipping policy). Everything sold is delivered online. */
export function DeliveryPolicy() {
  return (
    <StaticPageLayout title="Delivery (shipping) policy" updated={POLICY_UPDATED}>
      <PageSection heading="Digital services only">
        <p className="m-0">{ENTITY_TAGLINE}.</p>
        <p className="m-0 mt-2">Bhavano sells only digital services. Nothing is shipped.</p>
      </PageSection>

      <PageSection heading="When you get it">
        <p className="m-0">
          A paid feature is added to your ad or account online, usually within a few minutes of the payment being confirmed. If it has
          not appeared within 24 hours, write to us through the {contact}.
        </p>
      </PageSection>
    </StaticPageLayout>
  );
}
