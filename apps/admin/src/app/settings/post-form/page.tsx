import { requireAdmin } from "@/lib/requireAdmin";
import { fetchPostFormSettings } from "@/lib/bff";
import { PostFormSettingsForm } from "@/components/PostFormSettingsForm";
import { FullPageLink } from "@/components/FullPageLink";

export default async function PostFormSettingsPage() {
  const { accessToken } = await requireAdmin();
  const settings = await fetchPostFormSettings(accessToken);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>Post ad form</h1>
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 24px", maxWidth: 760 }}>
          Which version of the post-ad page website visitors see. Each visitor stays in the same group. Admin accounts see the redesigned form by
          default and can switch with the &ldquo;Admin: form version&rdquo; box on the post-ad page; their sessions are kept out of the comparison.
          Anyone can preview a version by adding <code>?form=guided</code>, <code>?form=v2</code> or <code>?form=v1</code> to the post-ad address.
        </p>
        <PostFormSettingsForm initial={settings} />
      </div>
    </div>
  );
}
