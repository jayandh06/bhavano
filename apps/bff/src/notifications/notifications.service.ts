import { addPhotosPath, MIN_PHOTOS } from '@bhavano/types/photoLimits';
import type { OwnerAlertKind } from '@bhavano/types/ownerAlerts';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ListingDetailDto } from '@bhavano/types';
import { POST_FOR_ME_PATH } from '@bhavano/types/support';
import { buildListingPath } from '@bhavano/types/listingPath';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { WhatsappProvider } from './providers/whatsapp.provider';
import { EmailProvider } from './providers/email.provider';
import { Msg91Provider } from './providers/msg91.provider';
import { FacebookProvider } from './providers/facebook.provider';
import { renderEmail } from './emailLayout';
import { loadTemplate, renderTemplate } from './templateLoader';
import { MARKET } from '../market/market-config';

interface NotifiableUser {
  email: string | null;
  phone: string | null;
}

/** "1 day" vs "7 days" — pluralised once, in code, rather than inside a template: `{{}}`
 * substitution there is plain string replacement with no conditional logic, same reasoning as
 * `notifyListingExpiryReminder`'s own `daysLeftText`. */
function pluralDays(days: number): string {
  return `${days} day${days === 1 ? '' : 's'}`;
}

/** The interest email's closing line: the number when the owner may see it (Featured ad, person shareable), else the old "message them" line. */
function interestNextStep(phone?: string | null): string {
  return phone
    ? `Call or WhatsApp them on ${phone}, or open My listings to message them.`
    : 'Open My listings to message them.';
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly emailProvider: EmailProvider,
    private readonly whatsapp: WhatsappProvider,
    private readonly msg91: Msg91Provider,
    private readonly facebook: FacebookProvider,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  /** No WhatsApp template exists yet for a moderation notice — see `dispatchEmailPreferWhatsapp`'s
   * own comment on what an absent `whatsapp` argument means. A phone-only owner gets nothing
   * until one is built and approved. Branded HTML (see emailLayout.ts), not a plain-text
   * paragraph — see `notifyListingBoostActivated`'s comment on why that used to be the norm here. */
  /** The owner's on/off switches (docs/plans/owner-channel-off-switches.md), applied by blanking the address of each channel they switched off: a
   * switched-off email reads as "no email", a switched-off WhatsApp as "no phone", so every existing fallback rule still picks the next channel left
   * on. For alerts and reminders about the owner's ads only, never for account messages (login codes, receipts, moderation). Fails open: if the
   * lookup errors the message goes out as it did before the switches existed. */
  async withChannelSwitches<T extends NotifiableUser>(userId: string, user: T): Promise<T> {
    try {
      const pref = await this.prisma.ownerAlertPreference.findUnique({ where: { userId }, select: { offChannels: true } });
      const off = new Set(pref?.offChannels ?? []);
      if (off.size === 0) return user;
      return { ...user, email: off.has('email') ? null : user.email, phone: off.has('whatsapp') ? null : user.phone };
    } catch {
      return user;
    }
  }

  async notifyListingFlagged(
    user: NotifiableUser,
    listing: Pick<ListingDetailDto, 'title'>,
    message: string,
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { title: listing.title, message };
    const { subject, text, html } = this.renderPurchaseEmail('email/listing-flagged', vars);

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** See `notifyListingFlagged`'s comment on the missing WhatsApp template and the branded HTML. */
  async notifyListingApproved(
    user: NotifiableUser,
    listing: Pick<ListingDetailDto, 'title'>,
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { title: listing.title };
    const { subject, text, html } = this.renderPurchaseEmail('email/listing-approved', vars);

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** A boost perk, not a universal notification — see ListingsService.toggleFavourite, which
   * only fires this while the listing is currently boosted. Unboosted listings can rack up many
   * casual likes with no real intent behind most of them; boosted ads are a much smaller, more
   * engaged set where "someone just liked your ad" is a meaningful, non-spammy signal.
   *
   * No WhatsApp template exists yet — see `notifyListingFlagged`'s comment, likewise the branded HTML. */
  async notifyListingLiked(
    user: NotifiableUser,
    listingTitle: string,
    likerName: string,
    /** Set only when the owner may see this person's number (Featured ad, person shareable). */
    phone?: string | null,
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { title: listingTitle, likerName, nextStep: phone ? `Call or WhatsApp them on ${phone}.` : '' };
    const { subject, text, html } = this.renderPurchaseEmail('email/listing-liked', vars);

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** Instant Alerts (and only Instant Alerts) email/WhatsApp when a seeker taps "I'm interested".
   * Push is separate (PushService.notifyListingInterest). See
   * docs/plans/login-gated-listing-interest-owner-notify.md. Branded HTML — see
   * `notifyListingFlagged`'s comment. */
  async notifyListingInterest(
    user: NotifiableUser,
    params: { interestedName: string; listingTitle: string; phone?: string | null },
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { title: params.listingTitle, interestedName: params.interestedName, nextStep: interestNextStep(params.phone) };
    const { subject, text, html } = this.renderPurchaseEmail('email/listing-interest', vars);

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** One owner alert by email, for OwnerAlertsService when email is the channel it picked. Links straight to the conversation for a message, My listings
   * for the rest. Returns whether the mail went out. */
  async sendOwnerAlertEmail(
    user: NotifiableUser,
    kind: OwnerAlertKind,
    vars: { title: string; name?: string; phone?: string | null; detail?: string },
    conversationId?: string,
  ): Promise<boolean> {
    if (!user.email) return false;
    const template = { message: 'email/new-message', interest: 'email/listing-interest', reveal: 'email/contact-revealed', callback: 'email/callback-request' }[kind];
    const linkPath = kind === 'message' && conversationId ? `/messages/${conversationId}` : '/my-listings';
    const { subject, text, html } = this.renderPurchaseEmail(
      template,
      {
        title: vars.title,
        senderName: vars.name ?? 'Someone',
        interestedName: vars.name ?? 'Someone',
        name: vars.name ?? 'Someone',
        phone: vars.phone ?? '',
        detail: vars.detail ?? '',
        nextStep: interestNextStep(vars.phone),
      },
      linkPath,
    );
    return this.emailProvider.send(user.email, subject, text, { html });
  }

  /** The email copy of the Featured "ending" and "ended" messages (admin/boost-message.ts builds the wording). In addition to the
   * in-app message, not instead of it. Returns whether the mail went out; false for an owner with no email. */
  async sendFeaturedReminderEmail(
    user: NotifiableUser,
    email: { subject: string; heading: string; preheader: string; paragraphs: string[]; buttonLabel: string; link: string },
  ): Promise<boolean> {
    if (!user.email) return false;
    const { subject, heading, preheader, paragraphs, buttonLabel, link } = email;
    const html = renderEmail({ heading, preheader, paragraphs, button: { label: buttonLabel, url: link } });
    const text = `${paragraphs.join('\n\n')}\n\n${buttonLabel}: ${link}`;
    return this.emailProvider.send(user.email, subject, text, { html });
  }

  /** Boost purchase confirmation — see PaymentsService.handleWebhook's `listing_boost` branch.
   * No WhatsApp template exists yet — see `notifyListingFlagged`'s comment; a phone-only owner
   * gets nothing until one is built. Branded HTML (see emailLayout.ts) rather than a plain-text
   * paragraph — this used to be the one plain-text email in a purchase-confirmation flow next to
   * an otherwise-branded welcome email, and looked like it, which is what prompted this change. */
  async notifyListingBoostActivated(
    user: NotifiableUser,
    listingTitle: string,
    boostDays: number,
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { title: listingTitle, days: pluralDays(boostDays) };
    const { subject, text, html } = this.renderPurchaseEmail('email/boost-activated', vars);

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** Boost + Instant Alerts bundle confirmation — see PaymentsService.handleWebhook's
   * `listing_boost` branch (the `boostIncludesInstantAlerts` case). One combined email rather
   * than firing `notifyListingBoostActivated` and `notifyInstantAlertsActivated` back to back,
   * since the buyer made one purchase, not two. No WhatsApp template exists yet — same gap as
   * the other purchase confirmations in this file. */
  async notifyBoostAndInstantAlertsActivated(
    user: NotifiableUser,
    listingTitle: string,
    boostDays: number,
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { title: listingTitle, days: pluralDays(boostDays) };
    const { subject, text, html } = this.renderPurchaseEmail('email/boost-instant-alerts-activated', vars);

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** Confirms an Instant Alerts purchase actually went through — see
   * PaymentsService.handleWebhook's `instant_alerts` branch. No WhatsApp template exists yet —
   * see `notifyListingFlagged`'s comment; a phone-only owner gets nothing until one is built. */
  async notifyInstantAlertsActivated(
    user: NotifiableUser,
    listingTitle: string,
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { title: listingTitle };
    const { subject, text, html } = this.renderPurchaseEmail('email/instant-alerts-activated', vars);

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** Bhavano Plus (buyer_premium) purchase confirmation — see PaymentsService.handleWebhook's
   * `buyer_premium` branch. No WhatsApp template exists yet — see `notifyListingFlagged`'s
   * comment. */
  async notifyBuyerPremiumActivated(user: NotifiableUser, endsAt: Date): Promise<'email' | 'whatsapp' | null> {
    const vars = { endsAt: endsAt.toLocaleDateString(MARKET.locale) };
    const { subject, text, html } = this.renderPurchaseEmail('email/buyer-premium-activated', vars, '/premium');

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** Seller slot pack purchase confirmation — see PaymentsService.handleWebhook's
   * `seller_slot_pack` branch. */
  async notifySellerSlotPackActivated(
    user: NotifiableUser,
    endsAt: Date,
    totalSlots: number,
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { endsAt: endsAt.toLocaleDateString(MARKET.locale), slots: String(totalSlots) };
    const { subject, text, html } = this.renderPurchaseEmail('email/seller-slot-pack-activated', vars);

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** Agent/Broker Pro purchase confirmation — see PaymentsService.handleWebhook's `agent_pro`
   * branch. `slots` is the total this purchase grants (units × the per-unit slot count), not the
   * unit count itself, to match what the seller actually sees on `/premium`. */
  async notifyAgentProActivated(user: NotifiableUser, endsAt: Date, slots: number): Promise<'email' | 'whatsapp' | null> {
    const vars = { endsAt: endsAt.toLocaleDateString(MARKET.locale), slots: String(slots) };
    const { subject, text, html } = this.renderPurchaseEmail('email/agent-pro-activated', vars);

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** Contact-reveal credit pack purchase confirmation — see PaymentsService.handleWebhook's
   * `contact_reveal_credits` branch. */
  async notifyContactRevealCreditsActivated(
    user: NotifiableUser,
    creditsGranted: number,
    expiresAt: Date,
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { credits: String(creditsGranted), expiresAt: expiresAt.toLocaleDateString(MARKET.locale) };
    const { subject, text, html } = this.renderPurchaseEmail('email/contact-reveal-credits-activated', vars, '/');

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** Referral programme emails (docs/plans/bhavano-referral-program-implementation.md, Phase 6).
   * No WhatsApp template is approved for any of them yet — see `notifyListingFlagged`'s comment;
   * phone-only users get the push notification ReferralNotificationsService sends alongside. */
  async notifyReferralSignup(
    user: NotifiableUser,
    params: { friendName: string; boostDays: number },
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { friend: params.friendName, days: pluralDays(params.boostDays) };
    const { subject, text, html } = this.renderPurchaseEmail('email/referral-signup', vars, '/referrals');
    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  async notifyReferralRewardGranted(
    user: NotifiableUser,
    params: { boostDays: number; expiresAt: Date },
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { days: pluralDays(params.boostDays), expiresAt: params.expiresAt.toLocaleDateString(MARKET.locale) };
    const { subject, text, html } = this.renderPurchaseEmail('email/referral-reward', vars, '/my-listings');
    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  async notifyReferralCreditExpiring(
    user: NotifiableUser,
    params: { boostDays: number; expiresAt: Date },
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { days: pluralDays(params.boostDays), expiresAt: params.expiresAt.toLocaleDateString(MARKET.locale) };
    const { subject, text, html } = this.renderPurchaseEmail('email/referral-credit-expiring', vars, '/my-listings');
    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  async notifyReferralCreditRevoked(user: NotifiableUser): Promise<'email' | 'whatsapp' | null> {
    const { subject, text, html } = this.renderPurchaseEmail('email/referral-credit-revoked', {}, '/referrals');
    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** Instant Alerts' actual per-message payoff — see MessagingService's `wasUnread` gate, which
   * only calls this on the message that flips the owner's unread count from zero to nonzero (one
   * alert per burst, not per message). `senderName` is already a role-label fallback
   * ("Buyer"/"Seller"/"Bhavano Admin") when the sender has no name set — never a raw phone/email,
   * matching the same leak-prevention rule already applied to push-notification titles. No
   * WhatsApp template exists yet — see `notifyListingFlagged`'s comment, likewise the branded
   * HTML. Links straight to the conversation (`linkPath` override), not the generic
   * `/my-listings` `renderPurchaseEmail` defaults to — a reply is the one action this message is
   * actually asking for. */
  async notifyNewMessage(
    user: NotifiableUser,
    params: { senderName: string; listingTitle: string; conversationId: string },
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { title: params.listingTitle, senderName: params.senderName };
    const { subject, text, html } = this.renderPurchaseEmail(
      'email/new-message',
      vars,
      `/messages/${params.conversationId}`,
    );

    return this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
  }

  /** Bhavano Plus's early-access alerts — the proactive counterpart to a buyer having to keep
   * re-checking browse pages themselves. See SavedSearchesService.notifyMatchingBuyers.
   *
   * No WhatsApp template exists yet — see `notifyListingFlagged`'s comment. */
  /** Confirms a requirement captured from an empty search — see
   * docs/plans/property-requirements-demand-side.md.
   *
   * Two separate template folders, not one with an in-template conditional (same reasoning as
   * `notifyBoostPromotion`'s offer/no-offer split) — the message is deliberately honest about
   * which of two things is happening. With an alert (the seeker was inside their free quota, or
   * has Plus) it promises to tell them automatically; without one it can only promise that a
   * person will look, and saying so is better than implying an alert that will never arrive. */
  async notifyRequirementCaptured(
    user: NotifiableUser & { name?: string | null },
    searchLabel: string,
    hasAlert: boolean,
  ): Promise<'email' | 'whatsapp' | null> {
    const vars = { name: user.name ?? 'there', searchLabel };
    const template = hasAlert ? 'email/requirement-captured' : 'email/requirement-captured-no-alert';
    // Without an alert the button offers the paid one, where there is one to buy.
    const linkPath = hasAlert || !MARKET.paymentsEnabled ? '/my-requirements' : '/premium';
    const { subject, text, html } = this.renderPurchaseEmail(template, vars, linkPath);

    return this.dispatchEmailPreferWhatsapp(user, {
      subject,
      text,
      html,
    });
  }

  /** Daily digest of unmet demand to whoever runs the site — see RequirementDigestJob.
   *
   * Exists because Phase 0's value depends entirely on a person reading the requirements queue,
   * and the seeker has by then been told in writing that "our team will get back to you". A
   * screen nobody opens turns that into a broken promise, so this pushes rather than waits to be
   * pulled. Email only (not the WhatsApp-preferring path the rest of this file uses): it's an
   * internal list of several items, which is an email, not a template message. */
  async notifyRequirementDigest(
    admin: NotifiableUser,
    lines: string[],
    openTotal: number,
  ): Promise<'email' | 'whatsapp' | null> {
    const subject = `${lines.length} new requirement${lines.length === 1 ? '' : 's'} — ${openTotal} open`;
    // India's admin address is the default there only: another market's queue is linked once it has an admin site.
    const adminSite = this.config.get<string>('ADMIN_SITE_URL') || (MARKET.id === 'in' ? 'https://admin.bhavano.com' : undefined);
    const body =
      `People searched for these and found nothing:\n\n${lines.map((line) => `• ${line}`).join('\n')}\n\n` +
      `${openTotal} requirement${openTotal === 1 ? ' is' : 's are'} open in total. ` +
      (adminSite
        ? `Work them at ${adminSite}/requirements — each one is both a lead and a gap in inventory.`
        : `Each one is both a lead and a gap in inventory.`);

    return this.dispatchEmailPreferWhatsapp({ ...admin, phone: null }, { subject, text: body });
  }

  /** Tells an owner about demand matching inventory they actually have — see RequirementMatchJob.
   *
   * Digested (one message covering all of their matches) rather than one per requirement, which
   * is the difference between a useful signal and the fastest way to burn the sender domain the
   * whole notification stack depends on. Carries no seeker identity: the reply path is the site,
   * not a phone number handed to whoever received an email. */
  async notifyRequirementsToOwner(
    owner: NotifiableUser,
    lines: string[],
  ): Promise<'email' | 'whatsapp' | null> {
    const site = this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';
    const count = lines.length;
    const who = count === 1 ? 'Someone' : `${count} people`;
    const subject =
      count === 1 ? 'Someone is looking for a property like yours' : `${count} people are looking for properties like yours`;

    // Built directly (not via renderPurchaseEmail/loadTemplate): the count-driven singular/plural
    // wording and the bullet list of search terms don't fit the simple {{var}} substitution the
    // template-file system does — see pluralDays's own comment on pluralising in code, not in a
    // template. Still branded via renderEmail directly, same as notifyBoostPromotion's two-button
    // offer email.
    const paragraphs = [
      `${who} searched Bhavano for something matching what you've listed, and didn't find it:`,
      ...lines.map((line) => `• ${line}`),
      `You're getting this because you've listed in the same area and category. Nobody's contact details are shared either way.`,
    ];
    const buttons = [
      { label: 'List it', url: `${site}/post` },
      { label: 'See matches', url: `${site}/requirements?matches=1` },
    ];
    const html = renderEmail({
      heading: subject,
      preheader: `${who} searched for something matching what you've listed.`,
      paragraphs,
      button: buttons,
    });
    const text =
      `${paragraphs.join('\n\n')}\n\n` + buttons.map((b) => `${b.label}: ${b.url}`).join('\n');

    return this.dispatchEmailPreferWhatsapp(owner, {
      subject,
      text,
      html,
    });
  }

  /** The seeker-facing half of `SavedSearchesService.notifyMatchingBuyers` — "a listing now
   * matches your saved search/requirement", as opposed to `notifyRequirementsToOwner`'s
   * owner-facing "demand matches your inventory". Links straight to the matching listing (same
   * `buildListingPath` every other listing-carrying email in this file uses), not a generic
   * browse page — the seeker already knows what they're looking for, so the button should open
   * exactly the thing that matched. A seeker with the app gets the app notification as well as the email. */
  async notifySavedSearchMatch(
    user: NotifiableUser & { id: string },
    listing: Pick<ListingDetailDto, 'id' | 'slug' | 'category' | 'transactionType' | 'cityName' | 'area' | 'title'>,
    savedSearchName: string,
  ): Promise<Array<'push' | 'email' | 'whatsapp'>> {
    const site = this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';
    const link = `${site}${buildListingPath(listing)}`;
    const vars = { title: listing.title, savedSearchName };

    const tpl = loadTemplate('email/saved-search-match');
    const paragraphs = tpl.paragraphs.map((p) => renderTemplate(p, vars));
    const buttonLabel = tpl.buttonLabel ? renderTemplate(tpl.buttonLabel, vars) : undefined;
    const html = renderEmail({
      heading: renderTemplate(tpl.heading, vars),
      preheader: renderTemplate(tpl.preheader, vars),
      paragraphs,
      button: buttonLabel ? { label: buttonLabel, url: link } : undefined,
    });
    const text = `${paragraphs.join('\n\n')}\n\n` + (buttonLabel ? `${buttonLabel}: ${link}` : link);
    const subject = renderTemplate(tpl.subject, vars);

    const pushed = await this.push.notifySavedSearchMatch(user.id, { listingId: listing.id, listingTitle: listing.title, savedSearchName });
    const other = await this.dispatchEmailPreferWhatsapp(user, { subject, text, html });
    return [...(pushed ? (['push'] as const) : []), ...(other ? [other] : [])];
  }

  /** Fired once, on a user's first-ever login (see AuthService.verifyOtp/loginWithGoogle) —
   * across whichever of email/phone the user has on file, since a phone-OTP signup has no
   * email and a Google signup has no phone. Used to fire email + SMS + WhatsApp simultaneously
   * for anyone with all three on file; now email else WhatsApp like everything else in this file
   * (see `dispatchEmailPreferWhatsapp`). */
  async notifyWelcome(user: {
    name: string | null;
    email: string | null;
    phone: string | null;
  }): Promise<'email' | 'whatsapp' | null> {
    const welcomeTemplate = this.config.get<string>(
      'WHATSAPP_WELCOME_TEMPLATE',
    );
    const { subject, text, html } = this.buildWelcomeEmailContent(user.name);

    return this.dispatchEmailPreferWhatsapp(
      user,
      { subject, text, html },
      // welcome_signup was submitted with positional {{1}}, not named — an array, not the
      // {name: ...} object listing_posted_v2 takes. The variable is the name alone, not a
      // "Hi <name>" greeting, since the approved template supplies its own wording around it.
      welcomeTemplate
        ? { template: welcomeTemplate, params: [user.name ?? 'there'] }
        : undefined,
    );
  }

  /**
   * Admin-triggered promotion of Boost and Instant Alerts for one of an owner's live ads — the
   * button behind AdminService.sendBoostPromotion.
   *
   * **Both channels when the owner has both**, unlike every other notification here: this is an
   * offer rather than a confirmation, and an owner who only reads one of the two would otherwise
   * never see it. The per-listing cooldown in `AdminService.sendBoostPromotion` is what stops
   * "both" turning into "more often". The WhatsApp half goes through MSG91's approved
   * `ad_boost_instant_alert` template rather than the Meta-direct provider, because that template has two dynamic URL buttons and `WhatsappProvider.sendTemplate`
   * only speaks one. It sends only once
   * `MSG91_WHATSAPP_BOOST_PROMO_TEMPLATE_NAME`/`MSG91_WHATSAPP_BOOST_PROMO_NAMESPACE` are set;
   * until then a phone-only owner is reported as skipped rather than as a send that never happened.
   *
   * Its four body values are positional and unnamed, so their meaning is their order: name, ad
   * title, locality, and the date the offer ends. The prices are part of the approved copy's own
   * fixed text rather than variables, which is why the WhatsApp half only goes out while an offer
   * is actually running.
   *
   * The prices are passed in, read live from the admin-editable settings and the live discount
   * row by the caller, rather than hardcoded in the copy: a promotion quoting a price the checkout
   * then contradicts is worse than one that quotes none. When a promo is running, the offer
   * variant of the copy goes out — the discounted figure beside the normal one, and the date it
   * ends.
   */
  async notifyBoostPromotion(
    user: NotifiableUser & { name?: string | null },
    listing: { id: string; title: string; cityName: string; area: string },
    prices: {
      /** What they will actually be charged, discount included. */
      boostPrice: number;
      bundlePrice: number;
      boostDays: number;
      alertsPrice: number;
      /** Present only when a promo is live: the undiscounted figures and the offer's own terms,
       * which switch the message to the offer wording. */
      offer?: { discountPercent: number; boostBasePrice: number; bundleBasePrice: number; endsOn: string };
    },
  ): Promise<Array<{ channel: 'email' | 'whatsapp'; messageId?: string | null }>> {
    const site = this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';
    // Two destinations, one screen: both open the post-ad picker for this ad (BoostProvider now
    // renders BoostBundlePicker), the second with Instant Alerts already ticked. No URL appears in
    // the copy itself — a promotional message full of visible links reads like a phishing attempt,
    // and the two things worth choosing between are buttons.
    const boostLink = `${site}/my-listings?openBoost=${listing.id}`;
    const bundleLink = `${boostLink}&withAlerts=1`;
    const vars = {
      name: user.name ?? 'there',
      title: listing.title,
      location: `${listing.area}, ${listing.cityName}`,
      boostPrice: String(prices.boostPrice),
      bundlePrice: String(prices.bundlePrice),
      boostDays: String(prices.boostDays),
      alertsPrice: String(prices.alertsPrice),
      discountPercent: String(prices.offer?.discountPercent ?? ''),
      boostBasePrice: String(prices.offer?.boostBasePrice ?? ''),
      bundleBasePrice: String(prices.offer?.bundleBasePrice ?? ''),
      offerEnds: prices.offer?.endsOn ?? '',
    };

    // Two folders rather than one with conditional wording: `{{}}` substitution is plain string
    // replacement with no conditionals (see templateLoader), and an offer sentence left half-empty
    // when no promo is live would be worse than either version.
    const tpl = loadTemplate(prices.offer ? 'email/boost-promotion-offer' : 'email/boost-promotion');
    const paragraphs = tpl.paragraphs.map((p) => renderTemplate(p, vars));
    const buttons = [
      tpl.buttonLabel ? { label: renderTemplate(tpl.buttonLabel, vars), url: boostLink } : undefined,
      tpl.secondaryButtonLabel
        ? { label: renderTemplate(tpl.secondaryButtonLabel, vars), url: bundleLink }
        : undefined,
    ].filter((b): b is { label: string; url: string } => b !== undefined);
    const html = renderEmail({
      heading: renderTemplate(tpl.heading, vars),
      preheader: renderTemplate(tpl.preheader, vars),
      paragraphs,
      button: buttons,
    });
    // The text/plain part is the one place a URL has to be spelled out — a button cannot be
    // rendered in plain text, and a text-only client would otherwise show a message with no way to
    // act on it at all.
    const text =
      `${paragraphs.join('\n\n')}\n\n` + buttons.map((b) => `${b.label}: ${b.url}`).join('\n');

    // Both channels when the owner has both, rather than email-else-WhatsApp like every other
    // notification here. This one is an offer, not a receipt: an owner who reads WhatsApp and not
    // email (or the reverse — both are common here) would otherwise never see it, and the send is
    // rate-limited per listing by a 14-day cooldown anyway, so "both" cannot become "twice as
    // often". Every other notification in this file stays email-else-WhatsApp; those are
    // confirmations of something the reader already did, where a second copy is just noise.
    // The MSG91 id rides along so ListingNotificationLog can store it — that is the key a later
    // delivery/read webhook correlates back by (see WhatsappWebhookController). Dropping it, as an
    // earlier version of this did, costs nothing at send time and silently loses every status
    // update afterwards.
    const channels: Array<{ channel: 'email' | 'whatsapp'; messageId?: string | null }> = [];

    if (user.email) {
      const sent = await this.emailProvider.send(
        user.email,
        renderTemplate(tpl.subject, vars),
        text,
        { html },
      );
      if (sent) channels.push({ channel: 'email' });
    }

    // WhatsApp via MSG91's approved `ad_boost_instant_alert`, not the Meta-direct WhatsappProvider
    // the rest of this file's fallbacks use: that template lives on the MSG91 account (its own
    // namespace) and carries **two** dynamic URL buttons, which `WhatsappProvider.sendTemplate`
    // cannot express — it takes a single positional button suffix. Two buttons is exactly what
    // this message wants, so the template shape decided the provider.
    // Only while an offer is running. The approved copy names the offer's end date in `body_4` and
    // carries the prices as its own fixed text, so there is no wording for "no promo on" — and an
    // empty parameter is an error from MSG91, not a gap in a sentence. The email has a second
    // template for that case; WhatsApp simply waits for the next offer.
    if (user.phone && prices.offer) {
      const result = await this.msg91.sendBoostPromotion(
        user.phone,
        {
          name: vars.name,
          title: listing.title,
          // Slots 3 and 4 are the locality and the offer's end date, not prices. The first version
          // sent prices here: MSG91 accepted all four values happily and the message read as
          // nonsense, which is what positional-and-unnamed costs when it is guessed at.
          location: vars.location,
          offerEnds: prices.offer.endsOn,
        },
        // `ad_boost_instant_alert_1` was recreated with a base that makes these resolve directly,
        // so the suffix carries the whole path again — the link in the message is
        // `/my-listings?openBoost=<id>` itself rather than a `/checkout?...` hop. The older
        // template's `/checkout` route stays in place for messages already delivered.
        {
          boostSuffix: `my-listings?openBoost=${listing.id}`,
          bundleSuffix: `my-listings?openBoost=${listing.id}&withAlerts=1`,
        },
      );
      if (result.sent) channels.push({ channel: 'whatsapp', messageId: result.messageId });
    }

    return channels;
  }

  /** The welcome email's subject/text/html — factored out of `notifyWelcome` so
   * `sendWelcomeEmail` (the admin-triggered forced-channel resend) can build the exact same
   * content without going through `dispatchEmailPreferWhatsapp`'s email-else-WhatsApp choice. */
  private buildWelcomeEmailContent(
    name: string | null,
  ): { subject: string; text: string; html: string } {
    const site =
      this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';

    // Copy lives in apps/bff/notification-templates/email/welcome/, not here — see that folder's
    // README. `{{name}}` falls back to "there" rather than the old "Welcome to Bhavano"/plain
    // "Hi," special-casing for a nameless user: one substitution rule shared with
    // notifyListingPosted rather than each notification inventing its own fallback wording.
    const tpl = loadTemplate('email/welcome');
    const vars = { name: name ?? 'there' };
    const paragraphs = tpl.paragraphs.map((p) => renderTemplate(p, vars));
    const buttonLabel = tpl.buttonLabel
      ? renderTemplate(tpl.buttonLabel, vars)
      : undefined;
    const html = renderEmail({
      heading: renderTemplate(tpl.heading, vars),
      preheader: renderTemplate(tpl.preheader, vars),
      paragraphs,
      button: buttonLabel
        ? { label: buttonLabel, url: `${site}/post` }
        : undefined,
    });
    // The text/plain part is not an afterthought: spam filters read it, and some clients show it
    // instead of the HTML. It carries the same call to action as a bare URL, since a link with
    // nothing to hang an href on is useless there.
    const text =
      paragraphs.join('\n\n') +
      (buttonLabel ? `\n\n${buttonLabel}: ${site}/post` : '');

    return { subject: renderTemplate(tpl.subject, vars), text, html };
  }

  /** Shared by every purchase-confirmation notification below (Boost, Boost + Instant Alerts,
   * standalone Instant Alerts, Bhavano Plus, seller slot pack, Agent/Broker Pro, contact-reveal
   * credits) — same template/render pipeline `buildWelcomeEmailContent` and
   * `notifyListingExpiryReminder` already use, so a purchase confirmation looks like the rest of
   * the site's mail instead of the plain, unbranded paragraph these all used to send. `linkPath`
   * defaults to `/my-listings`, right for anything about a specific listing (Boost, Instant
   * Alerts); pass `/premium` or `/` for the account-level plans that aren't. */
  private renderPurchaseEmail(
    templateName: string,
    vars: Record<string, string>,
    linkPath = '/my-listings',
  ): { subject: string; text: string; html: string } {
    const site = this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';
    const link = `${site}${linkPath}`;
    const tpl = loadTemplate(templateName);
    // A paragraph that is only an optional variable (listing-liked's {{nextStep}}) renders empty when there is nothing to say: drop it.
    const paragraphs = tpl.paragraphs.map((p) => renderTemplate(p, vars)).filter((p) => p.trim() !== '');
    const buttonLabel = tpl.buttonLabel ? renderTemplate(tpl.buttonLabel, vars) : undefined;
    const html = renderEmail({
      heading: renderTemplate(tpl.heading, vars),
      preheader: renderTemplate(tpl.preheader, vars),
      paragraphs,
      button: buttonLabel ? { label: buttonLabel, url: link } : undefined,
    });
    const text = `${paragraphs.join('\n\n')}\n\n` + (buttonLabel ? `${buttonLabel}: ${link}` : link);

    return { subject: renderTemplate(tpl.subject, vars), text, html };
  }

  /** Forces the welcome email regardless of whether the user also has a phone — used by the
   * admin Users page's "Send welcome email" bulk action, where the admin has explicitly chosen
   * the channel rather than letting `dispatchEmailPreferWhatsapp` pick one. */
  async sendWelcomeEmail(user: {
    name: string | null;
    email: string;
  }): Promise<'email' | null> {
    const { subject, text, html } = this.buildWelcomeEmailContent(user.name);
    const sent = await this.emailProvider.send(user.email, subject, text, {
      html,
    });
    return sent ? 'email' : null;
  }

  /** Forces the WhatsApp welcome via MSG91 — the real-time path for any phone-only first login
   * (see AuthService.welcomeIfFirstLogin), and also the admin Users page's "Send welcome
   * WhatsApp" bulk action. The one channel proven to actually deliver (see
   * docs/plans/whatsapp-welcome-mobile-signups.md). */
  async sendWelcomeWhatsapp(user: {
    name: string | null;
    phone: string;
  }): Promise<'whatsapp' | null> {
    const sent = await this.msg91.sendWhatsappTemplate(
      user.phone,
      user.name ?? 'there',
    );
    return sent ? 'whatsapp' : null;
  }

  /** A one-time "still live, still available?" nudge at the 30-day mark — see
   * docs/plans/explicit-close-not-auto-expire.md. Not a countdown to anything real anymore (the
   * listing was never going to disappear on its own): just encourages closing it if it's done, or
   * renewing it to keep it fresh if not. Email if the user has one, else WhatsApp once a template
   * exists for this (none does yet — see `notifyListingFlagged`'s comment on what that means).
   * Fired by `ListingExpiryReminderJob`, which already logs to `ListingNotificationLog` itself on
   * a successful send — that part predates this refactor and is untouched. */
  async notifyListingExpiryReminder(
    user: NotifiableUser & { name?: string | null },
    listingTitle: string,
  ): Promise<'email' | 'whatsapp' | null> {
    const site =
      this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';

    const tpl = loadTemplate('email/listing-expiry-reminder');
    const vars = {
      name: user.name ?? 'there',
      title: listingTitle,
    };
    const paragraphs = tpl.paragraphs.map((p) => renderTemplate(p, vars));
    const buttonLabel = tpl.buttonLabel
      ? renderTemplate(tpl.buttonLabel, vars)
      : undefined;
    const link = `${site}/my-listings`;
    const html = renderEmail({
      heading: renderTemplate(tpl.heading, vars),
      preheader: renderTemplate(tpl.preheader, vars),
      paragraphs,
      button: buttonLabel ? { label: buttonLabel, url: link } : undefined,
    });
    const text =
      `${paragraphs.join('\n\n')}\n\n` +
      (buttonLabel ? `${buttonLabel}: ${link}` : link);

    return this.dispatchEmailPreferWhatsapp(user, {
      subject: renderTemplate(tpl.subject, vars),
      text,
      html,
    });
  }

  /**
   * The one channel rule every notification in this file now shares: email if the user has one,
   * else WhatsApp, never both, never SMS. See
   * docs/plans/notification-delivery-tracking-and-engagement-alerts.md for why — short version,
   * SMS is reserved for `AuthService.sendOtp` alone from here on, and this replaces both
   * `dispatch` (email + SMS together) and `dispatchEmailPreferSms` (email else SMS), which this
   * file no longer has any use for.
   *
   * `whatsapp` is optional, and its absence is not an oversight to fix later per call site — it
   * means no approved WhatsApp template exists yet for that notification. Every method below that
   * omits it says so in its own comment. A phone-only user gets nothing from those until one is
   * built (mirroring `notifyListingPosted`'s already-accepted trade for the same reason), which is
   * a real, known gap this refactor introduces for four notifications that used to reach SMS.
   *
   * Reports which channel actually delivered rather than which was merely attempted — the caller
   * uses this to write a `ListingNotificationLog`/`UserNotificationLog` row, so an unattempted or
   * failed send must not be reported as a success.
   */
  private async dispatchEmailPreferWhatsapp(
    user: NotifiableUser,
    email: { subject: string; text: string; html?: string },
    whatsapp?: {
      template: string;
      params: string[] | Record<string, string>;
      buttonUrlSuffix?: string;
    },
  ): Promise<'email' | 'whatsapp' | null> {
    if (user.email) {
      const sent = await this.emailProvider.send(
        user.email,
        email.subject,
        email.text,
        email.html ? { html: email.html } : undefined,
      );
      return sent ? 'email' : null;
    }
    if (user.phone && whatsapp) {
      const sent = await this.whatsapp.sendTemplate(
        user.phone,
        whatsapp.template,
        whatsapp.params,
        whatsapp.buttonUrlSuffix,
      );
      return sent ? 'whatsapp' : null;
    }
    return null;
  }

  /**
   * Push and email for a user with the app (both are free; WhatsApp is not used for them), else the same
   * email-else-WhatsApp rule as everywhere else in this file. Unlike
   * `dispatchEmailPreferWhatsapp`, this is not yet the universal rule for every notification here
   * — only the two new ones that call it (`notifyListingPostedReminder`,
   * `notifyDailyActivityDigest` — see docs/plans/, the owner win-back plan). Every existing
   * real-time notification (new message, favourite, listing interest) keeps its current shape —
   * `PushService` always, `NotificationsService` separately and only while a paid feature
   * (Instant Alerts/Boost) is active — deliberately untouched by this.
   *
   * Checked by push-token existence, not delivery success: the `pushSend` thunk below is
   * `Promise<void>`, so "the user has at least one registered device" is the only signal
   * available to decide whether push already covered this notification before falling through
   * to email/WhatsApp. (`notifyNewMessage`/`notifyListingFavourite`/`notifyListingInterest` — the
   * three real-time ones this dispatcher doesn't touch — now return that same signal themselves,
   * `Promise<boolean>`, since their callers log a push send to `ListingNotificationLog` and had no
   * other way to know whether one was actually attempted.)
   */
  private async dispatchPushPreferEmailPreferWhatsapp(
    userId: string,
    user: NotifiableUser,
    pushSend: () => Promise<void>,
    email: { subject: string; text: string; html?: string },
    whatsapp?: {
      template: string;
      params: string[] | Record<string, string>;
      buttonUrlSuffix?: string;
    },
  ): Promise<Array<'push' | 'email' | 'whatsapp'>> {
    const hasPush = await this.prisma.pushToken.findFirst({
      where: { userId },
      select: { id: true },
    });
    if (hasPush) {
      await pushSend();
      const emailed = await this.dispatchEmailPreferWhatsapp(user, email).catch((error: unknown) => {
        // The push has gone, so the caller must still log it: an unlogged reminder would be sent again.
        this.logger.warn(`Email alongside a push failed for user ${userId}: ${String(error)}`);
        return null;
      });
      return emailed ? ['push', emailed] : ['push'];
    }
    const channel = await this.dispatchEmailPreferWhatsapp(user, email, whatsapp);
    return channel ? [channel] : [];
  }

  /** "You posted recently" — a return nudge a few days after posting (see
   * `ListingPostedReminderJob`), distinct from `notifyListingPosted`'s same-day confirmation.
   * Pushes the Featured upgrade when the listing isn't boosted yet; omits any Featured mention
   * when it already is — two template variants per channel, selected by `isBoosted`, rather than
   * one template with an optional line, since an approved WhatsApp template's text is fixed and
   * can't branch at send time. */
  async notifyListingPostedReminder(
    userId: string,
    user: NotifiableUser & { name?: string | null },
    listingTitle: string,
    isBoosted: boolean,
  ): Promise<Array<'push' | 'email' | 'whatsapp'>> {
    user = await this.withChannelSwitches(userId, user);
    const site =
      this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';
    const templateName = isBoosted
      ? 'email/listing-posted-reminder-featured'
      : 'email/listing-posted-reminder';
    const tpl = loadTemplate(templateName);
    const vars = { name: user.name ?? 'there', title: listingTitle };
    const paragraphs = tpl.paragraphs.map((p) => renderTemplate(p, vars));
    const buttonLabel = tpl.buttonLabel
      ? renderTemplate(tpl.buttonLabel, vars)
      : undefined;
    const link = `${site}/my-listings`;
    const html = renderEmail({
      heading: renderTemplate(tpl.heading, vars),
      preheader: renderTemplate(tpl.preheader, vars),
      paragraphs,
      button: buttonLabel ? { label: buttonLabel, url: link } : undefined,
    });
    const text = `${paragraphs.join('\n\n')}\n\n${buttonLabel ? `${buttonLabel}: ${link}` : link}`;

    const whatsappTemplateKey = isBoosted
      ? 'WHATSAPP_LISTING_POSTED_REMINDER_FEATURED_TEMPLATE'
      : 'WHATSAPP_LISTING_POSTED_REMINDER_TEMPLATE';
    const whatsappTemplate = this.config.get<string>(whatsappTemplateKey);

    return this.dispatchPushPreferEmailPreferWhatsapp(
      userId,
      user,
      () =>
        this.push.notifyListingPostedReminder(userId, vars.title, isBoosted),
      { subject: renderTemplate(tpl.subject, vars), text, html },
      whatsappTemplate
        ? {
            template: whatsappTemplate,
            params: { name: vars.name, title: vars.title },
          }
        : undefined,
    );
  }

  /** "Finish posting your ad" — a listing stuck in `pending_checkout` (fee/boost payment never
   * completed) has no expiry and nobody tells the owner it's waiting unless they happen to come
   * back on their own (see `ListingsService.getSellerAttention`). See docs/plans/
   * pending-checkout-payment-reminder.md. Fired once, ~3-4h after the listing was created still
   * pending. The job retries hourly until at least one channel is recorded; that first recorded
   * channel then deduplicates future attempts for the listing.
   *
   * The link needs the specific listing, not a bare `/my-listings` — `?openPublishCheckout=
   * <id>` is what `PublishCheckoutRecovery.tsx`'s `AutoOpenPublishCheckout` reads to reopen that
   * listing's own checkout modal. The MSG91 template's dynamic URL button carries that listing id.
   *
   * No benefit/comparison language in the copy on purpose — this notification has nothing to
   * sell, just a status and an action, so it should read as UTILITY cleanly (see this plan's own
   * note on why `listing_posted_reminder_v1` didn't, at first).
   *
   * **Every channel the owner has, not the usual push-else-email-else-whatsapp fallback** — a
   * pending payment is money already left on the table, so this is the one notification worth
   * treating like `notifyBoostPromotion`'s "send on both, don't pick one" rule rather than the
   * push-preferring dispatcher most other reminders in this file share. Each channel is sent
   * independently and reported in `channels`; the caller (`PendingCheckoutReminderJob`) logs one
   * `ListingNotificationLog` row per channel, same convention `AdminService.sendBoostPromotion`
   * already established for its own multi-channel send. */
  async notifyPendingCheckoutReminder(
    userId: string,
    user: NotifiableUser & { name?: string | null },
    listingTitle: string,
    listingId: string,
    // The seller saw the Preview step and never asked to post, so there is no payment to speak of failing.
    previewOnly = false,
    // 1 = the 3h reminder; 2 and 3 = the 24h and 72h follow-ups
    // (docs/plans/unpublished-preview-reminder-sequence.md), each with its own email copy.
    stage: 1 | 2 | 3 = 1,
    // The day the ad will go live without payment, when the admin has automatic release on; said by email and push. The
    // approved WhatsApp templates are status-only and cannot carry it.
    goLiveDay: string | null = null,
    // Saved to add photos later (always previewOnly too): what is missing is photos, so the copy and the link are about those.
    photosPending = false,
  ): Promise<Array<{ channel: 'push' | 'email' | 'whatsapp'; messageId?: string | null }>> {
    user = await this.withChannelSwitches(userId, user);
    const site =
      this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';
    const base = photosPending
      ? 'email/photos-needed-reminder'
      : previewOnly
        ? 'email/preview-saved-reminder'
        : 'email/pending-checkout-reminder';
    const tpl = loadTemplate(stage === 1 ? base : `${base}-${stage}`);
    const vars = { name: user.name ?? 'there', title: listingTitle, minPhotos: String(MIN_PHOTOS), helpUrl: `${site}${POST_FOR_ME_PATH}` };
    const paragraphs = tpl.paragraphs.map((p) => renderTemplate(p, vars));
    if (goLiveDay) {
      // After the greeting, ahead of the stage's own text.
      paragraphs.splice(1, 0, `Pay now to go live straight away. If you do not pay, we will put your ad live on ${goLiveDay}.`);
    }
    const buttonLabel = tpl.buttonLabel
      ? renderTemplate(tpl.buttonLabel, vars)
      : undefined;
    // The edit path, not the website's own photos page: the Android app opens every bhavano.com link, and has this one.
    const link = photosPending ? `${site}${addPhotosPath(listingId)}` : `${site}/my-listings?openPublishCheckout=${listingId}`;
    const html = renderEmail({
      heading: renderTemplate(tpl.heading, vars),
      preheader: renderTemplate(tpl.preheader, vars),
      paragraphs,
      button: buttonLabel ? { label: buttonLabel, url: link } : undefined,
    });
    const text = `${paragraphs.join('\n\n')}\n\n${buttonLabel ? `${buttonLabel}: ${link}` : link}`;
    const subject = renderTemplate(tpl.subject, vars);

    const channels: Array<{ channel: 'push' | 'email' | 'whatsapp'; messageId?: string | null }> = [];

    // Checked by push-token existence, not delivery success — same signal
    // `dispatchPushPreferEmailPreferWhatsapp` uses, for the same reason (the send itself is
    // `Promise<void>`).
    const hasPush = await this.prisma.pushToken.findFirst({
      where: { userId },
      select: { id: true },
    });
    if (hasPush) {
      await this.push.notifyPendingCheckoutReminder(userId, vars.title, listingId, previewOnly, stage, goLiveDay, photosPending);
      channels.push({ channel: 'push' });
    }

    if (user.email) {
      const sent = await this.emailProvider.send(user.email, subject, text, {
        html,
        });
      if (sent) channels.push({ channel: 'email' });
    }

    // The approved WhatsApp template says a payment was not received, which is not true of a preview.
    // Follow-ups (stage 2 and 3) reuse the same approved templates, but only when push and email both
    // did not go: three WhatsApp messages in three days to someone we also reach by email is too many.
    if (user.phone && !previewOnly && (stage === 1 || channels.length === 0)) {
      const result = await this.msg91.sendPendingCheckoutReminder(
        user.phone,
        { name: vars.name, title: vars.title },
        listingId,
      );
      if (result.sent) {
        channels.push({ channel: 'whatsapp', messageId: result.messageId });
      }
    }

    // A preview has its own status-only template, sent only when nothing else reached the seller: most sellers who
    // sign in by WhatsApp have no email and no app, and before this got no reminder at all.
    // Someone who saved an ad to add photos later is always sent it at once: the photos are usually on their phone.
    if (user.phone && previewOnly && (channels.length === 0 || (photosPending && stage === 1))) {
      const result = await this.msg91.sendPreviewSavedReminder(
        user.phone,
        { name: vars.name, title: vars.title },
        listingId,
      );
      if (result.sent) {
        channels.push({ channel: 'whatsapp', messageId: result.messageId });
      }
    }

    return channels;
  }

  /** Daily recap of activity on currently Featured listings — an explicit boost benefit. It is
   * additive to, and independent of, the existing real-time push/email/WhatsApp for those same
   * events. See docs/plans/owner-win-back-notifications-and-mobile-email-capture.md. */
  async notifyDailyActivityDigest(
    userId: string,
    user: NotifiableUser & { name?: string | null },
    counts: { views: number; favourites: number; messages: number },
  ): Promise<Array<'push' | 'email' | 'whatsapp'>> {
    user = await this.withChannelSwitches(userId, user);
    const site =
      this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';
    const tpl = loadTemplate('email/daily-activity-digest');
    const vars = {
      name: user.name ?? 'there',
      views: String(counts.views),
      favourites: String(counts.favourites),
      messages: String(counts.messages),
    };
    const paragraphs = tpl.paragraphs.map((p) => renderTemplate(p, vars));
    const buttonLabel = tpl.buttonLabel
      ? renderTemplate(tpl.buttonLabel, vars)
      : undefined;
    const link = `${site}/my-listings`;
    const html = renderEmail({
      heading: renderTemplate(tpl.heading, vars),
      preheader: renderTemplate(tpl.preheader, vars),
      paragraphs,
      button: buttonLabel ? { label: buttonLabel, url: link } : undefined,
    });
    const text = `${paragraphs.join('\n\n')}\n\n${buttonLabel ? `${buttonLabel}: ${link}` : link}`;

    const whatsappTemplate = this.config.get<string>(
      'WHATSAPP_DAILY_ACTIVITY_DIGEST_TEMPLATE',
    );

    return this.dispatchPushPreferEmailPreferWhatsapp(
      userId,
      user,
      () => this.push.notifyDailyActivityDigest(userId, counts),
      { subject: renderTemplate(tpl.subject, vars), text, html },
      whatsappTemplate
        ? { template: whatsappTemplate, params: vars }
        : undefined,
    );
  }

  /**
   * Tells someone their ad went live — the one thing `ListingsService.create` never announced.
   * See docs/plans/post-ad-acknowledgement.md for why this exists and why the channel rule below
   * is deliberately different from every other notification in this file.
   *
   * Email if they have one, else WhatsApp — never both, and no SMS fallback. That last part is a
   * real trade, not an oversight: a phone-only user whose WhatsApp send fails (unconfigured
   * sender, unapproved template, a transient Graph API error) gets told nothing at all. Accepted
   * because the ad itself is unaffected either way — it is already live under `/my-listings` —
   * and because SMS cannot carry this message: DLT registration would need its own approved
   * template for free-form text, which is a separate, larger piece of work than this feature.
   *
   * The email body's actual words live in `apps/bff/notification-templates/listing-posted/`, not
   * here — see that folder's README for why, and for how to change the wording without a code
   * change. This method is the plumbing: which fields go in, which channel gets used, never the
   * copy itself.
   */
  async notifyListingPosted(
    user: NotifiableUser & { name?: string | null },
    listing: Pick<
      ListingDetailDto,
      | 'id'
      | 'slug'
      | 'category'
      | 'transactionType'
      | 'cityName'
      | 'area'
      | 'title'
    >,
    /** The owner's id, added to the email's WhatsApp share link as `ref` so a signup from it
     * counts as their referral. Deliberately never in the WhatsApp template: Bhavano's own
     * WhatsApp messages carry no share link — owners share from their own WhatsApp, in-app. */
    referralCode?: string,
  ): Promise<{ channel: 'email' | 'whatsapp'; messageId?: string | null } | null> {
    const site =
      this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';
    const path = buildListingPath(listing);
    const link = `${site}${path}`;
    const vars = { name: user.name ?? 'there', title: listing.title };

    // Built once regardless of channel: the owner's own email when they have one, and — since
    // notifyListingPosted doesn't route through dispatchEmailPreferWhatsapp's shared BCC handling
    // — support's visibility copy when they're WhatsApp-only and there's no user-facing email to
    // attach a BCC header to instead.
    const tpl = loadTemplate('email/listing-posted');
    const paragraphs = tpl.paragraphs.map((p) => renderTemplate(p, vars));
    // Same message and UTM tags as the web's OwnerWhatsAppShare, so a share from this email is
    // counted with the rest of `owner_share` (docs/plans/growth-beyond-google-ads.md).
    const shareText =
      `${listing.title}\n${listing.area}, ${listing.cityName}\n` +
      `Photos and details on Bhavano — message me there:\n` +
      `${link}?utm_source=whatsapp&utm_medium=share&utm_campaign=owner_share` +
      (referralCode ? `&ref=${encodeURIComponent(referralCode)}` : '');
    const shareLink = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    const buttons = [
      tpl.buttonLabel ? { label: renderTemplate(tpl.buttonLabel, vars), url: link } : undefined,
      tpl.secondaryButtonLabel
        ? { label: renderTemplate(tpl.secondaryButtonLabel, vars), url: shareLink }
        : undefined,
    ].filter((b): b is { label: string; url: string } => b !== undefined);
    const html = renderEmail({
      heading: renderTemplate(tpl.heading, vars),
      preheader: renderTemplate(tpl.preheader, vars),
      paragraphs,
      button: buttons,
    });
    // The plain-text part mirrors the HTML rather than reusing renderEmail's own text — that
    // function only ever produces markup, matching notifyWelcome's separate emailBody/html
    // pair. A link with nothing to hang an href on needs to be a bare URL here instead of a
    // button label, or it would be unreadable in a text-only client.
    const text =
      `${paragraphs.join('\n\n')}\n\n` +
      (buttons.length ? buttons.map((b) => `${b.label}: ${b.url}`).join('\n') : link);
    const subject = renderTemplate(tpl.subject, vars);

    if (user.email) {
      await this.emailProvider.send(user.email, subject, text, {
        html,
        });
      return { channel: 'email' };
    }

    if (user.phone) {
      // Via MSG91's "listing_posted" template, not the Meta-direct WhatsappProvider used
      // elsewhere in this file — see Msg91Provider.sendAdPostedConfirmation. The template repeats
      // the listing title twice in its own wording (title/title2), so both map to the same
      // value; location is "area, city" to match how the rest of the app renders a listing's
      // location. The button's fixed prefix is baked into the approved template itself — only
      // the suffix after it is a per-send variable, so `path` (already leading with "/") has its
      // own leading slash stripped to avoid a doubled one.
      const result = await this.msg91.sendAdPostedConfirmation(
        user.phone,
        {
          name: vars.name,
          title: listing.title,
          title2: listing.title,
          location: `${listing.area}, ${listing.cityName}`,
        },
        path.replace(/^\//, ''),
      );
      return result.sent ? { channel: 'whatsapp', messageId: result.messageId } : null;
    }

    return null;
  }

  /**
   * Shares a listing on the Bhavano Facebook Page — see docs/plans/facebook-page-publishing.md.
   *
   * Unlike `notifyListingPosted`, this isn't addressed to the listing's owner — it's a public
   * Page post, fired for every live listing regardless of who posted it or whether they have
   * contact details on file. `priceText` arrives already formatted (`₹50,000`, a per-unit rate,
   * or "Contact for price") because that formatting — including the per-category per-unit split —
   * lives in `ListingsService.formatListingPrice`, the only place that already has the category's
   * area-field config in hand.
   */
  async publishToFacebookPage(
    listing: Pick<
      ListingDetailDto,
      'id' | 'slug' | 'category' | 'transactionType' | 'cityName' | 'area' | 'title'
    > & { priceText: string },
  ): Promise<{ channel: 'facebook'; messageId: string } | null> {
    if (!this.facebook.configured) return null;

    const site = this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';
    const link = `${site}${buildListingPath(listing)}`;
    const message = `${listing.title}\n${listing.priceText} · ${listing.area}, ${listing.cityName}`;

    const postId = await this.facebook.publishListing(message, link);
    return postId ? { channel: 'facebook', messageId: postId } : null;
  }
}
