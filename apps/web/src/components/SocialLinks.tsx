import { SOCIAL_LINKS, type SocialNetwork } from "@bhavano/types/socialLinks";

/** Inline glyphs (currentColor, 24px grid) — no icon-set dependency, so the footer that is on
 * every page stays light. A Server Component: plain anchors, nothing to hydrate. */
const GLYPHS: Record<SocialNetwork, React.ReactNode> = {
  facebook: (
    <path d="M14 8h2V5h-2.5C11 5 10 6.5 10 8.5V10H8v3h2v7h3v-7h2.2l.5-3H13V8.7c0-.5.3-.7 1-.7z" fill="currentColor" />
  ),
  instagram: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="3.6" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="16.8" cy="7.2" r="1.1" fill="currentColor" />
    </>
  ),
  linkedin: (
    <>
      <rect x="4" y="9" width="3.6" height="11" fill="currentColor" />
      <circle cx="5.8" cy="5.6" r="2" fill="currentColor" />
      <path d="M10 9h3.4v1.6c.6-1.1 1.9-1.9 3.6-1.9 3.1 0 3.5 2.2 3.5 4.5V20h-3.6v-5.9c0-1.2-.1-2.2-1.5-2.2s-1.8 1-1.8 2.3V20H10z" fill="currentColor" />
    </>
  ),
};

/**
 * Icon links to Bhavano's social profiles (list: packages/types/src/socialLinks.ts). Each opens in a
 * new tab and carries an accessible name; `prefetch` is irrelevant as these are external anchors.
 */
export function SocialLinks({ className = "", iconSize = 20 }: { className?: string; iconSize?: number }) {
  return (
    <ul className={`flex items-center gap-3 list-none p-0 m-0 ${className}`} aria-label="Bhavano on social media">
      {SOCIAL_LINKS.map((s) => (
        <li key={s.network}>
          <a
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Bhavano on ${s.label} (opens in a new tab)`}
            title={s.label}
            data-testid={`social-${s.network}`}
            className="inline-flex"
          >
            <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              {GLYPHS[s.network]}
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
