import { requireAdmin } from "@/lib/requireAdmin";
import { fetchLoginSettings, fetchMoveToMobileAudience } from "@/lib/bff";
import { LoginSettingsForm } from "@/components/LoginSettingsForm";
import { MoveToMobilePanel } from "@/components/MoveToMobilePanel";
import { FullPageLink } from "@/components/FullPageLink";
import { adminMarket } from "@/lib/market";

export default async function LoginSettingsPage() {
  const { accessToken } = await requireAdmin();
  const [settings, audience] = await Promise.all([fetchLoginSettings(accessToken), fetchMoveToMobileAudience(accessToken)]);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          &larr; Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>Login methods</h1>
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 24px", maxWidth: 680 }}>
          Choose how people can sign in on the website and in the apps. Closing or narrowing Google / Apple sign-in is a way to stop fake accounts made with throwaway email
          addresses from collecting owners&rsquo; contact details. See docs/plans/email-login-switch.md.
        </p>
        <LoginSettingsForm initial={settings} marketChannels={[...adminMarket().otpChannels]} />
        <MoveToMobilePanel audience={audience} />
      </div>
    </div>
  );
}
