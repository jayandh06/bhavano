import type { OwnerAlertKind } from '@bhavano/types/ownerAlerts';
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { logThirdPartyCall, maskPhone } from '../../logging/thirdPartyCallLogger';
import { MARKET } from '../../market/market-config';
import { whatsAppNumber } from '@bhavano/types/whatsapp';
import { WhatsappProvider } from './whatsapp.provider';
import { toMetaComponents, type Msg91Component } from './whatsapp-components';

/**
 * MSG91 SMS delivery. Requires MSG91_AUTH_KEY (plus MSG91_SENDER_ID / MSG91_DLT_TEMPLATE_ID)
 * to actually send — sendOtp throws until those are configured rather than silently
 * no-op'ing, since a fake success would leave a user waiting for an SMS that never went.
 *
 * NOTE: OTP goes through the **Flow** API (/api/v5/flow/), not the OTP API (/api/v5/otp),
 * even though it is an OTP. MSG91 keeps templates in separate buckets and /api/v5/otp only
 * accepts OTP-type templates; ours ("Bhavano_Login", MSG91 id 6a8ea1aae1638d5a06061ca5) is a
 * Flow/Transactional template, which that endpoint rejects with "Template ID Missing or
 * Invalid Template" no matter what else the request gets right. Nothing depends on the OTP
 * API's own features — we generate and verify codes ourselves — so this is purely a delivery
 * pipe. See docs/plans/msg91-sms-otp-activation.md.
 *
 * Docs: https://docs.msg91.com/reference/send-flow-based-sms
 */
@Injectable()
export class Msg91Provider {
  private readonly logger = new Logger(Msg91Provider.name);

  constructor(
    private readonly config: ConfigService,
    @InjectPinoLogger(Msg91Provider.name) private readonly callLogger: PinoLogger,
    private readonly metaWhatsapp?: WhatsappProvider,
  ) {}

