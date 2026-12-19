# Admin "View as user" (impersonation) on web and mobile

Status: phase 1 (BFF + web + admin) deployed to India and the US on 2026-12-08 (`sha-a7d606c7`, migration `20261208120000_impersonation_sessions` applied on both databases). Not yet tried end to end in production.
Phase 2 (mobile app): admin and website parts deployed to India and the US on 2026-12-19 (`sha-e9df0e85`, no migration, BFF unchanged). The app part is not released: a test-only Android build (GitHub Actions run 50445706291, `preview` profile) is ready for a phone test first. See the two "As built" sections at the end for where each differs from the design.

## Why

When a user reports "my ad isn't showing", "I can't see my messages" or "the app is asking me to
pay again", staff can only read rows in the admin site and guess what the user's screens look like.
Many bugs depend on the user's own state: their city, role, listings in odd statuses, Featured or
Boost history, saved searches, a pending checkout, a half-filled profile, the market they're on.
Staff need to open the real web site and the real app *as that user* and see exactly what they see.

This sits next to [admin-assisted-posting.md](admin-assisted-posting.md), which deliberately says
"admins moderate, they don't post on behalf of users". This plan keeps that line: **viewing is
read-only**. An admin can look at everything the user sees but cannot send, pay, post, edit or
delete as them. Anything that needs a change still goes through the existing admin tools or the
consent-first assisted-posting flow.

## How sign-in works today (what this builds on)

- **BFF** (`apps/bff/src/auth/auth.service.ts`, `issueSession`): a stateless JWT
  `{ sub, role }`, 30-day TTL for users, 90-day for admins. Clients renew it through
  `POST /auth/refresh` once it's a day old. Nothing is stored server-side, so a token can't be
  revoked (see the comment on `ADMIN_TOKEN_TTL`).
- **Guards** (`apps/bff/src/auth/guards/auth.guard.ts`): `AuthGuard`, `OptionalAuthGuard` and
  `AdminGuard` all trust the token's claims with no DB read.
- **Web** (`apps/web/src/auth.ts`): NextAuth with `phone-otp` and `google-one-tap` Credentials
  providers. The BFF token is kept in the NextAuth JWT cookie as `accessToken`, and the `jwt`
  callback renews it when it's due.
- **Admin** (`apps/admin/src/auth.ts`): a separate Next app on its own host, Google sign-in, its
  own NextAuth cookie. So an admin's web session on `www.bhavano.com` and their admin session are
  already independent.
- **Mobile** (`apps/mobile/src/context/HomeSheetsProvider.tsx`): the BFF token lives in
  SecureStore under a per-market key (`tokenKey()`), renewed by `renewSessionIfDue`. A 401 ends
  the session through `setUnauthorizedHandler`.

## Design

### 1. BFF: an impersonation token

**New table `ImpersonationSession`**

| column | notes |
|---|---|
| `id` | cuid, also the token's `sid` claim |
| `adminId` | the staff user who started it |
| `targetUserId` | the user being viewed |
| `reason` | required free text, for example "ticket: listing not visible in Jaipur" |
| `platform` | `web` or `app` |
| `handoffCodeHash` | one-time code, see below; nulled once used |
| `handoffExpiresAt` | 2 minutes after creation |
| `startedAt`, `expiresAt` | `expiresAt` = start + 60 minutes |
| `endedAt`, `endedBy` | set by "End" in the banner, by the admin site, or by expiry |

**`POST /admin/users/:id/impersonate`** (AdminGuard), with body `{ reason, platform }`:

- Refuses a target that is an admin, deleted, or merged away (resolve through
  `accountMerge.resolveActiveUserId`, the same as `refresh` does).
- Creates the row and returns a **one-time handoff code**, not a token. The code is random,
  stored hashed, and lives 2 minutes. That keeps a long-lived credential out of URLs, browser
  history and QR codes, in line with the "no ids in URLs" rule. The code is opaque and carries no
  user data.

**`POST /auth/impersonation/exchange`** (no auth), with body `{ code }`:

- Exchanges the code once for a JWT `{ sub: targetUserId, role: 'user', imp: adminId, sid }`
  with a **60-minute** TTL.

**Guard changes** (`extractUser` gains `impersonatedBy` and `sessionId`):

