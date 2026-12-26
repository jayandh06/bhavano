import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { createHash } from 'crypto';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { logThirdPartyCall } from '../logging/thirdPartyCallLogger';
import { adsDestination, adsPhone, PLATFORM_FEE_CONVERSION_ACTION_ID } from './ads-destination';

/** Fixed, permanent conversion action ids for this account's two UPLOAD_CLICKS actions —
 * created once by ads_create_offline_conversion_actions.py, not worth re-resolving on every
 * call. Same treatment as gtm_build.py's ADS_CONVERSION_LABELS. Distinct from (and not a
 * replacement for) the older WEBPAGE-type "New registration"/"Post ad success" actions, which
 * type doesn't support events:ingest — see
 * docs/plans/server-side-google-ads-conversion-upload.md. */
export const NEW_REGISTRATION_CONVERSION_ACTION_ID = '7750776144';
export const POST_AD_SUCCESS_CONVERSION_ACTION_ID = '7750575968';
/** A seeker unlocking an owner's phone number (ContactReveal). Created 2026-11-21 as a SECONDARY
 * action (not used in bidding) by ads_create_offline_conversion_actions.py. */
export const SEEKER_CONTACT_UNLOCK_CONVERSION_ACTION_ID = '7912011079';

/**
 * Purchase upload actions, created 2026-09-20 by ads_create_offline_conversion_actions.py.
 *
 * They exist because the client-side WEBPAGE tags only fire in a browser: nine boost purchases
 * from `google/cpc` clicks — every one with a gclid on file — were recorded by Ads as zero
 * conversions, because the buying happens in the mobile app and in checkout flows a tag can miss.
 * Uploading from the Razorpay webhook instead catches every paid purchase regardless of platform,
 * ad blocker or closed tab, with the exact amount charged.
 */
export const PURCHASE_CONVERSION_ACTION_IDS: Record<string, string> = {
  listing_boost: '7781548730',
  // Only when the payment includes Featured; the fee on its own has its own action, see purchaseConversionActionId.
  listing_publish: '7781548730',
  // Its own action (7781544854) was removed on 2026-10-05: Instant Alerts is no longer sold
  // separately, it comes with every boost, and only old app builds can still buy it standalone.
  // See docs/plans/google-ads-conversion-goals-cleanup-2026-10.md.
  instant_alerts: '7781548730',
  contact_reveal_credits: '7781653126',
  // The three subscription tiers share one action, matching how the client-side tag already
  // reports them — GA4 still separates them by `tier`.
  buyer_premium: '7781648601',
  agent_pro: '7781648601',
  seller_slot_pack: '7781648601',
};

export { PLATFORM_FEE_CONVERSION_ACTION_ID };

/** The action a payment is reported to. A posting fee paid together with Featured (`boostDays` set) stays on "Boost purchase" with
 * the whole amount, fee included, so that action counts every Featured sale. One payment is one conversion: it is not split. */
export function purchaseConversionActionId(payment: { purpose: string; boostDays: number | null }): string | undefined {
  if (payment.purpose === 'listing_publish' && !payment.boostDays) return PLATFORM_FEE_CONVERSION_ACTION_ID;
  return PURCHASE_CONVERSION_ACTION_IDS[payment.purpose];
}

