# "Chat on WhatsApp" support link (India)

## Why

Bhavano's WhatsApp Business number, +91 86674 96339, sends every WhatsApp OTP and notification through
MSG91 (`MSG91_WHATSAPP_INTEGRATED_NUMBER`). Until this change, nothing on the site or app let a user start a
chat with it: every `wa.me` link either shared content or messaged a seller. On 2026-12-09 the user started a
Meta One Essential trial on the number to get the verified badge (₹639/month from about 2026-12-16), so the
number is worth putting in front of people who need help.

## Status

Deployed to India web on 2026-12-09, `sha-dda06da1` (PR 276), web service only. After the deploy,
`www.bhavano.com`, `/contact` and `/help` returned 200 with the wa.me link, `api.bhavano.com/health` returned 200,
`/us/contact` had no link, and a browser showed the contact-page and footer links with no console errors. The US
web image was not redeployed because the US shows nothing new. The mobile contact-screen line is in master and
waits for the next app build.

## What changed

- `packages/types/src/legalEntity.ts`: `LEGAL_ENTITY.supportWhatsApp = "+91 86674 96339"`,
  `supportWhatsAppUrl(text?)` (builds `https://wa.me/918667496339`, optional pre-filled text) and
  `SUPPORT_WHATSAPP_GREETING` ("Hi Bhavano, I need help with ").
- Web, India only (`marketCopy().indiaOrganization`):
  - `/contact`: "Prefer WhatsApp? Message us on +91 86674 96339" under the email line.
  - Footer, Company column: "Chat on WhatsApp".
  - `/help`, "Still need help?": "You can also message us on WhatsApp".
  - Organization JSON-LD in `app/layout.tsx`: `contactPoint` becomes an array. The email entry is unchanged and a
    second `ContactPoint` carries `url: https://wa.me/918667496339`. It uses `url`, not `telephone`, because the
    number takes WhatsApp messages, not calls.
- Mobile `app/contact.tsx` (already India-only; the US gets the web page): the same line, opened with
  `Linking.openURL`.

All links are plain `<a target="_blank" rel="noopener noreferrer">` in Server Components. No `"use client"`.

## SEO impact

Additive only: no route, metadata, canonical, robots or sitemap change, and the existing JSON-LD fields are kept.
The footer gains one outbound link on India pages.

## Not done / caveats

- Incoming chats are not handled by the BFF. `whatsapp-webhook.controller.ts` only processes delivery statuses.
  Messages land in the WhatsApp Business app on the team's phone and someone has to read them there.
- The US site shows no WhatsApp link (no US number).
- No WhatsApp Channel exists yet. When one is created, add it to `packages/types/src/socialLinks.ts`.
- The mobile change ships with the next app build. It is not an OTA-only fix unless EAS Update is used.
