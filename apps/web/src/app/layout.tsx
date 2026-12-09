import type { Metadata } from "next";
import { Suspense } from "react";
import Script from "next/script";
import { ThemeProvider } from "next-themes";
import { SOCIAL_LINKS } from "@bhavano/types/socialLinks";
import { LEGAL_ENTITY, entityAddressLines, supportWhatsAppUrl } from "@bhavano/types/legalEntity";
import { AuthGateProvider } from "@/components/home/AuthGateProvider";
import { VisitEntryRecorder } from "@/components/home/VisitEntryRecorder";
import { GuestSavesToast } from "@/components/home/GuestSavesToast";
import { BuyCreditsProvider } from "@/components/home/BuyCreditsProvider";
import { BoostProvider } from "@/components/home/BoostProvider";
import { ProfileCompletionBanner } from "@/components/home/ProfileCompletionBanner";
import { UnfinishedAdPrompt } from "@/components/home/UnfinishedAdPrompt";
import { ProfileCompletionDialog } from "@/components/home/ProfileCompletionDialog";
import { JsConfirmation } from "@/components/home/JsConfirmation";
import { LayoutShiftReporter } from "@/components/home/LayoutShiftReporter";
import { InteractionReporter } from "@/components/home/InteractionReporter";
import { SessionUserLink } from "@/components/home/SessionUserLink";
import { SoftNavPageViews } from "@/components/home/SoftNavPageViews";
import { SignupConversionTracker } from "@/components/home/SignupConversionTracker";
import { siteMetaOther } from "@/lib/smartAppBanner";
import { siteRobots } from "@/lib/marketRobots";
import { marketCopy } from "@/lib/marketCopy";
import { adsPrivacyScript } from "@/lib/adsPrivacy";
import { OpenInAppStrip } from "@/components/home/OpenInAppStrip";
import { ImpersonationBanner } from "@/components/home/ImpersonationBanner";
import { VIEWING_AS_COOKIE } from "@/lib/viewingAs";
import { JsonLd } from "@/components/JsonLd";
import { fontVariables } from "./fonts";
import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://local.bhavano.com";
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;
// Meta (Facebook / Instagram) Pixel: page views only. Sign-ups, posted ads and purchases reach Meta server to server (apps/bff/src/ads/meta-capi.ts). Off until the dataset id is set; leave it unset while Tag Manager loads this pixel, or page views are sent twice.
const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;
const GOOGLE_MAPS_JS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_JS_KEY;
const SITE_NAME = "Bhavano";
const ENTITY_ADDRESS_LINES = entityAddressLines();
// Market wording (title, description, language, country): India's strings are unchanged; see lib/marketCopy.ts.
const COPY = marketCopy();
const SITE_TITLE = COPY.siteTitle;
const SITE_DESCRIPTION = COPY.siteDescription;
const SAME_AS = [
  ...SOCIAL_LINKS.map((s) => s.url),
  "https://www.crunchbase.com/organization/bhavano",
  "https://wellfound.com/company/bhavano",
  "https://play.google.com/store/apps/details?id=com.finfolia.bhavano",
  // The India storefront link; the US listing is not confirmed, so the US markup leaves it out.
  ...(COPY.indiaOrganization ? ["https://apps.apple.com/in/app/bhavano/id6811878602"] : []),
];

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s — ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  // India: index, follow. A market that is not launched (the US) is noindex, nofollow: see lib/marketRobots.ts.
  robots: siteRobots(),
  openGraph: {
    siteName: SITE_NAME,
    type: "website",
    locale: COPY.ogLocale,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  // Site-wide meta tags (Meta domain verification, Safari Smart App Banner) — see lib/smartAppBanner.ts.
  other: siteMetaOther(),
};

/** Opens an `if` that skips the GTM and Meta pixel loaders while staff are viewing the site as a
 * user (the marker cookie in lib/viewingAs.ts): their browsing must not count as that user's
 * activity or as ad conversions. Each loader closes the brace. See docs/plans/admin-view-as-user.md. */
