import { LEGAL_ENTITY } from '@bhavano/types/legalEntity';
import { SOCIAL_LINKS } from '@bhavano/types/socialLinks';

/** Brand colours, copied from apps/web's globals.css light theme rather than imported: this is a
 * different runtime with no CSS pipeline, and email needs literal hex anyway. Light-theme values
 * only — an email cannot follow the reader's site theme, and every client renders it differently. */
const GREEN = '#0b3d2e';
const ON_GREEN = '#efe9dc';
const TEXT = '#1a1a1a';
const MUTED = '#6b6b6b';
const BORDER = '#e4e0d8';
const PAGE_BG = '#f6f4ef';

export interface EmailButton {
  label: string;
  url: string;
}

export interface EmailLayoutInput {
  /** Shown under the logo, as the email's own heading. */
  heading: string;
  /** Paragraphs, in order. Plain text — escaped, so a listing title with an ampersand or a quote
   * in it cannot break the markup or inject anything. */
  paragraphs: string[];
  /** A one-time code shown large and boxed, after the paragraphs and before any button — for the
   * verification email, where the code is the entire point of the message and must be readable
   * at a glance and easy to copy. Escaped like everything else. */
  code?: string;
  /** One button, or several stacked — the first is the primary (filled), the rest outlined. More
   * than one exists for the Boost promotion, which offers Boost and Boost + Instant Alerts as two
   * separate destinations rather than a link buried in a sentence. */
  button?: EmailButton | EmailButton[];
  /** The one-line summary inbox lists show beside the subject. Without it, clients fall back to
   * scraping the first text they find, which is usually the logo's alt text. */
  preheader: string;
}

/** Escapes text destined for HTML. Listing titles and user names both reach these emails, and
 * neither is trusted markup. */
function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function siteUrl(): string {
  return process.env.PUBLIC_SITE_URL ?? 'https://www.bhavano.com';
}

/**
 * Wraps message content in the branded shell every Bhavano email shares.
 *
 * Written the way email has to be written rather than the way a page would be: tables for layout
 * and styles inline on every element, because Outlook renders through Word's HTML engine, which
 * ignores most of a stylesheet and much of flexbox. A `<style>` block would be silently dropped by
 * several clients, so nothing here depends on one.
 *
 * Colours are stated explicitly on both background and text of every block. Clients that
 * force-darken an email invert unspecified backgrounds while leaving text alone, which is how
 * "black on black" happens.
 *
 * Callers pass plain paragraphs; the caller also builds a plain-text version for the same message,
 * since a mail with no text/plain part scores worse with spam filters and is unreadable in clients
 * that prefer text.
 */
export function renderEmail(input: EmailLayoutInput): string {
  const { heading, paragraphs, button, preheader, code } = input;
  const site = siteUrl();
  // Text links, not icon images: many clients block remote images by default.
  const socialLinksHtml = SOCIAL_LINKS.map(
    (l) => `<a href="${esc(l.url)}" style="color:${GREEN};text-decoration:none;font-weight:bold;">${esc(l.label)}</a>`,
  ).join(' &nbsp;�&nbsp; ');

  const body = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${TEXT};">${esc(p)}</p>`,
    )
    .join('');

  // The code sits in a single-cell table for the same reason the buttons do: a bare styled <div>
  // loses its background and padding in Outlook. Monospace with wide letter-spacing so the six
  // digits read as separate characters (and 0/O, 1/l are never confused).
  const codeBlock =
    code === undefined
      ? ''
      : `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;">
         <tr>
           <td align="center" bgcolor="${PAGE_BG}" style="background-color:${PAGE_BG};border:1px solid ${BORDER};border-radius:10px;padding:16px 28px 16px 36px;font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:bold;letter-spacing:8px;color:${GREEN};">${esc(code)}</td>
         </tr>
       </table>`;

  // A "bulletproof" button: a table cell with a background colour and a link filling it. A styled
  // <a> alone loses its background in Outlook and collapses to bare underlined text.
  //
  // Each button gets its own single-cell table stacked under the last rather than two cells in one
  // row: side-by-side buttons wrap unpredictably at phone width in the clients that support them
  // at all, and a second choice that lands half off screen is worse than one under the other.
  const buttons = button === undefined ? [] : Array.isArray(button) ? button : [button];
  const cta = buttons
    .map((b, i) => {
      // The first is the recommended action, the rest are alternatives — filled vs outlined, the
      // same relationship the app's own primary/secondary buttons have.
      const primary = i === 0;
      const bg = primary ? GREEN : '#ffffff';
      const fg = primary ? ON_GREEN : TEXT;
      return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:${i === 0 ? '8px' : '0'} 0 ${i === buttons.length - 1 ? '24px' : '10px'};">
         <tr>
           <td align="center" bgcolor="${bg}" style="border-radius:8px;border:1px solid ${primary ? GREEN : BORDER};">
             <a href="${esc(b.url)}" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:bold;color:${fg};text-decoration:none;border-radius:8px;">${esc(b.label)}</a>
           </td>
         </tr>
       </table>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:${PAGE_BG};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${PAGE_BG};padding:24px 12px;">
  <tr>
    <td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid ${BORDER};border-radius:12px;">
        <tr>
          <td style="padding:28px 32px 20px;border-bottom:1px solid ${BORDER};">
            <a href="${site}" style="text-decoration:none;">
              <img src="${site}/logo.png" width="40" height="40" alt="Bhavano" style="display:inline-block;vertical-align:middle;border:0;border-radius:9px;">
              <span style="display:inline-block;vertical-align:middle;margin-left:10px;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:bold;color:${GREEN};">Bhavano</span>
            </a>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 32px 8px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
            <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:600;color:${TEXT};">${esc(heading)}</h1>
            ${body}
            ${codeBlock}
            ${cta}
          </td>
        </tr>
        <tr>
          <td style="padding:20px 32px 28px;border-top:1px solid ${BORDER};font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:${MUTED};">
              <a href="${site}" style="color:${GREEN};text-decoration:none;font-weight:bold;">Browse listings</a> &nbsp;·&nbsp;
              <a href="${site}/post" style="color:${GREEN};text-decoration:none;font-weight:bold;">Post an ad</a> &nbsp;·&nbsp;
              <a href="${site}/help" style="color:${GREEN};text-decoration:none;font-weight:bold;">Help</a>
            </p>
            <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:${MUTED};">
              Follow us: ${socialLinksHtml}
            </p>
            <p style="margin:0;font-size:12px;line-height:1.6;color:${MUTED};">
              ${esc(LEGAL_ENTITY.brand)} is a product of ${esc(LEGAL_ENTITY.legalName)}.<br>
              Questions? Reply to this email or write to
              <a href="mailto:${LEGAL_ENTITY.supportEmail}" style="color:${MUTED};">${LEGAL_ENTITY.supportEmail}</a>.
            </p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}