- For a token with `imp`, look up the `ImpersonationSession` (cache it in memory for about 30
  seconds) and reject it if the session has ended. This is the one place we accept a DB read,
  because "End session" has to actually end it. Normal tokens are unchanged.
- `AdminGuard` rejects any `imp` token, even though `role` is already `user`. This is a belt and
  braces check.

**Read-only enforcement**: a global `ImpersonationReadOnlyGuard` (an `APP_GUARD` that runs after
auth). For an `imp` token:

- Allow `GET` and `HEAD`.
- Reject every other method with `403 { code: 'IMPERSONATION_READ_ONLY' }`.
- A short allowlist of harmless POSTs that are only "reads with a body", such as search endpoints
  that use POST, if any turn up. Each one needs a comment saying why it's allowed.

That one rule already blocks the dangerous side effects found in the code:

- `POST /conversations/:id/read`: an admin opening a thread must not mark the user's messages as
  read.
- `POST /conversations/:id/messages`, checkout and order creation, listing create, edit and close,
  profile edits, saved searches, favourites, reports and blocks.
- `POST /users/me/push-tokens`: otherwise the staff phone would start receiving *that user's*
  push notifications.
- `POST /auth/refresh`: also rejected explicitly in `AuthService.refresh`. An impersonation session
  never renews; it simply ends after 60 minutes.

**Side effects that happen on reads, or on endpoints that clients call without asking.** Each one
is suppressed when `req.user.impersonatedBy` is set:

- Listing view counting and `ListingView` rows, so the user's and other owners' stats stay clean.
- Page-visit and analytics session writes (`analytics.service.ts`). Skip them, or tag them
  `isStaff` so they drop out of every report.
- Last-active or "seen" timestamps on the user, if any are touched in GETs.
- `LoginEvent`: do not write a login for the target user. Write an `impersonation_start` event
  instead (see Audit).
- Google Ads and Meta conversion uploads. They are already tied to signup and payment, which
  can't happen in read-only mode, but assert it in a test.

**Audit**

- The `ImpersonationSession` row is the record of who viewed whom, when, why, and for how long.
- Structured logs: `impersonation_start`, `impersonation_end` and `impersonation_denied_write`,
  each with `adminId`, `targetUserId` and `sid` (Loki, as in
  [bff-loki-grafana-logging.md](bff-loki-grafana-logging.md)). Every request made with an `imp`
  token is also logged with `impersonatedBy`, so "what did staff look at" can be answered.
- Admin site, on the user page: a "Viewed by staff" list showing who, when, reason and duration.

### 2. Admin site: "View as user"

On `apps/admin/src/app/users/[id]`, add a **View as user** button. It opens a small dialog with a
required reason and a choice:

- **Web**: calls the endpoint with `platform: 'web'` and opens
  `https://www.bhavano.com/impersonate?code=<code>` (or the `/us` equivalent for the US market) in
  a new tab. The dialog suggests using a private window or a separate browser profile, because
  the user session *replaces* whatever session the admin has on the public site in that browser.
  The admin session isn't touched; it's a different host.
- **App**: calls the endpoint with `platform: 'app'` and shows a QR code of
  `bhavano://impersonate?code=<code>` (plus the https universal/app link form). Staff scan it with
  a test phone. The code expires in 2 minutes; a "new code" button makes another.
- An **End** button for any active session of this user, and the "Viewed by staff" history.

The US admin site ([us-admin-site.md](us-admin-site.md)) gets the same thing against the US BFF.
Each market's BFF issues its own sessions.

### 3. Web: accept the handoff and show a banner

- **`apps/web/src/app/impersonate/page.tsx`**:
  - A thin page that sets `robots: { index: false, follow: false }`.
  - It isn't linked from anywhere, isn't added to the sitemap, and robots.txt is not touched.
  - It posts the code to a new NextAuth Credentials provider `impersonation`, whose `authorize`
    calls `/auth/impersonation/exchange`, then redirects to `/`.
- **In `auth.ts`**:
  - Carry `impersonatedBy`, `targetName` and `expiresAt` into the NextAuth token and session.
  - Skip `isAccessTokenDueForRenewal` and refresh for impersonation tokens.
  - Cap the cookie at the token's 60 minutes.