const NOT_VIEWING_AS = `if(document.cookie.indexOf(${JSON.stringify(`${VIEWING_AS_COOKIE}=`)})<0){`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={COPY.htmlLang} className={fontVariables} suppressHydrationWarning>
      <head>
        <JsonLd
          data={{
            "@type": "Organization",
            name: SITE_NAME,
            // The name people type and say. Lets search and AI tools tie "Bhavano.com" and "Bhavano" to one brand.
            alternateName: ["Bhavano.com"],
            logo: `${SITE_URL}/logo.png`,
            areaServed: { "@type": "Country", name: COPY.areaServed },
            // Machine-readable brand → registered-entity link, for the automated scrapes that
            // DLT/telco and payment-aggregator verification run against the homepage. India only: the US operating entity
            // is not decided (docs/plans/us-market-expansion.md), so the US markup carries no legal name, address or phone.
            ...(COPY.indiaOrganization && { legalName: LEGAL_ENTITY.legalName }),
            url: SITE_URL,
            description: SITE_DESCRIPTION,
            // The brand's own profiles elsewhere, so search and AI tools can tie them to this site.
            // Only profiles that are live and ours belong here.
            sameAs: SAME_AS,
            ...(COPY.indiaOrganization && ENTITY_ADDRESS_LINES.length > 0 && {
              address: { "@type": "PostalAddress", streetAddress: ENTITY_ADDRESS_LINES.join(", ") },
            }),
            contactPoint: [
              {
                "@type": "ContactPoint",
                contactType: "customer support",
                email: LEGAL_ENTITY.supportEmail,
                ...(COPY.indiaOrganization && LEGAL_ENTITY.supportPhone && { telephone: LEGAL_ENTITY.supportPhone }),
              },
              // WhatsApp chat (India only, +91 number). A url rather than `telephone`: the number takes WhatsApp
              // messages, not calls, and `telephone` would tell search engines to show it as a number to ring.
              ...(COPY.indiaOrganization
                ? [{ "@type": "ContactPoint", contactType: "customer support", url: supportWhatsAppUrl(), availableLanguage: ["English"] }]
                : []),
            ],
          }}
        />
        {GOOGLE_MAPS_JS_KEY && (
          <Script id="google-maps-api-key" strategy="beforeInteractive">
            {`window.__BHAVANO_GOOGLE_MAPS_JS_KEY__=${JSON.stringify(GOOGLE_MAPS_JS_KEY)};`}
          </Script>
        )}
        {/* Sets html[data-android] before first paint so the phone header's Play Store icon can be in the
          * server HTML and shown by CSS. Deciding it after hydration (useIsAndroidBrowser) made the icon
          * appear late and shift the header — same test as isAndroidBrowser in lib/appLinks.ts. */}
        <Script id="android-flag" strategy="beforeInteractive">
          {`var u=navigator.userAgent,d=document.documentElement.dataset;d.android=/Android/i.test(u)&&!/; wv\\)/.test(u)?'1':'0';d.ios=/iPhone|iPad|iPod/i.test(u)||(/Macintosh/i.test(u)&&navigator.maxTouchPoints>1)?'1':'0';`}
        </Script>
        {/* Runs a function once, after the page has loaded and the browser is next idle (at most 2s after load). The Meta
          * Pixel and GTM tags (about 780 KiB of script, ~1.4s of main-thread work in PageSpeed) load through it so they do
          * not compete with hydration. Their queues (fbq stub, dataLayer) fill straight away and replay once the scripts
          * load, so no event is lost. It used to fire on the visitor's first tap/scroll/key (or 3.5s), which put all that
          * work right on top of their first interactions: field INP went from 159 ms to 242 ms after that shipped. See
          * docs/plans/defer-tracking-scripts.md. */}
        <Script id="after-idle" strategy="beforeInteractive">
          {`window.__bhavanoAfterIdle=function(fn){function idle(){if(window.requestIdleCallback)requestIdleCallback(function(){fn()},{timeout:2000});else setTimeout(fn,1000)}if(document.readyState==='complete')idle();else addEventListener('load',idle,{once:true})};`}
        </Script>
        {META_PIXEL_ID && (
          <Script id="meta-pixel" strategy="afterInteractive">
            {`${NOT_VIEWING_AS}!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];window.__bhavanoAfterIdle(function(){s.parentNode.insertBefore(t,s)})}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(META_PIXEL_ID)});fbq('track','PageView');}`}
          </Script>
        )}
        {GTM_ID && (
          <Script id="gtm-loader" strategy="afterInteractive">
            {`${NOT_VIEWING_AS}${adsPrivacyScript(COPY.indiaContent)}(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;window.__bhavanoAfterIdle(function(){f.parentNode.insertBefore(j,f)});})(window,document,'script','dataLayer','${GTM_ID}');}`}
          </Script>
        )}
      </head>
      <body suppressHydrationWarning>
        {GTM_ID && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        )}
        <ThemeProvider attribute="data-theme" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <AuthGateProvider>
            <BuyCreditsProvider>
              <BoostProvider>
                <ImpersonationBanner />
                <JsConfirmation />
                <LayoutShiftReporter />
                <InteractionReporter />
                <SessionUserLink />
                <VisitEntryRecorder />
                {/* useSearchParams inside needs a Suspense boundary; it renders nothing either way. */}
                <Suspense fallback={null}>
                  <SoftNavPageViews />
                </Suspense>
                <SignupConversionTracker />
                <ProfileCompletionBanner />
                <UnfinishedAdPrompt />
                <ProfileCompletionDialog />
                <GuestSavesToast />
                <OpenInAppStrip />
                {children}
              </BoostProvider>
            </BuyCreditsProvider>
          </AuthGateProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