interface UploadClickConversionInput {
  /** Optional — Google's own guidance for this account was "you are only importing events that
   * have both user-provided data and a click ID; send all events that have user-provided data,
   * regardless of click ID" (Enhanced Conversions can match a hashed email/phone against Google's
   * own identity graph without a gclid at all). `adIdentifiers` is only included in the request
   * when this is present; the call still proceeds on `email`/`phone` alone. */
  gclid?: string;
  conversionActionId: string;
  /** Dedup key: a repeated ingest with the same transactionId (within the same conversion
   * action) updates the existing event rather than creating a second one, so retries can't
   * double-count. Derive it from the business event's own identity (e.g. `signup-${user.id}`),
   * not a timestamp — unambiguous regardless of exact call timing. */
  transactionId: string;
  /** The business event's own timestamp (e.g. User.createdAt) — never "now". */
  eventTimestamp: Date;
  email?: string | null;
  phone?: string | null;
  /** The conversion's monetary value. For the purchase actions, rupees not paise —
   * `Payment.amount / 100`, the figure actually charged after any discount — so bidding
   * optimises against real revenue once a campaign is value-aware. For "Post ad success", an
   * expected-value estimate by category/transactionType (see post-ad-value.ts) rather than the
   * actual payment this one listing may or may not generate — still omitted for signup, which
   * has no revenue model behind it at all. */
  value?: number;
  /** ISO 4217, alongside `value`. Google rejects a value with no currency. */
  currency?: string;
  /** Where the conversion happened. Defaults to WEB, which is what every browser-side event is;
   * a purchase made in the mobile app is APP. Wrong here is only a reporting-dimension error,
   * but there is no reason to state it wrongly when the payment row knows. */
  eventSource?: 'WEB' | 'APP';
}

const INGEST_URL = 'https://datamanager.googleapis.com/v1/events:ingest';

/** gRPC-style status codes (google.rpc.Code) that mean the request or current state was
 * invalid — not transient, and not something a retry would fix on its own, but also not worth
 * more than a log line since this call is fire-and-forget and never blocks the flow it's
 * reporting on. */
const REQUEST_ERROR_CODES = new Set([
  'INVALID_ARGUMENT',
  'NOT_FOUND',
  'PERMISSION_DENIED',
  'FAILED_PRECONDITION',
  'UNAUTHENTICATED',
]);

/** Reports a conversion to Google Ads directly from the backend (Data Manager API's
 * events:ingest), preferring a gclid captured server-side at landing (see
 * apps/web/src/middleware.ts) when there is one — immune to the client-side GTM tracking an ad
 * blocker or restrictive browser can silently drop — but not requiring one: an event with only
 * hashed email/phone still gets sent, so Enhanced Conversions matching can find it without a
 * click id (see uploadClickConversion's own doc comment for why). See
 * docs/plans/server-side-google-ads-conversion-upload.md for the full design, why this targets
 * dedicated UPLOAD_CLICKS conversion actions rather than the older WEBPAGE-type ones, and why
 * the equivalent GTM client-side Ads tags were paused rather than left running alongside this.
 *
 * Raw REST over fetch, not a client library — same philosophy as this repo's gtm_api.py: not
 * worth a full SDK for one endpoint. No developer-token header — Data Manager API doesn't use
 * one; access is scoped entirely by the OAuth credentials. */
@Injectable()
export class GoogleAdsConversionProvider {
  private readonly logger = new Logger(GoogleAdsConversionProvider.name);
  private readonly client: OAuth2Client;

  constructor(
    private readonly config: ConfigService,
    @InjectPinoLogger(GoogleAdsConversionProvider.name) private readonly callLogger: PinoLogger,
  ) {
    this.client = new OAuth2Client(
      this.config.get<string>('GOOGLE_ADS_CLIENT_ID'),
      this.config.get<string>('GOOGLE_ADS_CLIENT_SECRET'),
    );
    this.client.setCredentials({
      refresh_token: this.config.get<string>('GOOGLE_ADS_REFRESH_TOKEN'),
    });
  }