- **`ImpersonationBanner`**: a small client leaf rendered from the root layout only when
  `session.impersonatedBy` is set. It is a sticky, high-contrast bar that reads "Viewing as
  <name> (read-only) · ends in 42 min · End". "End" calls `/auth/impersonation/end` and signs out.
- **Write attempts**: a 403 with `IMPERSONATION_READ_ONLY` shows a toast ("Read-only while viewing
  as a user") instead of the generic error. Buttons stay visible, so staff see exactly the user's
  UI, including the buttons they would press.
- **Analytics**: GTM, GA4 and Meta pixel don't load for an impersonated session. A staff browsing
  session must not show up as user activity or ad conversions. This is one conditional in the
  layout that already defers tracking scripts ([defer-tracking-scripts.md](defer-tracking-scripts.md)).

**SEO impact: none for crawlers.**

- Crawlers never have an impersonated session.
- The banner is a client leaf that renders nothing otherwise, so no page or layout becomes a
  client component.
- `/impersonate` is noindex, not in the sitemap, and robots.txt is unchanged.
- No existing URL changes.

### 4. Mobile app: deep link and a stashed session

- **Deep link** `bhavano://impersonate?code=…` (and the `https://www.bhavano.com/impersonate` app
  link, which already resolves to the web page if the app isn't installed):
  1. Confirm on a full-screen sheet: "View the app as <name>? Read-only, 60 min."
  2. Exchange the code.
  3. **Stash** the current token under `impersonation-stash:<market>` in SecureStore.
  4. Put the impersonation token in place.
- **Banner**: the same sticky bar at the top of the app, with "End".
  - Ending restores the stashed token, or signs out if there wasn't one, and calls the end
    endpoint.
  - The same restore happens when the token expires (the unauthorized handler sees an
    impersonation token and restores instead of showing "session expired").
- **Turned off in impersonation mode**:
  - push-token registration, which the BFF also rejects;
  - Firebase Analytics events, which the app campaign optimises on
    ([firebase-analytics-and-app-campaign.md](firebase-analytics-and-app-campaign.md));
  - `renewSessionIfDue`;
  - the install referrer and attribution calls.
- **Shipping**: it's all JS, so it can go out as an OTA update for current binaries, the way
  [photo-format-app-ota.md](photo-format-app-ota.md) did. The deep-link route needs a check that
  the existing scheme and intent filters already route `impersonate` (the scheme is declared in
  `app.config.js`). If they don't, it needs a store build, which means GitHub Actions for Android
  and EAS for iOS.
- **Market**: the code tells the app which market's BFF to call. If the target is a US user, the
  app switches market for the session, which [mobile-market-switch.md](mobile-market-switch.md)
  supports, and switches back on End.

### 5. Privacy and policy

- **Decided (2026-12-08): show everything.** Staff see the user's private data as the user does,
  including **message threads with other users** (unblurred), phone numbers revealed to them, and
  payment history. The alternative was to blur message bodies with a reveal that is logged per
  thread; it was rejected in favour of full visibility for debugging.
  - This **requires a privacy policy line before launch**, in both the India and US policies
    ([us-legal-pages.md](us-legal-pages.md)). For example: "Authorised Bhavano staff may view your
    account, including your messages, to resolve issues and keep the service safe."
  - The `ImpersonationSession` audit record and the request logs are what make this acceptable.
    Every viewing is attributable to a named admin with a reason.
- Only `role: admin` can start a session. If the team grows, add a separate
  `canImpersonate` permission rather than giving it to every admin.
- No impersonation of admins. Sessions last at most 60 minutes and the reason is required.

## Phasing

1. **BFF + web (about 3–4 days)**: the table and migration, the two endpoints and the end endpoint,
   the guard changes, the read-only guard, the read side-effect suppression, the admin button for
   Web, the web `/impersonate` route, the banner and analytics suppression, and the privacy policy
   line from section 5, which must be live before the feature is switched on. Tests:
   - an `imp` token is rejected by `AdminGuard`;
   - every non-GET returns 403;
   - `refresh` is rejected;
   - an ended session gets a 401;
   - a code can only be used once and expires;
   - views and visits are not recorded;
   - admins cannot be targeted.
2. **Mobile (about 2–3 days)**: the deep link, the stash and restore, the banner, analytics and
   push suppression, and the QR code in admin. Ship by OTA if the scheme route works, otherwise
   with the next store release.
3. **Later, only if needed**: "act as user" writes behind a second, explicit confirmation.
   **Not recommended.** Assisted posting and the existing admin edit tools cover the real cases
   without making staff actions indistinguishable from the user's own.

## Rejected alternatives

- **Sign in with the user's OTP or have them share their screen.** It needs the user online and
  willing, it's slow, and you can't reproduce a problem after the fact.
- **An admin-only "preview" page that re-renders user screens inside the admin site.** It would
  drift from the real web and app UI, which is exactly where the bugs are.
- **Minting a normal 30-day user token for the admin.** It can't be revoked, nothing would show
  it's staff, and writes and push registration would quietly act as the user.
- **Putting the JWT itself in the link or QR.** That is a bearer credential in browser history and
  photos. Use the one-time 2-minute code instead.

## As built (phase 1, 2026-12-08)

Where the build differs from the design above, or fills it in:

- **BFF**
  - `ImpersonationSession` table (migration `20261208120000_impersonation_sessions`, additive).
  - `ImpersonationService` and `ImpersonationController` live in `apps/bff/src/impersonation/`.
    The module is `@Global` so every module's `AuthGuard` can check sessions.
  - Endpoints:
    - `POST /admin/users/:id/impersonate` (reason of 5–500 characters, `platform` web|app).
    - `GET /admin/users/:id/impersonations` (last 50).
    - `POST /admin/impersonations/:sid/end`.
    - `POST /auth/impersonation/exchange`, throttled to 10 a minute.
    - `POST /auth/impersonation/end`. This is the one write a viewing token may make. It reads the
      token itself instead of using `AuthGuard`.
  - **Read-only rule**: it lives inside `AuthGuard` / `OptionalAuthGuard`, not in a separate global
    guard, because those are where the token is read.
    - For a token with `imp` + `sid`, anything but GET/HEAD gets `403 { code: IMPERSONATION_READ_ONLY }`
      and an `impersonation_denied_write` log line.
    - `OptionalAuthGuard` refuses writes too instead of falling back to anonymous. Otherwise
      `POST /listings/:id/view` would count an anonymous view.
    - An ended session gets a 401 from `AuthGuard` and is served anonymously on reads by
      `OptionalAuthGuard`.
    - `AdminGuard` never admits a viewing token.
    - A plain token's path is unchanged: synchronous, with no DB read.
  - **Session check**: the "is this session still on" result is cached in memory for 15 seconds.
    "End" on the same BFF process clears it at once.
  - **Logging**: the request logs carry `impersonatedBy` and `impersonationSessionId`. The events
    `impersonation_created`, `impersonation_start` and `impersonation_end` are logged too.
  - **No extra suppression was needed on reads.** Every side effect found is a write, and those are
    refused:
    - marking messages read (`POST /conversations/:id/read`);
    - view counting (`POST /listings/:id/view`);
    - push-token registration;
    - `refresh` and `logout`;
    - `link-session`.
  - **Not covered: the message WebSocket** (`MessagingGateway`). It still accepts a viewing token. It
    is push-only (no writes), but a socket opened during the session stays connected after End until
    the page reloads.
- **Admin site** (`ViewAsUserPanel` on `/users/[id]`)
  - It has a reason field and "Open website", plus the "Viewed by staff" list with "End now".
  - The one-time code goes in the **URL fragment** (`/impersonate#code=…`), not the query, so it never
    reaches a server log or a Referer.
  - The public site address is `PUBLIC_SITE_URL` (new, optional; default `https://www.bhavano.com`),
    under the market's base path.
  - The app/QR option came in phase 2 (below).
- **Web**
  - `/impersonate` is a noindex page with a client leaf (`ImpersonateHandoff`). The leaf reads the
    fragment, strips it from history, and calls `startViewingAsAction`. That action signs in through
    a new `impersonation` Credentials provider and sets the marker cookie.
  - **Marker cookie**: `bhavano_viewing_as` (`_us` on the US build). It is not httpOnly and holds
    only the expiry and the display name. It drives three things:
    - `ImpersonationBanner`, a client leaf in the root layout that reads the cookie after hydration.
      The layout stays static and makes no `auth()` call.
    - An `if` around the GTM and Meta pixel inline loaders.
    - Middleware and `/api/analytics/pageview` skipping visit and page-view logging.
  - **SEO**: no page became a client component, metadata is unchanged, there is no new URL apart from
    the noindex `/impersonate`, and the sitemap and robots.txt are untouched.
  - **Session end**:
    - The NextAuth `jwt` callback returns null once the viewing session has expired, which clears the
      session cookie.
    - Renewal is skipped for viewing sessions.
    - The banner calls `endViewingAsAction` at expiry or on End. That action ends the session on the
      BFF, clears the cookie, and signs out.
  - **Read-only toast**: no special one. A refused write shows the BFF's message ("Read-only while
    viewing as a user") through each form's existing error display.
- **Privacy policy**
  - The line was added to India web (`app/privacy`), US web (`UsPrivacy`) and the app's
    `app/privacy.tsx`, all dated 8 December 2026.
  - The app copy reaches users only with the next app update.

Not verified / not done:

- Not tried end to end in production after the 2026-12-08 deploy.
- The read-only refusal has not been checked against every web form's error display.
- WebSocket hardening (see above).

## As built (phase 2, the mobile app, 2026-12-19)

- **Link**: the QR code holds `https://www.bhavano.com/impersonate#app=1&market=in|us&code=…`, not `bhavano://`, which many Android
  cameras will not open.
  - Never under `/us`: iPhones are told not to hand the app `/us` links (`apple-app-site-association`). `market` says whose server it is.
  - If the phone opens it in the browser, `/impersonate` sees `app=1`, leaves the code unused and offers "Open in the app"
    (`bhavano://impersonate?market=…&code=…`).
  - A website handoff link opened on a phone with the app lands on the same confirm screen.
  - The app reads it in `src/lib/viewAsLink.ts`, before the "this link is for the other country" check.
- **Confirm** (`app/impersonate.tsx`): does not name the user, since the app only learns who it is from the exchange.
- **No stash**: instead of moving the phone's own token aside, the viewing token is stored under its own name (`bhavano.viewingAs`,
  SecureStore) and takes priority while it is there. The phone's own session is never touched, so a crash cannot lose it.
  (`src/lib/viewingAs.ts`, `viewingAsState.ts`, used by `HomeSheetsProvider`.)
- **Start and end redraw the whole app** through `MarketRoot`, with a blank frame and an empty query cache, as a country switch does.
  Without the blank frame the old screen came back for a moment and could open the login sheet.
- **Country**: the code is exchanged on the other country's server first, then the app switches, and switches back on End. The viewed
  country's own account is never shown in between. Changing country by hand ends the viewing.
- **Ends** by End, Logout, the hour, or a 401 (ended from admin). The last two show "Viewing ended". After a restart a session still
  running carries on.
- **Off while viewing**: push registration, notification taps, session renewal, Firebase collection, page views and the visit link, the
  install referrer, moving this phone's saved homes onto the account, Apple purchases, and the two prompts that could block the screen
  (missing name, missing phone).
- **Read-only**: the server refuses changes as in phase 1. The app itself also refuses changes it would send without a token
  (a login code, a support message), which the server cannot recognise.
- **Socket**: the app closes it when a viewing starts or ends, so the phase 1 WebSocket gap does not apply here.
- **Admin**: "Show app code" with a two-minute countdown, "New app code", and a direct link for someone already on the phone.

Shipping: JavaScript only, no new native module, so it can go over the air to the version in `app.config.js` or with the next store
version. Deploy web and admin as well; the BFF is unchanged. Older apps open the link on their "not found" screen.

Checked in a browser build of the app against a stand-in server: start, End, expiry, a dead code, a refused favourite, and a US user viewed
from India and back. The admin panel and the website fallback were checked the same way.

Not verified:

- A real phone: scanning the code, the link opening the app on Android and iPhone, SecureStore, and Firebase collection going off and on.
- The real BFF together with the app.
- Draft ads: the post screen while viewing shows this phone's own saved draft, not the user's.
