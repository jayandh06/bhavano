import Link from "next/link";
import { requireAdmin } from "@/lib/requireAdmin";
import {
  fetchBoostPricingSettings,
  fetchPlatformFeeSettings,
  fetchSubscriptionPlanSettings,
  fetchUnpaidAdReleaseSettings,
} from "@/lib/bff";
import { BoostPricingSettingsForm } from "@/components/BoostPricingSettingsForm";
import { PlatformFeeSettingsForm } from "@/components/PlatformFeeSettingsForm";
import { UnpaidAdReleaseSettingsForm } from "@/components/UnpaidAdReleaseSettingsForm";
import { SubscriptionPlanSettingsForm } from "@/components/SubscriptionPlanSettingsForm";
import { adminMarket } from "@/lib/market";

import { FullPageLink } from "@/components/FullPageLink";
export default async function PlansSettingsPage() {
  const { accessToken } = await requireAdmin();
  const market = adminMarket();
  const [boostPricing, subscriptionPlans, platformFee, unpaidAds] = await Promise.all([
    fetchBoostPricingSettings(accessToken),
    fetchSubscriptionPlanSettings(accessToken),
    fetchPlatformFeeSettings(accessToken),
    fetchUnpaidAdReleaseSettings(accessToken),
  ]);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>Plans</h1>
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 24px" }}>
          Platform fee, Feature prices (7, 15 and 30 days, with Instant Alerts included), and subscription tiers (Bhavano Plus,
          Agent/Broker Pro, Seller slot pack) including listing-slot counts. Changes take effect
          immediately — post-ad checkout, the Feature picker, the Instant Alerts modal, the Bhavano
          Plus subscribe button, and the plan comparison page all read these live, and checkout
          charges exactly what&apos;s saved here.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 32, maxWidth: 720 }}>
          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px" }}>Platform fee</h2>
            <PlatformFeeSettingsForm initial={platformFee} marketId={market.id} />
          </section>

          {/* The US takes no payments, so no ad there ever waits for one. */}
          {market.paymentsEnabled && (
            <section>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px" }}>Unpaid ads</h2>
              <UnpaidAdReleaseSettingsForm initial={unpaidAds} />
            </section>
          )}

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px" }}>Feature prices</h2>
            <BoostPricingSettingsForm initial={boostPricing} marketId={market.id} />
          </section>

          {/* No Instant Alerts price section any more: alerts are included in every boost, so there
            * is nothing to price. The setting row and its endpoint remain only for older app builds. */}

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px" }}>Subscription plans &amp; listing slots</h2>
            <SubscriptionPlanSettingsForm initial={subscriptionPlans} currency={market.currencySymbol} />
          </section>

          <section
            style={{
              border: "1px solid var(--border)",
              borderRadius: 10,
              padding: 16,
              background: "var(--surface)",
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>Contact reveal credits</div>
            <p style={{ fontSize: 12, color: "var(--muted)", margin: "0 0 10px" }}>
              Free reveals, credit pack size/price, and expiry — managed on its own page.
            </p>
            <Link href="/settings/contact-reveal" style={{ fontSize: 13, fontWeight: 700, color: "var(--green)" }}>
              Manage contact reveal settings →
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