  /**
   * Every WhatsApp send in this class goes through here instead of calling `fetch` itself.
   *
   * Default (WHATSAPP_TRANSPORT unset or "msg91"): exactly the old behaviour, a plain `fetch` to MSG91.
   * WHATSAPP_TRANSPORT=meta: the same MSG91-shaped request body is translated into Meta Cloud API
   * components and sent directly through WhatsappProvider, and the answer is wrapped in a `Response`
   * that looks like MSG91's (`request_id` = the Meta message id), so every caller's success check and
   * providerMessageId tracking keep working untouched. Anything that goes wrong returns a failing
   * response (never throws), which is what the OTP path needs to fall back to SMS.
   * See docs/plans/whatsapp-direct-meta-transport.md.
   */
  private async waFetch(url: string, init: RequestInit): Promise<Response> {
    if (this.config.get<string>('WHATSAPP_TRANSPORT') !== 'meta') return fetch(url, init);

    const failure = (status: number, message: string) =>
      new Response(JSON.stringify({ error: message }), { status, headers: { 'Content-Type': 'application/json' } });
    if (!this.metaWhatsapp || !this.metaWhatsapp.configured) {
      this.logger.warn('WHATSAPP_TRANSPORT=meta but WHATSAPP_ACCESS_TOKEN/WHATSAPP_PHONE_NUMBER_ID are not set — send failed');
      return failure(503, 'WhatsApp direct transport not configured');
    }
    try {
      const body = JSON.parse(String(init.body)) as {
        payload?: {
          template?: {
            name?: string;
            to_and_components?: Array<{ to?: string[]; components?: Record<string, Msg91Component> }>;
          };
        };
      };
      const template = body.payload?.template;
      const target = template?.to_and_components?.[0];
      const to = target?.to?.[0];
      if (!template?.name || !to) return failure(400, 'malformed WhatsApp request');
      const result = await this.metaWhatsapp.sendTemplateComponents(to, template.name, toMetaComponents(target?.components));
      if (!result.ok) {
        return new Response(result.responseText || JSON.stringify({ error: 'Meta send failed' }), {
          status: result.status >= 400 ? result.status : 502,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({ status: 'success', hasError: false, data: 'Sent via WhatsApp Cloud API', errors: null, request_id: result.messageId }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    } catch (error) {
      this.logger.error(`WhatsApp direct send threw: ${error instanceof Error ? error.message : error}`);
      return failure(500, 'WhatsApp direct send failed');
    }
  }

  async sendOtp(phone: string, code: string): Promise<void> {
    const authKey = this.config.get<string>('MSG91_AUTH_KEY');
    if (!authKey) {
      throw new InternalServerErrorException(
        'MSG91_AUTH_KEY is not configured — set it in apps/bff/.env to enable OTP delivery.',
      );
    }

    const templateId = this.config.get<string>('MSG91_DLT_TEMPLATE_ID');
    const senderId = this.config.get<string>('MSG91_SENDER_ID');
    // Key on the recipient must match the template's placeholder — ##otp## -> "otp".
    const otpVarName = this.config.get<string>('MSG91_OTP_VAR_NAME') ?? 'otp';

    const url = 'https://control.msg91.com/api/v5/flow/';
    const res = await fetch(url, {
      method: 'POST',
      headers: { authkey: authKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(templateId ? { template_id: templateId } : {}),
        short_url: '0',
        ...(senderId ? { sender: senderId } : {}),
        recipients: [{ mobiles: `91${phone}`, [otpVarName]: code }],
      }),
    });

    // MSG91 answers 200 with {"type":"error"} for template and sender problems, so the status
    // code alone is not the outcome — this cost a long debugging session to learn. Note it is
    // still not the *delivery* outcome: an unwhitelisted IP also returns 200/success here and
    // is only visible in MSG91's own SMS logs.
    const body = await res.text();
    const ok = res.ok && !body.includes('"error"');
    // The OTP code is never included here, masked or not — it's a live authentication
    // credential, same treatment as never logging a Google/Apple sign-in token.
    logThirdPartyCall({
      logger: this.callLogger,
      provider: 'msg91',
      method: 'sendOtp',
      url,
      request: { templateId, senderId, phone: maskPhone(phone) },
      status: res.status,
      responseText: body,
      ok,
    });
    if (!ok) {
      throw new InternalServerErrorException(`MSG91 send failed (${res.status})`);
    }
  }

  /** Free-form transactional SMS (e.g. "your listing was flagged") — a distinct MSG91 API
   * from OTP delivery, and in India it requires its own DLT-registered template (a
   * regulatory step done in the MSG91 dashboard, not something this code can satisfy) —
   * set MSG91_TRANSACTIONAL_TEMPLATE_ID once that's approved. Best-effort: unlike sendOtp,
   * this is a side effect of a moderation action, not the action itself, so a missing
   * template or a failed send is logged rather than thrown. The approved template is
   * assumed to have a single variable slot (commonly named VAR1) for the message body.
   * Docs: https://docs.msg91.com/reference/send-flow-based-sms */
  async sendTransactionalSms(phone: string, body: string): Promise<void> {
    const authKey = this.config.get<string>('MSG91_AUTH_KEY');
    const templateId = this.config.get<string>(
      'MSG91_TRANSACTIONAL_TEMPLATE_ID',
    );
    if (!authKey || !templateId) {
      this.logger.warn(
        `MSG91_AUTH_KEY/MSG91_TRANSACTIONAL_TEMPLATE_ID not configured — skipping SMS to ${phone}: "${body}"`,
      );
      return;
    }

    const url = 'https://control.msg91.com/api/v5/flow/';
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { authkey: authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          template_id: templateId,
          short_url: '0',
          recipients: [{ mobiles: `91${phone}`, VAR1: body }],
        }),
      });
      const responseText = await res.text();
      // The message body itself isn't included — it's a specific moderator's free-text note to
      // a specific user, not something to include even in an internal audit log by default.
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'msg91',
        method: 'sendTransactionalSms',
        url,
        request: { templateId, phone: maskPhone(phone), bodyLength: body.length },
        status: res.status,
        responseText,
        ok: res.ok,
      });
      if (!res.ok) {
        this.logger.error(`MSG91 transactional SMS failed (${res.status})`);
      }
    } catch (error) {
      this.logger.error(
        `Failed to send SMS to ${phone}: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  /** WhatsApp via MSG91 — a distinct product/endpoint from the SMS APIs above, used for the
   * first-time signup welcome message (see AuthService.welcomeIfFirstLogin and
   * docs/plans/whatsapp-welcome-mobile-signups.md). Requires a WhatsApp Business template
   * created and approved in the MSG91 dashboard first — that's a manual, human-only step, not
   * something this code can satisfy, so this degrades to a logged no-op (like
   * sendTransactionalSms above) rather than throwing, until MSG91_WHATSAPP_INTEGRATED_NUMBER /
   * MSG91_WHATSAPP_TEMPLATE_NAME / MSG91_WHATSAPP_NAMESPACE are all set (INTEGRATED_NUMBER and
   * TEMPLATE_NAME were already scaffolded in .env.production.example back on 2026-07-22, well
   * before this was actually built — matching their names here rather than inventing new ones).
   *
   * The exact request shape below — namespace required, and the body variable keyed
   * "body_name"/"parameter_name" rather than a plain positional or name-matched key — is copied
   * verbatim from the "Code" snippet MSG91's own dashboard generates for this specific approved
   * template (Templates -> the template -> Code). Trust that snippet over any generic docs
   * example for any future template this account adds — two guesses based on generic docs
   * examples once failed against real sends here: a positional "body_1" key ("Parameter name is
   * missing or empty"), then a plain "name" key (Meta error #132000, "number of localizable_params
   * (0) does not match the expected number of params (1)").
   *
   * MSG91_WHATSAPP_TEMPLATE_NAME = "welcome_1" (recreated again from "welcome", which itself
   * replaced the earlier "bhavano_welcome_2" to change the wording to an account-verified
   * confirmation) — no header component, same as "welcome" before it. Only add one back here
   * if a future recreation of this template adds one — sending a component the approved template
   * doesn't define is exactly as much a rejection risk as omitting one it does.
   *
   * Docs: https://docs.msg91.com/whatsapp */
  async sendWhatsappTemplate(phone: string, name: string): Promise<boolean> {
    const authKey = this.config.get<string>('MSG91_AUTH_KEY');
    const integratedNumber = this.config.get<string>(
      'MSG91_WHATSAPP_INTEGRATED_NUMBER',
    );
    const template = this.config.get<string>('MSG91_WHATSAPP_TEMPLATE_NAME');
    const namespace = this.config.get<string>('MSG91_WHATSAPP_NAMESPACE');
    if (!authKey || !integratedNumber || !template || !namespace) {
      this.logger.warn(
        `MSG91 WhatsApp not configured (MSG91_WHATSAPP_INTEGRATED_NUMBER/` +
          `MSG91_WHATSAPP_TEMPLATE_NAME/MSG91_WHATSAPP_NAMESPACE) — skipping WhatsApp welcome to ${phone}`,
      );
      return false;
    }

    const url = 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/';
    try {
      const res = await this.waFetch(url, {
        method: 'POST',
        headers: { authkey: authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          integrated_number: integratedNumber,
          content_type: 'template',
          payload: {
            messaging_product: 'whatsapp',
            type: 'template',
            template: {
              name: template,
              language: { code: 'en', policy: 'deterministic' },
              namespace,
              to_and_components: [
                {
                  to: [`91${phone}`],
                  components: {
                    body_name: {
                      type: 'text',
                      value: name,
                      parameter_name: 'name',
                    },
                  },
                },
              ],
            },
          },
        }),
      });
      const responseBody = await res.text();
      const ok = res.ok && !responseBody.includes('"error"');
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'msg91',
        method: 'sendWhatsappTemplate',
        url,
        request: { template, namespace, phone: maskPhone(phone) },
        status: res.status,
        responseText: responseBody,
        ok,
      });
      if (!ok) {
        this.logger.error(`MSG91 WhatsApp send failed (${res.status})`);
        return false;
      }
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to send WhatsApp welcome to ${phone}: ${error instanceof Error ? error.message : error}`,
      );
      return false;
    }
  }

  /** True when this server can send a WhatsApp code straight through Meta's Cloud API (WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID are set). */
  get directWhatsappOtpReady(): boolean {
    return Boolean(this.metaWhatsapp?.configured);
  }

  /** The login code through Meta's Cloud API with the approved authentication template (WHATSAPP_OTP_TEMPLATE_NAME, `whatsapp_otp` by default), for a
   * deployment with no MSG91 account: the US. The code goes in the body variable and again in the copy-code button, as in the MSG91 version below. The
   * request log holds the template and a masked number, never the code. Returns false for every failure; the caller decides what that means. */
  private async sendWhatsappOtpDirect(phone: string, code: string): Promise<boolean> {
    if (!this.metaWhatsapp?.configured) {
      this.logger.warn('WhatsApp sign-in code not sent: WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID are not set');
      return false;
    }
    const template = this.config.get<string>('WHATSAPP_OTP_TEMPLATE_NAME')?.trim() || 'whatsapp_otp';
    const result = await this.metaWhatsapp.sendTemplateComponents(
      phone,
      template,
      toMetaComponents({ body_1: { type: 'text', value: code }, button_1: { subtype: 'url', type: 'text', value: code } }),
    );
    return result.ok;
  }

  /** Login OTP over WhatsApp, via MSG91's WhatsApp API, using the approved AUTHENTICATION
   * template ("{{1}} is your verification code. For your security, do not share this code.
   * Expires in 10 minutes." plus a Copy code button). An authentication template carries the
   * code twice: once as the body variable and once as the copy-code button's parameter, which is
   * why `button_1` repeats it. Shape follows the other templates here (named `body_*` keys and a
   * `button_1` of subtype url); the authentication template's body variable is positional, so
   * its key is `body_1` — confirm against the dashboard's own "Code" snippet for this template
   * if a real send is rejected, as with sendWhatsappTemplate above.
   *
   * Returns false instead of throwing, for every failure (not configured, MSG91 error, network):
   * the caller's job on false is to fall back to SMS, not to surface an error. A true only means
   * MSG91 accepted it; it is not a delivery receipt, which is why the login screens also offer
   * "send by SMS instead". Own template name and namespace, as with the ad-posted template. */
  async sendWhatsappOtp(phone: string, code: string): Promise<boolean> {
    // Outside India there is no MSG91 account: the code goes straight to Meta.
    if (MARKET.id !== 'in') return this.sendWhatsappOtpDirect(phone, code);
    const authKey = this.config.get<string>('MSG91_AUTH_KEY');
    const integratedNumber = this.config.get<string>('MSG91_WHATSAPP_INTEGRATED_NUMBER');
    const template = this.config.get<string>('MSG91_WHATSAPP_OTP_TEMPLATE_NAME');
    const namespace =
      this.config.get<string>('MSG91_WHATSAPP_OTP_NAMESPACE') ??
      this.config.get<string>('MSG91_WHATSAPP_NAMESPACE');
    if (!authKey || !integratedNumber || !template || !namespace) {
      this.logger.warn(
        'MSG91 WhatsApp OTP not configured (MSG91_WHATSAPP_INTEGRATED_NUMBER/' +
          'MSG91_WHATSAPP_OTP_TEMPLATE_NAME/MSG91_WHATSAPP_OTP_NAMESPACE) — falling back to SMS',
      );
      return false;
    }

    const url = 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/';
    try {
      const res = await this.waFetch(url, {
        method: 'POST',
        headers: { authkey: authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          integrated_number: integratedNumber,
          content_type: 'template',
          payload: {
            messaging_product: 'whatsapp',
            type: 'template',
            template: {
              name: template,
              language: { code: 'en', policy: 'deterministic' },
              namespace,
              to_and_components: [
                {
                  to: [`91${phone}`],
                  components: {
                    body_1: { type: 'text', value: code },
                    button_1: { subtype: 'url', type: 'text', value: code },
                  },
                },
              ],
            },
          },
        }),
      });
      const responseBody = await res.text();
      const ok = res.ok && !responseBody.includes('"error"');
      // The request is logged without the code: it is a live credential for the next 10 minutes.
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'msg91',
        method: 'sendWhatsappOtp',
        url,
        request: { template, namespace, phone: maskPhone(phone) },
        status: res.status,
        responseText: responseBody,
        ok,
      });
      if (!ok) this.logger.error(`MSG91 WhatsApp OTP send failed (${res.status})`);
      return ok;
    } catch (error) {
      this.logger.error(
        `Failed to send WhatsApp OTP: ${error instanceof Error ? error.message : error}`,
      );
      return false;
    }
  }

  /** WhatsApp via MSG91 — the ad-posted-confirmation notification (see
   * NotificationsService.notifyListingPosted), sent once an advertiser's listing goes live.
   * Reuses the welcome template's integrated number (one WABA account shared across templates),
   * but NOT its namespace — MSG91_WHATSAPP_AD_POSTED_TEMPLATE_NAME = "listing_posted" (recreated
   * from the earlier "ad_posted_confirmation" specifically to add a Location line to the
   * approved wording) was issued its own namespace, MSG91_WHATSAPP_AD_POSTED_NAMESPACE.
   *
   * Four named body variables (name, title, title2, location — the approved template repeats
   * the listing title twice in its own wording, so both map to the same value) plus one dynamic
   * URL button variable, in the exact shape MSG91's dashboard "Code" snippet gives for this
   * template — same lesson as sendWhatsappTemplate above: trust that snippet over a generic
   * docs example.
   *
   * Returns the id MSG91's response carries for this specific send, so a later delivery/read
   * status webhook (WhatsappWebhookController) can correlate back to it — see
   * ListingNotificationLog.providerMessageId's own doc comment. Confirmed against a real send on
   * 2026-09-08: the bulk endpoint's success response is
   * `{"status":"success","hasError":false,"data":"...","errors":null,"request_id":"<id>"}` —
   * `request_id` is the value that shows back up as `requestId` on the matching webhook event. */
  async sendAdPostedConfirmation(
    phone: string,
    vars: { name: string; title: string; title2: string; location: string },
    buttonUrlSuffix: string,
  ): Promise<{ sent: boolean; messageId: string | null }> {
    const authKey = this.config.get<string>('MSG91_AUTH_KEY');
    const integratedNumber = this.config.get<string>(
      'MSG91_WHATSAPP_INTEGRATED_NUMBER',
    );
    const template = this.config.get<string>(
      'MSG91_WHATSAPP_AD_POSTED_TEMPLATE_NAME',
    );
    // Deliberately its own env var, not the shared MSG91_WHATSAPP_NAMESPACE the welcome template
    // uses — this template (recreated as "listing_posted" to add the location field) was issued
    // a different namespace by MSG91 despite being the same account/integrated number, so reusing
    // welcome's would send this template under the wrong namespace and fail.
    const namespace = this.config.get<string>(
      'MSG91_WHATSAPP_AD_POSTED_NAMESPACE',
    );
    if (!authKey || !integratedNumber || !template || !namespace) {
      this.logger.warn(
        `MSG91 WhatsApp not configured (MSG91_WHATSAPP_INTEGRATED_NUMBER/` +
          `MSG91_WHATSAPP_AD_POSTED_TEMPLATE_NAME/MSG91_WHATSAPP_AD_POSTED_NAMESPACE) — skipping ad-posted WhatsApp to ${phone}`,
      );
      return { sent: false, messageId: null };
    }

    const url = 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/';
    try {
      const res = await this.waFetch(url, {
        method: 'POST',
        headers: { authkey: authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          integrated_number: integratedNumber,
          content_type: 'template',
          payload: {
            messaging_product: 'whatsapp',
            type: 'template',
            template: {
              name: template,
              language: { code: 'en', policy: 'deterministic' },
              namespace,
              to_and_components: [
                {
                  to: [`91${phone}`],
                  components: {
                    body_name: {
                      type: 'text',
                      value: vars.name,
                      parameter_name: 'name',
                    },
                    body_title: {
                      type: 'text',
                      value: vars.title,
                      parameter_name: 'title',
                    },
                    body_title2: {
                      type: 'text',
                      value: vars.title2,
                      parameter_name: 'title2',
                    },
                    body_location: {
                      type: 'text',
                      value: vars.location,
                      parameter_name: 'location',
                    },
                    button_1: {
                      subtype: 'url',
                      type: 'text',
                      value: buttonUrlSuffix,
                    },
                  },
                },
              ],
            },
          },
        }),
      });
      const responseBody = await res.text();
      const ok = res.ok && !responseBody.includes('"error"');
      // Logged via the shared, scrubbed helper — this is the one real response this codebase has
      // on hand so far for extractMessageId (and WhatsappWebhookController's own status-shape
      // guess) to be checked against and corrected from, so the message id itself has to survive
      // logThirdPartyCall's scrubbing untouched — see scrubResponseText's own comment on why it
      // deliberately doesn't mask long token-looking strings.
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'msg91',
        method: 'sendAdPostedConfirmation',
        url,
        request: { template, namespace, phone: maskPhone(phone), varNames: Object.keys(vars) },
        status: res.status,
        responseText: responseBody,
        ok,
      });
      if (!ok) {
        this.logger.error(`MSG91 WhatsApp ad-posted send failed (${res.status})`);
        return { sent: false, messageId: null };
      }
      return { sent: true, messageId: this.extractMessageId(responseBody) };
    } catch (error) {
      this.logger.error(
        `Failed to send ad-posted WhatsApp to ${phone}: ${error instanceof Error ? error.message : error}`,
      );
      return { sent: false, messageId: null };
    }
  }

  /** MSG91 WhatsApp pending-checkout reminder. The template has named body parameters and a
   * dynamic URL button, so its exact component keys must match the MSG91 dashboard's Code snippet.
   * The sender number is shared with the other MSG91 WhatsApp templates; this template has its
   * own name and namespace. */
  async sendPendingCheckoutReminder(
    phone: string,
    vars: { name: string; title: string },
    listingId: string,
  ): Promise<{ sent: boolean; messageId: string | null }> {
    return this.sendListingStatusReminder(phone, vars, {
      templateKey: 'MSG91_WHATSAPP_PENDING_CHECKOUT_REMINDER_TEMPLATE_NAME',
      namespaceKey: 'MSG91_WHATSAPP_PENDING_CHECKOUT_REMINDER_NAMESPACE',
      // The approved template's button URL already ends in `/my-listings?openPublishCheckout=`; sending the path
      // again produced `?openPublishCheckout=my-listings?openPublishCheckout=<id>`, which opened no checkout.
      buttonSuffix: listingId,
      method: 'sendPendingCheckoutReminder',
      label: 'pending-checkout',
    });
  }

  /** MSG91 WhatsApp reminder for an ad saved at Preview and never posted, sent only to a seller with no other way to
   * be reached (no email, no app). Its own template (`preview_saved_reminder_v1`, copy in
   * notification-templates/whatsapp/preview-saved-reminder/): the pending-checkout one says a payment was not
   * received, which is not true of a preview. Same named `{name, title}` body as that one.
   *
   * The button's base URL in the template already ends in `/my-listings?openPublishCheckout=`, so the suffix is the
   * bare listing id. Until the template is approved and its name and namespace are set in production
   * (MSG91_WHATSAPP_PREVIEW_SAVED_REMINDER_TEMPLATE_NAME / _NAMESPACE), this skips. See
   * docs/plans/consolidate-fee-and-featured-placement.md. */
  async sendPreviewSavedReminder(
    phone: string,
    vars: { name: string; title: string },
    listingId: string,
  ): Promise<{ sent: boolean; messageId: string | null }> {
    return this.sendListingStatusReminder(phone, vars, {
      templateKey: 'MSG91_WHATSAPP_PREVIEW_SAVED_REMINDER_TEMPLATE_NAME',
      namespaceKey: 'MSG91_WHATSAPP_PREVIEW_SAVED_REMINDER_NAMESPACE',
      buttonSuffix: listingId,
      method: 'sendPreviewSavedReminder',
      label: 'preview-saved',
    });
  }

  /** The shared send for a `{name, title}` template with one dynamic URL button. */
  private async sendListingStatusReminder(
    phone: string,
    vars: { name: string; title: string },
    opts: { templateKey: string; namespaceKey: string; buttonSuffix: string; method: string; label: string },
  ): Promise<{ sent: boolean; messageId: string | null }> {
    const authKey = this.config.get<string>('MSG91_AUTH_KEY');
    const integratedNumber = this.config.get<string>(
      'MSG91_WHATSAPP_INTEGRATED_NUMBER',
    );
    const template = this.config.get<string>(opts.templateKey);
    const namespace = this.config.get<string>(opts.namespaceKey);
    const to = whatsAppNumber(phone);
    if (!authKey || !integratedNumber || !template || !namespace || !to) {
      this.logger.warn(
        `MSG91 ${opts.label} WhatsApp not configured or phone invalid — skipping reminder`,
      );
      return { sent: false, messageId: null };
    }

    const url = 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/';
    try {
      const res = await this.waFetch(url, {
        method: 'POST',
        headers: { authkey: authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          integrated_number: integratedNumber,
          content_type: 'template',
          payload: {
            messaging_product: 'whatsapp',
            type: 'template',
            template: {
              name: template,
              language: { code: 'en', policy: 'deterministic' },
              namespace,
              to_and_components: [
                {
                  to: [to],
                  components: {
                    body_name: {
                      type: 'text',
                      value: vars.name,
                      parameter_name: 'name',
                    },
                    body_title: {
                      type: 'text',
                      value: vars.title,
                      parameter_name: 'title',
                    },
                    button_1: {
                      subtype: 'url',
                      type: 'text',
                      value: opts.buttonSuffix,
                    },
                  },
                },
              ],
            },
          },
        }),
      });
      const responseBody = await res.text();
      const ok = res.ok && !responseBody.includes('"error"');
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'msg91',
        method: opts.method,
        url,
        request: {
          template,
          namespace,
          phone: maskPhone(to),
          varNames: Object.keys(vars),
          hasCheckoutButton: true,
        },
        status: res.status,
        responseText: responseBody,
        ok,
      });
      if (!ok) {
        this.logger.error(
          `MSG91 ${opts.label} WhatsApp send failed (${res.status})`,
        );
        return { sent: false, messageId: null };
      }
      return { sent: true, messageId: this.extractMessageId(responseBody) };
    } catch (error) {
      this.logger.error(
        `Failed to send ${opts.label} WhatsApp: ${error instanceof Error ? error.message : error}`,
      );
      return { sent: false, messageId: null };
    }
  }

  /**
   * WhatsApp via MSG91 — the admin-sent Boost / Instant Alerts offer (see
   * AdminService.sendBoostPromotion and NotificationsService.notifyBoostPromotion).
   *
   * Approved template: **`ad_boost_instant_alert_1`**, with the shape its own MSG91 dashboard
   * "Code" snippet gives — four positional `body_1`..`body_4` values and, unusually for this
   * codebase, **two** dynamic URL buttons. That maps exactly onto what the email offers: button 1
   * goes to Boost for this ad, button 2 to Boost with Instant Alerts already ticked.
   *
   * `namespace` is genuinely null for this one (the dashboard snippet says so), unlike every other
   * MSG91 template here — so it is sent as null rather than treated as missing configuration. An
   * earlier version required it and would have skipped every send.
   *
   * Each button's value is only the *suffix* appended to whatever base URL the template itself was
   * created with — the same arrangement as `sendListingVerificationRequest`, and the same hazard.
   * Confirmed from a real send on 2026-09-18: this template's base is
   * `https://www.bhavano.com/checkout?plan=boost&ad=`, **not** the bare domain `claim_listing`
   * uses. So the suffix is the bare listing id (plus `&withAlerts=1` for the second button), and
   * `/checkout` is a real route that forwards to `/my-listings?openBoost=<id>` — see
   * `apps/web/src/app/checkout/page.tsx` for why that indirection exists rather than a new
   * template. A suffix carrying a path instead produced `...ad=my-listings?openBoost=<id>`, which
   * resolved to nothing.
   *
   * Body values are positional, so their order is the order the approved copy reads in, and
   * nothing in the payload names them. Getting that order wrong sends a value into the wrong
   * sentence without erroring — MSG91 validates the *count*, never the meaning. This took two
   * corrected samples to get right: the first attempt sent the two prices into slots 3 and 4, and
   * the second had the offer date and the locality the wrong way round. The order is now
   * **name, ad title, offer end date, locality**, and the prices are part of the approved copy's
   * own fixed text rather than variables — so unlike the email, this template can only be sent
   * while an offer is running.
   */
  async sendBoostPromotion(
    phone: string,
    vars: { name: string; title: string; location: string; offerEnds: string },
    buttons: { boostSuffix: string; bundleSuffix: string },
  ): Promise<{ sent: boolean; messageId: string | null }> {
    const authKey = this.config.get<string>('MSG91_AUTH_KEY');
    const integratedNumber = this.config.get<string>('MSG91_WHATSAPP_INTEGRATED_NUMBER');
    const template = this.config.get<string>('MSG91_WHATSAPP_BOOST_PROMO_TEMPLATE_NAME');
    // Its own env var rather than reusing another template's: MSG91 has issued this account
    // different namespaces per template before (see sendAdPostedConfirmation's own note), so
    // assuming one would fail in a way that looks like a template problem.
    // Null is the correct value here, not a missing setting: this template carries no namespace
    // (its dashboard snippet sends `"namespace": null`). So it is not part of the guard below —
    // requiring it, as the first version did, would have skipped every send.
    const namespace = this.config.get<string>('MSG91_WHATSAPP_BOOST_PROMO_NAMESPACE') ?? null;
    if (!authKey || !integratedNumber || !template) {
      this.logger.warn(
        `MSG91 WhatsApp not configured (MSG91_WHATSAPP_INTEGRATED_NUMBER/` +
          `MSG91_WHATSAPP_BOOST_PROMO_TEMPLATE_NAME) — skipping boost-promotion WhatsApp to ${phone}`,
      );
      return { sent: false, messageId: null };
    }

    const url = 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/';
    try {
      const res = await this.waFetch(url, {
        method: 'POST',
        headers: { authkey: authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          integrated_number: integratedNumber,
          content_type: 'template',
          payload: {
            messaging_product: 'whatsapp',
            type: 'template',
            template: {
              name: template,
              language: { code: 'en', policy: 'deterministic' },
              namespace,
              to_and_components: [
                {
                  to: [`91${phone}`],
                  components: {
                    body_1: { type: 'text', value: vars.name },
                    body_2: { type: 'text', value: vars.title },
                    // Date first, then locality. Established by sending real samples and being
                    // told what came out wrong — twice — not by reading the template, which this
                    // code cannot see. Do not reorder without another sample.
                    body_3: { type: 'text', value: vars.offerEnds },
                    body_4: { type: 'text', value: vars.location },
                    button_1: { subtype: 'url', type: 'text', value: buttons.boostSuffix },
                    button_2: { subtype: 'url', type: 'text', value: buttons.bundleSuffix },
                  },
                },
              ],
            },
          },
        }),
      });
      const responseBody = await res.text();
      const ok = res.ok && !responseBody.includes('"error"');
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'msg91',
        method: 'sendBoostPromotion',
        url,
        request: { template, namespace, phone: maskPhone(phone), varNames: Object.keys(vars) },
        status: res.status,
        responseText: responseBody,
        ok,
      });
      if (!ok) {
        this.logger.error(`MSG91 WhatsApp boost-promotion send failed (${res.status})`);
        return { sent: false, messageId: null };
      }
      return { sent: true, messageId: this.extractMessageId(responseBody) };
    } catch (error) {
      this.logger.error(
        `Failed to send boost-promotion WhatsApp to ${phone}: ${error instanceof Error ? error.message : error}`,
      );
      return { sent: false, messageId: null };
    }
  }

  /** WhatsApp via MSG91 — "verify your listing" sent to a scraped PG/coworking business, asking
   * them to claim the listing bulk_upload_listings.py created for them (see
   * ListingsService.claimListing). Approved template: "claim_listing_1" as of 2026-09-18 (it has
   * now been renamed twice — "claim_listing_pg" -> "claim_listing" on 2026-09-13 when it was
   * resubmitted and re-approved as Utility rather than Marketing, then "claim_listing_1"; Meta
   * doesn't allow editing an approved template, so every wording change arrives as a new name).
   * **The name is only ever read from the env var below** — nothing in this file hardcodes it, so
   * a rename is a prod `.env` change and a restart, not a deploy. Component shape below is copied
   * verbatim from this template's own MSG91 dashboard "Code" snippet (Templates -> Code)
   * — genuinely different from sendAdPostedConfirmation's shape above, confirming that comment's
   * own warning not to guess: positional `body_1`..`body_5` keys with no `parameter_name` at all,
   * and a real `namespace` (same one sendAdPostedConfirmation uses — see MSG91_WHATSAPP_CLAIM_NAMESPACE
   * below; an earlier version of this comment wrongly said `null`, going by a guess made before
   * this template's own Code snippet was available). Order matches the approved copy's own
   * placeholder order: business name, area, city, phone, then the full claim link (the plain-text
   * one in the body — separate from button_1's value, which is only the URL *suffix* appended to
   * a base URL baked into the template itself).
   *
   * MSG91_WHATSAPP_CLAIM_TEMPLATE_NAME is expected to be "claim_listing_1" and
   * MSG91_WHATSAPP_CLAIM_NAMESPACE to be set to the account's real namespace (not left unset —
   * the `?? null` below is only a safe fallback for local/dev environments that don't set it). */
  async sendListingVerificationRequest(
    phone: string,
    vars: { businessName: string; area: string; city: string; phone: string; claimLink: string },
    buttonUrlSuffix: string,
  ): Promise<{ sent: boolean; messageId: string | null }> {
    const authKey = this.config.get<string>('MSG91_AUTH_KEY');
    const integratedNumber = this.config.get<string>(
      'MSG91_WHATSAPP_INTEGRATED_NUMBER',
    );
    const template = this.config.get<string>(
      'MSG91_WHATSAPP_CLAIM_TEMPLATE_NAME',
    );
    if (!authKey || !integratedNumber || !template) {
      this.logger.warn(
        `MSG91 WhatsApp not configured (MSG91_WHATSAPP_INTEGRATED_NUMBER/` +
          `MSG91_WHATSAPP_CLAIM_TEMPLATE_NAME) — skipping claim-verification WhatsApp to ${phone}`,
      );
      return { sent: false, messageId: null };
    }
    // The real dashboard snippet carries a real namespace (see this method's own doc comment) —
    // `?? null` is only a fallback for an environment that hasn't set it, not the expected value.
    const namespace = this.config.get<string>('MSG91_WHATSAPP_CLAIM_NAMESPACE') ?? null;

    const url = 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/';
    try {
      const res = await this.waFetch(url, {
        method: 'POST',
        headers: { authkey: authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          integrated_number: integratedNumber,
          content_type: 'template',
          payload: {
            messaging_product: 'whatsapp',
            type: 'template',
            template: {
              name: template,
              language: { code: 'en', policy: 'deterministic' },
              namespace,
              to_and_components: [
                {
                  to: [`91${phone}`],
                  components: {
                    body_1: { type: 'text', value: vars.businessName },
                    body_2: { type: 'text', value: vars.area },
                    body_3: { type: 'text', value: vars.city },
                    body_4: { type: 'text', value: vars.phone },
                    body_5: { type: 'text', value: vars.claimLink },
                    button_1: {
                      subtype: 'url',
                      type: 'text',
                      value: buttonUrlSuffix,
                    },
                  },
                },
              ],
            },
          },
        }),
      });
      const responseBody = await res.text();
      const ok = res.ok && !responseBody.includes('"error"');
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'msg91',
        method: 'sendListingVerificationRequest',
        url,
        request: { template, namespace, phone: maskPhone(phone), varNames: Object.keys(vars) },
        status: res.status,
        responseText: responseBody,
        ok,
      });
      if (!ok) {
        this.logger.error(`MSG91 WhatsApp claim-verification send failed (${res.status})`);
        return { sent: false, messageId: null };
      }
      return { sent: true, messageId: this.extractMessageId(responseBody) };
    } catch (error) {
      this.logger.error(
        `Failed to send claim-verification WhatsApp to ${phone}: ${error instanceof Error ? error.message : error}`,
      );
      return { sent: false, messageId: null };
    }
  }

  /** WhatsApp alert to an advertiser that a seeker contacted them (see OwnerAlertsService). One approved template per kind, each named only in env so a
   * rename or a first approval is a prod `.env` change and a restart, not a deploy: MSG91_WHATSAPP_OWNER_{MESSAGE|INTEREST|REVEAL}_TEMPLATE_NAME, with an
   * optional MSG91_WHATSAPP_OWNER_{KIND}_NAMESPACE (falls back to MSG91_WHATSAPP_NAMESPACE, then null). Until the name is set this skips, and the dispatcher
   * moves on to the owner's next channel.
   *
   * Body values are positional, in the order the copy reads (notification-templates/whatsapp/owner-alert-*): `body_1` the other person's name and `body_2`
   * the ad title; a reveal has only `body_1`, the ad title (the app does not tell the owner who looked). `button_1` is the URL suffix appended to the base URL baked into the template (the conversation id for a message,
   * `my-listings` for the rest). The shape follows the other templates' dashboard "Code" snippets; check the snippet for each of these three when they are
   * approved, because MSG91 validates the count of values, never their meaning. */
  async sendOwnerAlert(
    phone: string,
    kind: OwnerAlertKind,
    vars: { title: string; name?: string; phone?: string | null; detail?: string; buttonSuffix: string },
  ): Promise<{ sent: boolean; messageId: string | null }> {
    // Until the callback template is approved, the interest one carries it: the same two values, and My listings has the number.
    if (kind === 'callback' && !this.config.get<string>('MSG91_WHATSAPP_OWNER_CALLBACK_TEMPLATE_NAME')) {
      return this.sendOwnerAlert(phone, 'interest', { title: vars.title, name: vars.name, buttonSuffix: vars.buttonSuffix });
    }
    const envKind = kind.toUpperCase();
    const authKey = this.config.get<string>('MSG91_AUTH_KEY');
    const integratedNumber = this.config.get<string>('MSG91_WHATSAPP_INTEGRATED_NUMBER');
    const template = this.config.get<string>(`MSG91_WHATSAPP_OWNER_${envKind}_TEMPLATE_NAME`);
    const namespace =
      this.config.get<string>(`MSG91_WHATSAPP_OWNER_${envKind}_NAMESPACE`) ??
      this.config.get<string>('MSG91_WHATSAPP_NAMESPACE') ??
      null;
    if (!authKey || !integratedNumber || !template) return { sent: false, messageId: null };

    // Reading order of the approved copy: the person first, then the ad (a reveal has only the ad).
    const components: Record<string, unknown> =
      kind === 'reveal'
        ? { body_1: { type: 'text', value: vars.title } }
        : { body_1: { type: 'text', value: vars.name?.trim() || 'Someone' }, body_2: { type: 'text', value: vars.title } };
    if (kind === 'callback') {
      // WhatsApp refuses an empty value, so the answers always say something.
      components.body_3 = { type: 'text', value: vars.phone ?? 'see My listings' };
      components.body_4 = { type: 'text', value: vars.detail || 'No visit date given' };
    }
    components.button_1 = { subtype: 'url', type: 'text', value: vars.buttonSuffix };

    const url = 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/';
    try {
      const res = await this.waFetch(url, {
        method: 'POST',
        headers: { authkey: authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          integrated_number: integratedNumber,
          content_type: 'template',
          payload: {
            messaging_product: 'whatsapp',
            type: 'template',
            template: {
              name: template,
              language: { code: 'en', policy: 'deterministic' },
              namespace,
              to_and_components: [{ to: [`91${phone}`], components }],
            },
          },
        }),
      });
      const responseBody = await res.text();
      const ok = res.ok && !responseBody.includes('"error"');
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'msg91',
        method: 'sendOwnerAlert',
        url,
        request: { template, namespace, kind, phone: maskPhone(phone) },
        status: res.status,
        responseText: responseBody,
        ok,
      });
      if (!ok) {
        this.logger.error(`MSG91 WhatsApp owner-alert (${kind}) send failed (${res.status})`);
        return { sent: false, messageId: null };
      }
      return { sent: true, messageId: this.extractMessageId(responseBody) };
    } catch (error) {
      this.logger.error(
        `Failed to send owner-alert (${kind}) WhatsApp to ${phone}: ${error instanceof Error ? error.message : error}`,
      );
      return { sent: false, messageId: null };
    }
  }

  /** The SMS twin of sendOwnerAlert: a DLT-registered Flow template per kind, MSG91_OWNER_{MESSAGE|INTEREST|REVEAL}_SMS_TEMPLATE_ID, with `VAR1` the other
   * person's name and `VAR2` the ad title (a reveal template has only VAR1, the ad title). Skips (returns false) while the id is unset. */
  async sendOwnerAlertSms(
    phone: string,
    kind: OwnerAlertKind,
    vars: { title: string; name?: string },
  ): Promise<boolean> {
    const authKey = this.config.get<string>('MSG91_AUTH_KEY');
    const templateId =
      this.config.get<string>(`MSG91_OWNER_${kind.toUpperCase()}_SMS_TEMPLATE_ID`) ||
      // As for WhatsApp: the approved interest text until callbacks have their own.
      (kind === 'callback' ? this.config.get<string>('MSG91_OWNER_INTEREST_SMS_TEMPLATE_ID') : undefined);
    if (!authKey || !templateId) return false;

    const url = 'https://control.msg91.com/api/v5/flow/';
    const recipient: Record<string, string> = { mobiles: `91${phone}` };
    if (kind === 'reveal') {
      recipient.VAR1 = vars.title.slice(0, 30);
    } else {
      recipient.VAR1 = (vars.name?.trim() || 'Someone').slice(0, 30);
      recipient.VAR2 = vars.title.slice(0, 30);
    }
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { authkey: authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ template_id: templateId, short_url: '0', recipients: [recipient] }),
      });
      const responseText = await res.text();
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'msg91',
        method: 'sendOwnerAlertSms',
        url,
        request: { templateId, kind, phone: maskPhone(phone) },
        status: res.status,
        responseText,
        ok: res.ok,
      });
      if (!res.ok) this.logger.error(`MSG91 owner-alert SMS (${kind}) failed (${res.status})`);
      return res.ok;
    } catch (error) {
      this.logger.error(
        `Failed to send owner-alert SMS (${kind}) to ${phone}: ${error instanceof Error ? error.message : error}`,
      );
      return false;
    }
  }

  /** Where MSG91 puts this send's id, confirmed against a real bulk-send response on 2026-09-08
   * (see sendAdPostedConfirmation's own comment for the exact shape) — `request_id` at the top
   * level. Returns null rather than throwing on anything unexpected (a differently-shaped
   * response some future MSG91 change might send): a missing id just means the later webhook
   * won't correlate to this send, not that the send itself failed. */
  private extractMessageId(responseBody: string): string | null {
    try {
      const parsed = JSON.parse(responseBody) as Record<string, unknown>;
      return typeof parsed.request_id === 'string' && parsed.request_id.length > 0
        ? parsed.request_id
        : null;
    } catch {
      return null;
    }
  }
}