  /** Never throws — a failure here must never break the signup/listing-post flow it's reporting
   * on. Skip calling this entirely when there's neither a gclid nor any user-provided data —
   * nothing Google could match the event to either way, not worth a network round trip to find
   * out. A gclid alone or email/phone alone are both enough to proceed. Resolves to whether Google accepted it. */
  async uploadClickConversion(input: UploadClickConversionInput): Promise<boolean> {
    const userIdentifiers = buildUserIdentifiers(input.email, input.phone);
    if (!input.gclid && !userIdentifiers) return false;
    const destination = adsDestination(input.conversionActionId, (name) => this.config.get<string>(name));
    if (!destination) return false;

    let accessToken: string | null | undefined;
    try {
      ({ token: accessToken } = await this.client.getAccessToken());
    } catch (e) {
      this.logger.warn(
        `Failed to mint an access token for Google Ads conversion upload: ${describeError(e)}`,
      );
      return false;
    }
    if (!accessToken) return false;

    const body = {
      destinations: [
        {
          operatingAccount: { accountType: 'GOOGLE_ADS', accountId: destination.customerId },
          productDestinationId: destination.conversionActionId,
        },
      ],
      encoding: 'HEX',
      events: [
        {
          eventTimestamp: input.eventTimestamp.toISOString(),
          transactionId: input.transactionId,
          ...(input.gclid ? { adIdentifiers: { gclid: input.gclid } } : {}),
          ...(userIdentifiers ? { userData: { userIdentifiers } } : {}),
          // Both or neither: Google rejects a conversionValue with no currency, and a currency
          // with no value says nothing.
          ...(input.value !== undefined && input.currency
            ? { conversionValue: input.value, currency: input.currency }
            : {}),
          eventSource: input.eventSource ?? 'WEB',
        },
      ],
    };

    try {
      const res = await fetch(INGEST_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const responseText = await res.text();
      // No PII to redact here — email/phone are already SHA256-hashed before this point (see
      // buildUserIdentifiers), so the request summary below is the real shape of what was sent,
      // not a scrubbed approximation of it.
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'google-ads',
        method: 'uploadClickConversion',
        url: INGEST_URL,
        request: {
          conversionActionId: destination.conversionActionId,
          hasGclid: !!input.gclid,
          hasUserIdentifiers: !!userIdentifiers,
          eventSource: input.eventSource ?? 'WEB',
        },
        status: res.status,
        responseText,
        ok: res.ok,
      });
      if (!res.ok) {
        let json: Record<string, unknown> = {};
        try {
          json = JSON.parse(responseText) as Record<string, unknown>;
        } catch {
          // Fall through with the empty object — logOutcome still runs on an unparseable body.
        }
        this.logOutcome(json);
      }
      return res.ok;
    } catch (e) {
      this.logger.warn(`Google Ads conversion upload request failed: ${describeError(e)}`);
      return false;
    }
  }

  private logOutcome(error: unknown): void {
    const message = JSON.stringify(error);
    const isRequestError = [...REQUEST_ERROR_CODES].some((code) => message.includes(code));
    if (isRequestError) {
      this.logger.warn(`Google Ads conversion upload rejected: ${message}`);
    } else {
      // UNAVAILABLE/DEADLINE_EXCEEDED/INTERNAL/UNKNOWN/ABORTED — transient. No retry: this is a
      // fire-and-forget one-shot call, and the transactionId dedup means a future manual
      // reconciliation wouldn't double-count if one were ever added.
      this.logger.debug(`Google Ads conversion upload transient failure: ${message}`);
    }
  }
}

/** Google hashes user-provided data itself when it's well-formed input — for a phone number
 * that means E.164 (+91XXXXXXXXXX) *before* hashing, not the bare 10-digit string this codebase
 * stores it as everywhere else (see toE164's own doc comment). Hashing the raw digits
 * produces a hash that can never match Google's own E.164-based hash of the same number, which
 * silently fails matching rather than erroring — exactly the kind of "not well-formed" data
 * https://support.google.com/google-ads/answer/13812240 flags in a Google Ads account's offline
 * conversion diagnostics. A phone that can't normalize (not a real Indian mobile number) is
 * dropped rather than hashed raw and sent anyway. Other markets use their own format (adsPhone). */
function buildUserIdentifiers(
  email?: string | null,
  phone?: string | null,
): Array<{ emailAddress: string } | { phoneNumber: string }> | undefined {
  const identifiers: Array<{ emailAddress: string } | { phoneNumber: string }> = [];
  if (email) identifiers.push({ emailAddress: sha256(email.trim().toLowerCase()) });
  const e164Phone = adsPhone(phone);
  if (e164Phone) identifiers.push({ phoneNumber: sha256(e164Phone) });
  return identifiers.length ? identifiers : undefined;
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function describeError(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
