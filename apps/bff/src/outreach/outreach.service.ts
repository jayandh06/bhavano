import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import type { OutreachContact, OutreachCampaign } from '@prisma/client';
import type {
  CampaignAudienceFilter,
  CampaignPreviewDto,
  CampaignSendDto,
  CampaignSendsPage,
  ClaimSource,
  ClaimVerificationSendDto,
  CreateOutreachCampaignInput,
  CreateOutreachContactInput,
  ImportOutreachContactsInput,
  ImportOutreachContactsResult,
  ListingDetailDto,
  OutreachCampaignDto,
  OutreachCampaignsPage,
  OutreachContactDto,
  OutreachContactsPage,
  FetchedPairDto,
  PlacesFetchLogEntryDto,
  CreatePlacesFetchLogInput,
  UpdatePlacesFetchLogCountsInput,
  SendStatus,
  UpdateOutreachCampaignInput,
} from '@bhavano/types';
import { PrismaService } from '../prisma/prisma.service';
import { Msg91Provider } from '../notifications/providers/msg91.provider';
import { EmailProvider } from '../notifications/providers/email.provider';
import { renderEmail } from '../notifications/emailLayout';
import { loadTemplate, renderTemplate as renderEmailTemplate } from '../notifications/templateLoader';
import { toE164 } from './phone';
import { ListingsService } from '../listings/listings.service';
import { R2StorageService } from '../storage/r2-storage.service';
import { computeDHash } from '../uploads/photo-hash';
import { extFromMimeType, originalKey } from '../uploads/photo-keys';

const SEND_STATUSES: SendStatus[] = ['queued', 'sent', 'delivered', 'failed', 'suppressed', 'opted_out'];

/** Marketing messages must carry an opt-out instruction to be compliant (and to stay
 * deliverable) — checked at activation rather than send time so a bad template fails loudly
 * before it reaches an audience. */
const OPT_OUT_HINT = /\b(stop|unsubscribe|opt.?out)\b/i;

/** Whether an audience filter narrows anything at all. An empty filter selects EVERY contact (PG
 * owners, coworking operators, scraped agents alike), and the admin "New campaign" form has no
 * audience field, so a campaign made there starts out empty. A real send must name its audience. */
export function hasAudienceScope(filter: CampaignAudienceFilter | null | undefined): boolean {
  if (!filter) return false;
  return (
    (filter.cityIds?.length ?? 0) > 0 ||
    (filter.businessCategories?.length ?? 0) > 0 ||
    (filter.tags?.length ?? 0) > 0 ||
    (filter.statuses?.length ?? 0) > 0 ||
    filter.minRating != null
  );
}

/** Same phone/seed as apps/bff/prisma/seedBulkImportOwner.ts — every listing created this way
 * (or via bulk_upload_listings.py) is posted under this dedicated system account, never the
 * scraped business's own, until they actually claim it. Not imported as a shared constant since
 * the seed script is a standalone one-off (`pnpm prisma:seed:bulk-import-owner`), not a module. */
const BULK_IMPORT_OWNER_PHONE = '9000000002';

const MAX_SCRAPED_PHOTOS = 6;

/** Mirrors export_outreach_contacts_for_listings.py's guess_gender() — kept in sync by hand
 * (Python and TypeScript can't share a source of truth here). Deliberately not matching bare
 * "men"/"women": "women" contains "men" as a substring, which would tag every women-only PG as
 * also-for-men. \b word boundaries additionally stop a keyword matching inside an unrelated
 * longer word. See that function's own test cases (verified in this session) before changing
 * either side without changing both. */
// Updated 2026-10-23: "men" and "women" (with an optional 's) now match as whole words. \b stops "men" matching inside
// "women" or "Amenities", so a women-only PG is not also tagged for men, and PGs named just "Women's PG" or "Womens PG"
// (common in Chennai) are no longer missed. The older note above about bare "men"/"women" is superseded by this.
const MEN_NAME_KEYWORDS = /\b(gents?|boys?|men'?s?)\b/i;
const WOMEN_NAME_KEYWORDS = /\b(ladies|girls?|women'?s?|woman'?s?)\b/i;
const COLIVING_NAME_KEYWORDS = /\bco[\s-]?liv(?:e|ing)\b/i;

/** googlePlaceId-prefixed filenames — matches get_pg_coworking_leads.py's download_photos()
 * naming exactly (`{place_id}_{i}.jpg`). No googlePlaceId at all (a manually-added contact,
 * never scraped) means there's nothing to look for. Exported standalone (doesn't need `this`)
 * so it's directly testable against a real temp directory rather than mocking fs. */
export async function findLocalPhotos(photosDir: string, googlePlaceId: string | null): Promise<string[]> {
  if (!googlePlaceId) return [];
  let entries: string[];
  try {
    entries = await readdir(photosDir);
  } catch {
    return [];
  }
  return entries
    .filter((name) => name.startsWith(`${googlePlaceId}_`) && name.endsWith('.jpg'))
    .sort()
    .slice(0, MAX_SCRAPED_PHOTOS)
    .map((name) => join(photosDir, name));
}

export function guessGender(name: string): string[] {
  if (COLIVING_NAME_KEYWORDS.test(name)) return ['coed', 'men', 'women'];
  const values: string[] = [];
  if (MEN_NAME_KEYWORDS.test(name)) values.push('men');
  if (WOMEN_NAME_KEYWORDS.test(name)) values.push('women');
  return values;
}

/** The admin contacts table's sortable column headers (Name/Rating/City/Listing/Notification/
 * Consent) — 'field' ascending or '-field' descending; anything else (unset, a typo'd value)
 * falls back to the page's original default (newest first). `id: 'asc'` is always the tiebreaker
 * so equal-value rows don't reshuffle between pages.
 *
 * 'listing' and 'notification' don't have a single scalar column that captures what the table
 * actually shows (both are derived from `claimedListing`, an optional to-one relation — see
 * ListingStatus/NotificationStatus in OutreachContactsList.tsx and this file's own
 * listContacts() filter logic for the exact 3-state definitions). Prisma can't express "order by
 * whether an optional relation is null" as a tri-state alongside a raw SQL CASE without dropping
 * to $queryRaw, so both use the closest scalar proxy instead:
 *   - 'listing' sorts by claimedListing.claimedAt — real claims land in date order; "no listing
 *     at all" and "linked but not yet claimed" both have no claimedAt and collapse together at
 *     the unsorted end.
 *   - 'notification' sorts by contactedCount — 0 is reliably "not sent"; higher counts usually
 *     but don't always mean "confirmed" (a listing created directly and claimed without ever
 *     being messaged would show 0 despite being confirmed). Good enough for "show me the most/
 *     least contacted", not a precise not_sent/sent/confirmed ordering.
 * 'consent' sorts directly on consentState — a real enum column, so this one's exact. */
export function buildContactOrderBy(sort?: string): Prisma.OutreachContactOrderByWithRelationInput[] {
  const desc = sort?.startsWith('-') ?? false;
  const field = desc ? sort!.slice(1) : sort;
  const direction: Prisma.SortOrder = desc ? 'desc' : 'asc';
  switch (field) {
    case 'name':
      return [{ name: direction }, { id: 'asc' }];
    case 'rating':
      return [{ googleRating: direction }, { id: 'asc' }];
    case 'city':
      return [{ city: { name: direction } }, { id: 'asc' }];
    case 'listing':
      return [{ claimedListing: { claimedAt: direction } }, { id: 'asc' }];
    case 'notification':
      return [{ contactedCount: direction }, { id: 'asc' }];
    case 'consent':
      return [{ consentState: direction }, { id: 'asc' }];
    default:
      return [{ createdAt: 'desc' }, { id: 'asc' }];
  }
}

export interface ClaimReminderAudienceQuery {
  cityId?: string;
  areaId?: string;
  status?: string;
  businessCategory?: string;
  placesFetchLogId?: string;
  /** 2 = send the second claim message, 3 = the third… Default 2. */
  reminderNumber?: number;
  /** Skip anyone messaged more recently than this. Default 7. */
  minDaysSinceLast?: number;
  /** How many contacts to return for this run. Default 100. */
  limit?: number;
}

export interface ClaimReminderAudience {
  /** Everyone matching, before the limit. */
  total: number;
  items: { id: string; name: string }[];
}

@Injectable()
export class OutreachService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly msg91: Msg91Provider,
    private readonly emailProvider: EmailProvider,
    private readonly listingsService: ListingsService,
    private readonly storage: R2StorageService,
  ) {}

  // --- Contacts -----------------------------------------------------------

  async listContacts(query: {
    offset?: number;
    limit: number;
    search?: string;
    cityId?: string;
    areaId?: string;
    status?: string;
    businessCategory?: string;
    placesFetchLogId?: string;
    consentState?: string;
    hasListing?: string;
    notificationStatus?: string;
    sort?: string;
  }): Promise<OutreachContactsPage> {
    const {
      offset,
      limit,
      search,
      cityId,
      areaId,
      status,
      businessCategory,
      placesFetchLogId,
      consentState,
      hasListing,
      notificationStatus,
      sort,
    } = query;

    const where: Prisma.OutreachContactWhereInput = {
      ...(cityId ? { cityId } : {}),
      ...(areaId ? { areaId } : {}),
      ...(status ? { status: status as OutreachContact['status'] } : {}),
      ...(businessCategory ? { businessCategory } : {}),
      ...(placesFetchLogId ? { placesFetchLogId } : {}),
      ...(consentState ? { consentState: consentState as OutreachContact['consentState'] } : {}),
      ...(hasListing === 'true' ? { claimedListing: { isNot: null } } : {}),
      ...(hasListing === 'false' ? { claimedListing: null } : {}),
      // Mirrors NotificationStatus's own rendering logic in OutreachContactsList.tsx: "confirmed"
      // is claimedListing.claimSource being set (a claim is the one thing that actually proves a
      // send was delivered and acted on); short of that, "sent" is just contactedCount > 0.
      ...(notificationStatus === 'confirmed' ? { claimedListing: { claimSource: { not: null } } } : {}),
      ...(notificationStatus === 'sent'
        ? { contactedCount: { gt: 0 }, NOT: { claimedListing: { claimSource: { not: null } } } }
        : {}),
      ...(notificationStatus === 'not_sent' ? { contactedCount: 0 } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' as const } },
              { phone: { contains: search } },
              { phoneE164: { contains: search } },
              { email: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.outreachContact.findMany({
        where,
        include: { city: true, area: true, claimedListing: { select: { claimedAt: true, claimSource: true } } },
        orderBy: buildContactOrderBy(sort),
        skip: offset ?? 0,
        take: limit,
      }),
      this.prisma.outreachContact.count({ where }),
    ]);

    return {
      items: rows.map((row) => this.toContactDto(row)),
      total,
    };
  }

  /** Who a claim reminder would go to: contacts whose linked listing is still unclaimed and who
   * have been sent the claim message exactly `reminderNumber - 1` times (2 = the second message,
   * 3 = the third), narrowed by the same filters as the contacts list, and not messaged within
   * `minDaysSinceLast` days. Only decides *who*; each contact is then sent through
   * sendClaimVerification, which still enforces opt-out, suppression and missing details. Returns
   * the first `limit` (longest-waiting first) and how many matched in all, so the admin sees the
   * size of what the cap leaves out. */
  async claimReminderAudience(query: ClaimReminderAudienceQuery): Promise<ClaimReminderAudience> {
    const { cityId, areaId, status, businessCategory, placesFetchLogId } = query;
    const reminderNumber = query.reminderNumber ?? 2;
    const minDaysSinceLast = query.minDaysSinceLast ?? 7;
    const limit = query.limit ?? 100;
    const cutoff = new Date(Date.now() - minDaysSinceLast * 24 * 60 * 60 * 1000);

    const where: Prisma.OutreachContactWhereInput = {
      ...(cityId ? { cityId } : {}),
      ...(areaId ? { areaId } : {}),
      ...(status ? { status: status as OutreachContact['status'] } : {}),
      ...(businessCategory ? { businessCategory } : {}),
      ...(placesFetchLogId ? { placesFetchLogId } : {}),
      claimedListing: { is: { claimedAt: null } },
      contactedCount: reminderNumber - 1,
      AND: [
        { consentState: { not: 'opted_out' } },
        // The claim message names the city and area, so a contact without both can't be sent one.
        { cityId: { not: null } },
        { areaId: { not: null } },
        { OR: [{ phoneE164: { not: null } }, { email: { not: null } }] },
        { OR: [{ lastContactedAt: null }, { lastContactedAt: { lte: cutoff } }] },
      ],
    };

    const [items, total] = await Promise.all([
      this.prisma.outreachContact.findMany({
        where,
        select: { id: true, name: true },
        orderBy: [{ lastContactedAt: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }],
        take: limit,
      }),
      this.prisma.outreachContact.count({ where }),
    ]);
    return { total, items };
  }

  /** Distinct `businessCategory` values actually present, for the admin filter dropdown —
   * derived from real data rather than a hardcoded list, so a newly-scraped category (this
   * table currently holds "pg"/"coworking" from Google Maps, but nothing stops a future import
   * adding others) shows up as a filter option without a code change. */
  async listBusinessCategories(): Promise<string[]> {
    const rows = await this.prisma.outreachContact.findMany({
      where: { businessCategory: { not: null } },
      select: { businessCategory: true },
      distinct: ['businessCategory'],
      orderBy: { businessCategory: 'asc' },
    });
    return rows.map((r) => r.businessCategory!).filter(Boolean);
  }

  /** What get_pg_coworking_leads.py checks before running a Text Search for a city — replaces
   * the old fetched_state.json file. Matched by cityId when the city resolved to a real one;
   * falls back to citySearched (case-insensitive) for a city that hasn't been seeded yet, same
   * as PlacesFetchLog's own write side records it. "Already fetched" means at least one row
   * exists for that (area, category) — deliberately not deduped further here, since the caller
   * only needs presence, not the count or history. */
  async listFetchedPairs(citySearched: string, cityId?: string): Promise<FetchedPairDto[]> {
    const rows = await this.prisma.placesFetchLog.findMany({
      where: cityId
        ? { cityId }
        : { cityId: null, citySearched: { equals: citySearched, mode: 'insensitive' } },
      select: { areaId: true, businessCategory: true, queryPrefix: true },
      distinct: ['areaId', 'businessCategory', 'queryPrefix'],
    });
    return rows.map((r) => ({ areaId: r.areaId, businessCategory: r.businessCategory, queryPrefix: r.queryPrefix }));
  }

  /** Paginated, newest-first — powers the admin "Scrape history" page. Distinct from
   * listFetchedPairs above, which is the lightweight skip-check the scraper itself calls. */
  async listPlacesFetchLog(query: {
    offset?: number;
    limit: number;
    cityId?: string;
    businessCategory?: string;
  }): Promise<{ items: PlacesFetchLogEntryDto[]; total: number }> {
    const { offset, limit, cityId, businessCategory } = query;
    const where: Prisma.PlacesFetchLogWhereInput = {
      ...(cityId ? { cityId } : {}),
      ...(businessCategory ? { businessCategory } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.placesFetchLog.findMany({
        where,
        orderBy: [{ fetchedAt: 'desc' }, { id: 'asc' }],
        skip: offset ?? 0,
        take: limit,
      }),
      this.prisma.placesFetchLog.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        citySearched: row.citySearched,
        cityId: row.cityId,
        areaSearched: row.areaSearched,
        areaId: row.areaId,
        businessCategory: row.businessCategory,
        queryPrefix: row.queryPrefix,
        query: row.query,
        resultsFound: row.resultsFound,
        resultsImported: row.resultsImported,
        minRatingFilter: row.minRatingFilter,
        fetchedAt: row.fetchedAt.toISOString(),
      })),
      total,
    };
  }

  /** Created *before* get_pg_coworking_leads.py actually runs the Text Search for this (area,
   * category) pair — resultsFound/resultsImported start at their schema default (0) and get
   * filled in by updatePlacesFetchLogCounts() once known. The id returned here is what the
   * script threads onto every contact that search produces (OutreachContact.placesFetchLogId),
   * which is the whole reason this is a create-then-patch flow rather than one call at the end
   * the way the counts-only version of this worked before. */
  async createPlacesFetchLog(input: CreatePlacesFetchLogInput): Promise<{ id: string }> {
    const row = await this.prisma.placesFetchLog.create({
      data: {
        citySearched: input.citySearched,
        cityId: input.cityId ?? null,
        areaSearched: input.areaSearched ?? null,
        areaId: input.areaId ?? null,
        businessCategory: input.businessCategory,
        queryPrefix: input.queryPrefix,
        query: input.query,
        minRatingFilter: input.minRatingFilter ?? null,
      },
      select: { id: true },
    });
    return { id: row.id };
  }

  async updatePlacesFetchLogCounts(id: string, input: UpdatePlacesFetchLogCountsInput): Promise<void> {
    await this.prisma.placesFetchLog.update({
      where: { id },
      data: { resultsFound: input.resultsFound, resultsImported: input.resultsImported },
    });
  }

  /** Bulk import from a Maps pull or CSV. Upserts on googlePlaceId so re-running the same scrape
   * refreshes ratings instead of duplicating businesses, and drops rows with no usable channel
   * (a contact we can't message is just noise in every audience count). */
  async importContacts(input: ImportOutreachContactsInput): Promise<ImportOutreachContactsResult> {
    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const raw of input.contacts) {
      const phoneE164 = toE164(raw.phone);
      const email = raw.email?.trim().toLowerCase() || null;
      if (!phoneE164 && !email) {
        skipped++;
        continue;
      }

      const data = {
        name: raw.name,
        phone: raw.phone ?? null,
        phoneE164,
        email,
        address: raw.address ?? null,
        lat: raw.lat ?? null,
        lng: raw.lng ?? null,
        cityId: raw.cityId ?? null,
        areaId: raw.areaId ?? null,
        googleRating: raw.googleRating ?? null,
        googleReviewCount: raw.googleReviewCount ?? null,
        googleRatingAt: raw.googleRating != null ? new Date() : null,
        businessCategory: raw.businessCategory ?? null,
        businessStatus: raw.businessStatus ?? null,
        placesFetchLogId: raw.placesFetchLogId ?? null,
        website: raw.website ?? null,
        source: input.source,
        sourceRef: raw.sourceRef ?? input.sourceRef ?? null,
        tags: raw.tags ?? [],
        notes: raw.notes ?? null,
        ...(raw.consentState ? { consentState: raw.consentState } : {}),
        consentSource: raw.consentSource ?? null,
        ...(raw.consentState === 'explicit' ? { consentAt: new Date() } : {}),
      };

      if (raw.googlePlaceId) {
        const existing = await this.prisma.outreachContact.findUnique({
          where: { googlePlaceId: raw.googlePlaceId },
          select: { id: true },
        });
        await this.prisma.outreachContact.upsert({
          where: { googlePlaceId: raw.googlePlaceId },
          // Never downgrade an existing opt-out via re-import — consentState is deliberately
          // omitted from the update path.
          update: { ...data, consentState: undefined, consentAt: undefined },
          create: { ...data, googlePlaceId: raw.googlePlaceId },
        });
        existing ? updated++ : created++;
      } else {
        await this.prisma.outreachContact.create({ data });
        created++;
      }
    }

    return { created, updated, skipped };
  }

  async createContact(input: CreateOutreachContactInput): Promise<OutreachContactDto> {
    const result = await this.importContacts({ source: input.source, contacts: [input] });
    if (result.skipped > 0) {
      throw new BadRequestException('A contact needs at least a valid phone number or an email address');
    }
    const contact = await this.prisma.outreachContact.findFirstOrThrow({
      where: input.googlePlaceId ? { googlePlaceId: input.googlePlaceId } : { name: input.name },
      include: { city: true, area: true },
      orderBy: { createdAt: 'desc' },
    });
    return this.toContactDto(contact);
  }

  /** Records an opt-out on both the contact and the channel-independent suppression list — the
   * latter is what survives the contact being deleted and re-imported by a later scrape. */
  async optOut(contactId: string, reason = 'manual opt-out'): Promise<void> {
    const contact = await this.prisma.outreachContact.findUnique({ where: { id: contactId } });
    if (!contact) throw new NotFoundException(`Contact ${contactId} not found`);

    const values = [contact.phoneE164, contact.email].filter((v): v is string => !!v);
    await this.prisma.$transaction([
      this.prisma.outreachContact.update({
        where: { id: contactId },
        data: { consentState: 'opted_out', optedOutAt: new Date() },
      }),
      ...values.map((value) =>
        this.prisma.suppressionEntry.upsert({
          where: { value },
          update: {},
          create: { value, reason },
        }),
      ),
    ]);
  }

  /** Sends the "verify your listing" WhatsApp to a bulk-imported business, so they can claim
   * the listing bulk_upload_listings.py created for them (see ListingsService.claimListing).
   * Not routed through OutreachCampaign/CampaignSend — this is a deliberate, one-contact,
   * script-triggered send (bulk_upload_listings.py --send-whatsapp), not an automated recurring
   * blast, so the full audience-resolution/audit-trail machinery doesn't apply. Still respects
   * the same compliance gates that machinery would (MSG91_MARKETING_ENABLED, consent/
   * suppression), since this is a cold, business-initiated contact just like a campaign send. */
  /** Sends the claim-verification nudge on **every** channel the contact actually has (email
   * AND WhatsApp, not one-or-the-other) — a deliberate departure from
   * NotificationsService.dispatchEmailPreferWhatsapp's usual email-preferred/WhatsApp-fallback
   * rule, chosen for this flow because "claim your free business listing" is worth the
   * redundancy. Each channel's claim link carries its own `?via=email`/`?via=whatsapp` so
   * ListingsService.claimListing can record which one the owner actually clicked — see
   * Listing.claimSource, surfaced as an admin column. */
  async sendClaimVerification(
    contactId: string,
  ): Promise<{ sent: boolean; channels: ClaimSource[]; reason?: string }> {
    if (this.config.get<string>('MSG91_MARKETING_ENABLED') !== 'true') {
      return { sent: false, channels: [], reason: 'Marketing sending is disabled (set MSG91_MARKETING_ENABLED=true)' };
    }

    const contact = await this.prisma.outreachContact.findUnique({
      where: { id: contactId },
      include: {
        claimedListing: { select: { id: true, claimedAt: true } },
        city: { select: { name: true } },
        area: { select: { name: true } },
      },
    });
    if (!contact) throw new NotFoundException(`Contact ${contactId} not found`);
    if (!contact.claimedListing) return { sent: false, channels: [], reason: 'No claimable listing linked to this contact' };
    if (contact.claimedListing.claimedAt) return { sent: false, channels: [], reason: 'This listing has already been claimed' };
    if (contact.consentState === 'opted_out') return { sent: false, channels: [], reason: 'This contact has opted out' };
    if (!contact.phoneE164 && !contact.email) {
      return { sent: false, channels: [], reason: 'No phone number or email on file for this contact' };
    }
    // The approved WhatsApp template names both — a send with either blank would either fail or
    // read as broken to the recipient, so this is checked rather than sending "undefined".
    if (!contact.city || !contact.area) {
      return { sent: false, channels: [], reason: 'This contact has no city/area on file' };
    }

    // One query for both channels' suppression status rather than two — audiences run large
    // elsewhere in this service, same reasoning as resolveEligible's own batched lookup.
    const suppressedValues = new Set(
      (
        await this.prisma.suppressionEntry.findMany({
          where: {
            value: { in: [contact.phoneE164, contact.email?.toLowerCase()].filter((v): v is string => !!v) },
          },
          select: { value: true },
        })
      ).map((s) => s.value),
    );

    const siteUrl = this.config.get<string>('PUBLIC_SITE_URL') ?? 'https://www.bhavano.com';
    const listingId = contact.claimedListing.id;
    const channels: ClaimSource[] = [];

    // Cold email has its own SMTP account; without one this channel is off, which is not a failed attempt.
    if (
      contact.email &&
      this.emailProvider.outreachConfigured &&
      !suppressedValues.has(contact.email.toLowerCase())
    ) {
      const sent = await this.sendClaimEmail(
        { name: contact.name, email: contact.email, area: contact.area, city: contact.city },
        listingId,
        siteUrl,
      );
      if (sent) channels.push('email');
      // Every attempt gets a row, success or failure — not just the ones that went out (unlike
      // notifyListingPosted's own ListingNotificationLog write, which only logs on success).
      // Without this, a failed send and a delivered-but-ignored one were indistinguishable: both
      // just left contactedCount un-incremented or incremented with no further trace. Raw SMTP
      // has no delivery-status webhook the way MSG91 does (see EmailProvider's own module notes
      // on why — no read-receipt support without a tracking pixel, deliberately not built yet),
      // so `deliveryStatus` for an email row is set directly at write time rather than left for
      // a webhook to fill in later: 'failed' now, or left null meaning "sent, no further signal
      // possible" — never advances to 'delivered'/'read' the way a WhatsApp row's can.
      await this.logClaimVerificationAttempt(listingId, 'email', sent, null);
    }

    if (contact.phoneE164 && !suppressedValues.has(contact.phoneE164)) {
      const result = await this.msg91.sendListingVerificationRequest(
        // Msg91Provider's WhatsApp methods all build `91${phone}` themselves (see
        // NotificationsService's calls, which pass the bare User.phone, never a +91-prefixed
        // one) — phoneE164 already carries the +91, so it's stripped here to avoid doubling it.
        contact.phoneE164.replace(/^\+91/, ''),
        {
          businessName: contact.name,
          area: contact.area.name,
          city: contact.city.name,
          phone: contact.phoneE164,
          claimLink: `${siteUrl}/claim/${listingId}?via=whatsapp`,
        },
        // The "Confirm Ownership" button's URL is this suffix appended to whatever base MSG91 has
        // registered for the template's dynamic button. Confirmed live on 2026-09-13 (a real
        // button copied out of a delivered message) that `claim_listing`'s base was the bare
        // domain — `https://www.bhavano.com/`, NOT `.../claim/` the way buttonUrlBase.txt and an
        // earlier version of this code assumed — so a bare `${listingId}?via=whatsapp` suffix
        // landed on the domain root and the button read "page not found" while the body's own
        // plain-text link (built independently above) worked. Hence the `claim/` prefix here.
        //
        // **This prefix is not base-agnostic, despite what this comment used to claim.** It is
        // correct for a bare-domain base and wrong for a `.../claim/` one, which would produce
        // `/claim/claim/<id>`. The template was renamed to `claim_listing_1` on 2026-09-18 and a
        // rename is a fresh template on Meta's side, so its button base is whatever it was created
        // with: verify by sending one and opening the button before trusting this line.
        `claim/${listingId}?via=whatsapp`,
      );
      if (result.sent) channels.push('whatsapp');
      // Unlike email, this row's providerMessageId lets WhatsappWebhookController's existing,
      // completely generic `updateMany({ where: { providerMessageId } })` advance deliveryStatus
      // to delivered/read on its own — no change needed there at all, it was never filtering by
      // `kind`. This is the one channel where "success" can genuinely mean delivered-and-read,
      // not just "our API call didn't error."
      await this.logClaimVerificationAttempt(listingId, 'whatsapp', result.sent, result.messageId);
    }

    if (channels.length === 0) {
      return {
        sent: false,
        channels: [],
        reason: 'No eligible channel to send on — missing, not configured, suppressed, or every send attempt failed (check server logs)',
      };
    }

    await this.prisma.outreachContact.update({
      where: { id: contactId },
      data: { lastContactedAt: new Date(), contactedCount: { increment: 1 } },
    });
    return { sent: true, channels };
  }

  /** Read side of logClaimVerificationAttempt — every ListingNotificationLog row (kind:
   * "claim_verification") for this contact's linked listing, newest first. Powers the "History"
   * link's claim-verification section on /outreach/sends. A contact with no linked listing at
   * all just has nothing to show — never an error, since "never sent anything" is a completely
   * normal state, not a broken one. */
  async listClaimVerificationSends(contactId: string): Promise<ClaimVerificationSendDto[]> {
    const contact = await this.prisma.outreachContact.findUnique({
      where: { id: contactId },
      select: { claimedListing: { select: { id: true } } },
    });
    if (!contact?.claimedListing) return [];

    const rows = await this.prisma.listingNotificationLog.findMany({
      where: { listingId: contact.claimedListing.id, kind: 'claim_verification' },
      orderBy: { sentAt: 'desc' },
    });
    return rows.map((row) => ({
      id: row.id,
      channel: row.channel,
      sentAt: row.sentAt.toISOString(),
      providerMessageId: row.providerMessageId,
      deliveryStatus: row.deliveryStatus,
      deliveryStatusAt: row.deliveryStatusAt?.toISOString() ?? null,
    }));
  }

  /** Skips the CSV/bulk_upload_listings.py round-trip entirely — creates a real Listing straight
   * from a scraped OutreachContact, using only what's actually known plus a sensible default for
   * whatever a real poster would otherwise have to answer (sharingType/seatType, and for
   * coworking specifically its basic amenities too — parking, internet, printer access, power
   * backup), on the philosophy that the business claiming the listing later is responsible for
   * completing the rest (description, real pricing, its own photos) — see docs/plans/
   * outreach-direct-listing-creation.md. Reuses ListingsService.create() completely unmodified:
   * no validation is bypassed, every default here is chosen specifically to already satisfy it (a
   * real sharingType/seatType value, at least one real photo), so a normal poster's requirements
   * never get quietly relaxed for anyone else.
   *
   * Photos come from wherever get_pg_coworking_leads.py downloaded them when it ran — on the
   * app server itself now (SCRAPED_PHOTOS_DIR), not a laptop, so this can read them straight off
   * disk. A contact with none is refused outright rather than creating a photo-less listing. */
  async createListingFromContact(contactId: string): Promise<ListingDetailDto> {
    const contact = await this.prisma.outreachContact.findUnique({
      where: { id: contactId },
      include: { city: true, area: true, claimedListing: { select: { id: true } } },
    });
    if (!contact) throw new NotFoundException(`Contact ${contactId} not found`);
    if (contact.claimedListing) {
      throw new BadRequestException('This contact already has a listing linked to it');
    }
    if (contact.businessCategory !== 'pg' && contact.businessCategory !== 'coworking') {
      throw new BadRequestException(
        `Direct listing creation only knows pg/coworking's required attributes, not '${contact.businessCategory}'`,
      );
    }
    // Not merely a UI hint — refused here too, so nothing (a stale selection, a direct API call)
    // can create a listing for a business Google itself reports as closed. null (status unknown,
    // e.g. a pre-migration row) is left through deliberately — "unknown" isn't "known closed".
    if (contact.businessStatus && contact.businessStatus !== 'OPERATIONAL') {
      throw new BadRequestException(
        `This business is marked '${contact.businessStatus}' on Google — refusing to create a listing for it`,
      );
    }
    if (!contact.cityId) {
      throw new BadRequestException('This contact has no city on file — resolve that first');
    }

    const photosDir = this.config.get<string>('SCRAPED_PHOTOS_DIR');
    if (!photosDir) {
      throw new BadRequestException('SCRAPED_PHOTOS_DIR is not configured on this server');
    }
    const localPhotoPaths = await findLocalPhotos(photosDir, contact.googlePlaceId);
    if (localPhotoPaths.length === 0) {
      throw new BadRequestException(
        'No downloaded photos found for this contact under SCRAPED_PHOTOS_DIR — re-run the ' +
          'scraper for it, or use the CSV path if photos genuinely never downloaded',
      );
    }

    const owner = await this.prisma.user.findUniqueOrThrow({ where: { phone: BULK_IMPORT_OWNER_PHONE } });

    const listingId = randomUUID();
    const photos = await this.uploadLocalPhotos(listingId, localPhotoPaths);

    const attributes: Record<string, unknown> =
      contact.businessCategory === 'pg'
        ? { sharingType: ['single'], ...(guessGender(contact.name).length ? { gender: guessGender(contact.name) } : {}) }
        : {
            seatType: ['hot-desk', 'dedicated-desk'],
            // A real coworking space overwhelmingly has all four of these — defaulting to "yes"
            // is a far better guess than the categoryFields.ts posting form's own blank/"unknown"
            // starting point (which only pre-fills `internet` this way, via its defaultValue —
            // that default has no effect on this direct-creation path, since it's a UI-only
            // convenience, not applied here). Same claiming-owner-corrects-it-later philosophy as
            // seatType above: wrong is a one-click fix once they're editing their own listing,
            // blank looks broken to the buyer browsing it before then.
            twoWheelerParking: 'yes',
            fourWheelerParking: 'yes',
            internet: 'yes',
            printerAccess: 'yes',
            powerBackup: 'yes',
          };

    // Same "claiming owner corrects it later" philosophy as the attribute defaults above —
    // CreateListingInput.description became mandatory (DESCRIPTION_MIN_LENGTH) after this path
    // was built, and there's no scraped description to carry over, only the business name/category.
    const description =
      contact.businessCategory === 'pg'
        ? `${contact.name} is a PG accommodation listed on Bhavano. Contact the lister for full details on availability, sharing options and amenities.`
        : `${contact.name} is a coworking space listed on Bhavano. Contact the lister for full details on seat types, pricing and amenities.`;

    return this.listingsService.create(
      {
        id: listingId,
        category: contact.businessCategory,
        transactionType: 'rent',
        price: 0,
        // price: 0 ("Contact for price") is only valid for pg/coworking alongside a real
        // priceQualifier — 'onwards' is the one that actually fits "no fixed number yet" (see
        // PRICE_ON_REQUEST_CATEGORIES's own doc comment), not left blank like a sell listing's
        // "Fixed price" option, which doesn't exist for rent at all.
        priceQualifier: 'onwards',
        title: contact.name,
        description,
        cityId: contact.cityId,
        areaId: contact.areaId ?? undefined,
        photos,
        attributes,
        lat: contact.lat ?? undefined,
        lng: contact.lng ?? undefined,
        claimContactId: contact.id,
      },
      owner.id,
      undefined,
      undefined,
      true,
    );
  }

  /** Same three pieces UploadsController.upload() uses per file — computeDHash + putObject under
   * the listing's own originalKey — just driven from local disk instead of a multipart request,
   * since there's no browser in this flow to have uploaded anything. Google's Photo API always
   * returns JPEG for the maxwidth request get_pg_coworking_leads.py makes, so the mime type is
   * fixed rather than sniffed. */
  private async uploadLocalPhotos(
    listingId: string,
    paths: string[],
  ): Promise<{ photoNo: number; hash: string; ext: string }[]> {
    const mimeType = 'image/jpeg';
    const ext = extFromMimeType(mimeType);
    const results: { photoNo: number; hash: string; ext: string }[] = [];
    for (const [i, path] of paths.entries()) {
      const buffer = await readFile(path);
      const hash = await computeDHash(buffer);
      const photoNo = i + 1;
      await this.storage.putObject(originalKey(listingId, photoNo, ext), buffer, mimeType);
      results.push({ photoNo, hash, ext });
    }
    return results;
  }

  /** The claim-verification email's content — see notification-templates/email/claim-listing/
   * for the copy itself. */
  /** kind: 'claim_verification' — a plain string field, same table `notifyListingPosted` already
   * writes to with kind: 'posted' (see listings.service.ts). No new table, no schema change: this
   * reuses ListingNotificationLog exactly as designed, which is also why
   * WhatsappWebhookController never needed touching to pick these rows up too. */
  private async logClaimVerificationAttempt(
    listingId: string,
    channel: 'email' | 'whatsapp',
    sent: boolean,
    providerMessageId: string | null,
  ): Promise<void> {
    await this.prisma.listingNotificationLog.create({
      data: {
        listingId,
        kind: 'claim_verification',
        channel,
        providerMessageId,
        deliveryStatus: sent ? null : 'failed',
        deliveryStatusAt: sent ? null : new Date(),
      },
    });
  }

  private async sendClaimEmail(
    contact: { name: string; email: string; area: { name: string }; city: { name: string } },
    listingId: string,
    siteUrl: string,
  ): Promise<boolean> {
    const tpl = loadTemplate('email/claim-listing');
    const vars = { name: contact.name, area: contact.area.name, city: contact.city.name };
    const paragraphs = tpl.paragraphs.map((p) => renderEmailTemplate(p, vars));
    const buttonLabel = tpl.buttonLabel ? renderEmailTemplate(tpl.buttonLabel, vars) : undefined;
    const claimUrl = `${siteUrl}/claim/${listingId}?via=email`;
    const html = renderEmail({
      heading: renderEmailTemplate(tpl.heading, vars),
      preheader: renderEmailTemplate(tpl.preheader, vars),
      paragraphs,
      button: buttonLabel ? { label: buttonLabel, url: claimUrl } : undefined,
    });
    const text = paragraphs.join('\n\n') + (buttonLabel ? `\n\n${buttonLabel}: ${claimUrl}` : '');

    return this.emailProvider.send(contact.email, renderEmailTemplate(tpl.subject, vars), text, {
      html,
      outreach: true,
    });
  }

  // --- Campaigns ----------------------------------------------------------

  async listCampaigns(query: { offset?: number; limit: number }): Promise<OutreachCampaignsPage> {
    const { offset, limit } = query;

    const [rows, total] = await Promise.all([
      this.prisma.outreachCampaign.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: offset ?? 0,
        take: limit,
      }),
      this.prisma.outreachCampaign.count(),
    ]);

    const stats = await this.statsFor(rows.map((c) => c.id));

    return {
      items: rows.map((row) => this.toCampaignDto(row, stats[row.id])),
      total,
    };
  }

  async getCampaign(id: string): Promise<OutreachCampaignDto> {
    const campaign = await this.prisma.outreachCampaign.findUnique({ where: { id } });
    if (!campaign) throw new NotFoundException(`Campaign ${id} not found`);
    const stats = await this.statsFor([id]);
    return this.toCampaignDto(campaign, stats[id]);
  }

  /** The raw row, for callers that drive the runner directly (the admin's "run now"). */
  async requireCampaignRow(id: string): Promise<OutreachCampaign> {
    const campaign = await this.prisma.outreachCampaign.findUnique({ where: { id } });
    if (!campaign) throw new NotFoundException(`Campaign ${id} not found`);
    return campaign;
  }

  async createCampaign(input: CreateOutreachCampaignInput, createdById: string): Promise<OutreachCampaignDto> {
    const campaign = await this.prisma.outreachCampaign.create({
      data: {
        name: input.name,
        channel: input.channel,
        bodyTemplate: input.bodyTemplate,
        subject: input.subject ?? null,
        dltTemplateId: input.dltTemplateId ?? null,
        audienceFilter: (input.audienceFilter ?? {}) as Prisma.InputJsonValue,
        cadenceCron: input.cadenceCron ?? null,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        ...(input.maxSendsPerRun != null ? { maxSendsPerRun: input.maxSendsPerRun } : {}),
        ...(input.minDaysBetweenSends != null ? { minDaysBetweenSends: input.minDaysBetweenSends } : {}),
        // Defaults to true in the schema — a new campaign can never blast on its first tick.
        ...(input.dryRun != null ? { dryRun: input.dryRun } : {}),
        createdById,
      },
    });
    return this.toCampaignDto(campaign, emptyStats());
  }

  /** Applies an MSG91 delivery report to our send records. Delivery reports are not wired back
   * automatically, so `sent` only ever meant "accepted by the provider": a first real run showed 16
   * delivered and 15 failed (11 of them rejected within a second with no reason, which is what a
   * DND number looks like) while every row still read `sent`. Rows are matched on the provider's
   * request id; ones that don't match are counted, not guessed at.
   *
   * With `blockUnexplainedFailures`, numbers whose message failed with NO reason are added to the
   * suppression list, so they are not paid for again. That is an inference (instant, blank
   * rejection ~ DND), so it is opt-in and the entry says so. Failures that name a reason
   * (absent subscriber, network issue) are temporary and are never blocked. */
  async applyDeliveryReport(
    rows: { requestId: string; status: string; failureReason?: string; deliveredAt?: string }[],
    blockUnexplainedFailures = false,
  ): Promise<{ matched: number; unmatched: number; delivered: number; failed: number; pending: number; blocked: number }> {
    const sends = await this.prisma.campaignSend.findMany({
      where: { providerRef: { in: rows.map((r) => r.requestId) } },
      select: { id: true, providerRef: true, contact: { select: { phoneE164: true } } },
    });
    const byRef = new Map(sends.map((s) => [s.providerRef as string, s]));

    const result = { matched: 0, unmatched: 0, delivered: 0, failed: 0, pending: 0, blocked: 0 };
    const updates: ReturnType<typeof this.prisma.campaignSend.update>[] = [];
    const block: { value: string; channel: 'sms'; reason: string }[] = [];

    for (const row of rows) {
      const send = byRef.get(row.requestId);
      if (!send) {
        result.unmatched++;
        continue;
      }
      result.matched++;
      const status = row.status.trim().toLowerCase();
      if (status === 'delivered') {
        result.delivered++;
        const when = row.deliveredAt ? new Date(row.deliveredAt) : new Date();
        updates.push(
          this.prisma.campaignSend.update({
            where: { id: send.id },
            data: { status: 'delivered', deliveredAt: Number.isNaN(when.getTime()) ? new Date() : when, failureReason: null },
          }),
        );
      } else if (status === 'failed') {
        result.failed++;
        const reason = (row.failureReason ?? '').trim();
        updates.push(
          this.prisma.campaignSend.update({
            where: { id: send.id },
            data: { status: 'failed', failureReason: reason || 'Failed with no reason given (MSG91 report)' },
          }),
        );
        if (blockUnexplainedFailures && !reason && send.contact.phoneE164) {
          block.push({
            value: send.contact.phoneE164,
            channel: 'sms',
            reason: 'Rejected instantly with no reason in an MSG91 delivery report (likely DND)',
          });
        }
      } else {
        result.pending++;
      }
    }

    if (updates.length > 0) await this.prisma.$transaction(updates);
    if (block.length > 0) {
      const created = await this.prisma.suppressionEntry.createMany({ data: block, skipDuplicates: true });
      result.blocked = created.count;
    }
    return result;
  }

  /** Undoes a run whose messages were handed to the provider but never delivered. Delivery
   * reports are not wired back yet, so a message the operator rejected after accepting it (the
   * 07:09 IST run: "Invalid SMS Timing on DLT") stays recorded as `sent`, the contact looks
   * contacted for `minDaysBetweenSends`, and its one send slot is taken — a retry would skip it.
   *
   * Nothing is deleted. The run's rows are marked failed with a reason and moved to a `reset-...`
   * run key (which frees the unique slot but keeps the rendered text for audit). Contacts that
   * were counted as contacted by this run are put back, and the campaign is PAUSED, not
   * scheduled: with dry run off, a scheduled campaign would send at the next in-window hourly
   * tick without anyone pressing a button. Only use this when the messages were not delivered. */
  async resetCampaignRun(id: string): Promise<{ reset: number }> {
    const campaign = await this.prisma.outreachCampaign.findUnique({ where: { id } });
    if (!campaign) throw new NotFoundException(`Campaign ${id} not found`);

    const runKey = campaign.cadenceCron ? new Date().toISOString().slice(0, 10) : 'once';
    const sent = await this.prisma.campaignSend.findMany({
      where: { campaignId: id, runKey, status: 'sent' },
      select: { contactId: true },
    });
    const contactIds = [...new Set(sent.map((s) => s.contactId))];

    await this.prisma.$transaction([
      this.prisma.campaignSend.updateMany({
        where: { campaignId: id, runKey, status: 'sent' },
        data: { status: 'failed', failureReason: 'Reset by admin: reported undelivered', runKey: `reset-${new Date().toISOString()}` },
      }),
      // Rows that never went out (provider error, queued, dry run) also hold the slot.
      this.prisma.campaignSend.updateMany({
        where: { campaignId: id, runKey },
        data: { runKey: `reset-${new Date().toISOString()}` },
      }),
      this.prisma.outreachContact.updateMany({
        where: { id: { in: contactIds }, contactedCount: { lte: 1 } },
        data: { lastContactedAt: null, contactedCount: 0 },
      }),
      this.prisma.outreachContact.updateMany({
        where: { id: { in: contactIds }, contactedCount: { gt: 1 } },
        data: { contactedCount: { decrement: 1 } },
      }),
      this.prisma.outreachContact.updateMany({
        where: { id: { in: contactIds }, status: 'contacted', contactedCount: 0 },
        data: { status: 'new' },
      }),
      this.prisma.outreachCampaign.update({
        where: { id },
        data: { status: 'paused', lastRunAt: null },
      }),
    ]);
    return { reset: contactIds.length };
  }

  /** Activation (status → scheduled/running) is where compliance is enforced: an SMS/WhatsApp
   * campaign without a DLT template will be rejected by MSG91 anyway, and a marketing body with
   * no opt-out instruction is non-compliant — both are far cheaper to catch here than mid-run. */
  async updateCampaign(id: string, input: UpdateOutreachCampaignInput): Promise<OutreachCampaignDto> {
    const existing = await this.prisma.outreachCampaign.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Campaign ${id} not found`);

    const channel = input.channel ?? existing.channel;
    const bodyTemplate = input.bodyTemplate ?? existing.bodyTemplate;
    const dltTemplateId = input.dltTemplateId ?? existing.dltTemplateId;
    const activating = input.status === 'scheduled' || input.status === 'running';

    if (activating) {
      if (channel !== 'email' && !dltTemplateId) {
        throw new BadRequestException(
          'A DLT-registered template id is required before activating an SMS or WhatsApp campaign',
        );
      }
      if (!OPT_OUT_HINT.test(bodyTemplate)) {
        throw new BadRequestException(
          'Marketing messages must tell recipients how to opt out — include "STOP" or "unsubscribe" in the body',
        );
      }
      const audienceFilter = (input.audienceFilter ?? existing.audienceFilter) as CampaignAudienceFilter | null;
      if (!hasAudienceScope(audienceFilter)) {
        throw new BadRequestException(
          'Choose an audience (city, category, tag, status or rating) before activating — an empty audience is every contact',
        );
      }
    }

    const campaign = await this.prisma.outreachCampaign.update({
      where: { id },
      data: {
        ...(input.name != null ? { name: input.name } : {}),
        ...(input.channel != null ? { channel: input.channel } : {}),
        ...(input.status != null ? { status: input.status } : {}),
        ...(input.bodyTemplate != null ? { bodyTemplate: input.bodyTemplate } : {}),
        ...(input.subject !== undefined ? { subject: input.subject ?? null } : {}),
        ...(input.dltTemplateId !== undefined ? { dltTemplateId: input.dltTemplateId || null } : {}),
        ...(input.audienceFilter != null
          ? { audienceFilter: input.audienceFilter as Prisma.InputJsonValue }
          : {}),
        ...(input.cadenceCron !== undefined ? { cadenceCron: input.cadenceCron || null } : {}),
        ...(input.scheduledAt !== undefined
          ? { scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null }
          : {}),
        ...(input.maxSendsPerRun != null ? { maxSendsPerRun: input.maxSendsPerRun } : {}),
        ...(input.minDaysBetweenSends != null ? { minDaysBetweenSends: input.minDaysBetweenSends } : {}),
        ...(input.dryRun != null ? { dryRun: input.dryRun } : {}),
        // Going live after a dry run: clear the dry run's lastRunAt, or a one-shot campaign looks
        // "already run" and the hourly job would never pick it up.
        ...(input.dryRun === false && existing.dryRun ? { lastRunAt: null } : {}),
      },
    });

    const stats = await this.statsFor([id]);
    return this.toCampaignDto(campaign, stats[id]);
  }

  // --- Audience resolution ------------------------------------------------

  /** Contacts matching the campaign's stored filter, before any eligibility rules. */
  audienceWhere(filter: CampaignAudienceFilter): Prisma.OutreachContactWhereInput {
    return {
      ...(filter.cityIds?.length ? { cityId: { in: filter.cityIds } } : {}),
      ...(filter.businessCategories?.length ? { businessCategory: { in: filter.businessCategories } } : {}),
      ...(filter.tags?.length ? { tags: { hasSome: filter.tags } } : {}),
      ...(filter.minRating != null ? { googleRating: { gte: filter.minRating } } : {}),
      ...(filter.statuses?.length
        ? { status: { in: filter.statuses as OutreachContact['status'][] } }
        : {}),
    };
  }

  /** The eligibility rules, in one place so the preview and the actual send can never disagree:
   * never message an opted-out contact, never message someone on the suppression list, never
   * message the same person more often than the campaign's own cadence allows, and require a
   * usable address for the campaign's channel. */
  async resolveEligible(
    campaign: Pick<
      OutreachCampaign,
      'audienceFilter' | 'channel' | 'minDaysBetweenSends' | 'maxSendsPerRun'
    >,
    limit?: number,
  ): Promise<{
    contacts: OutreachContact[];
    audienceSize: number;
    suppressedCount: number;
    recentlyContactedCount: number;
  }> {
    const filter = (campaign.audienceFilter ?? {}) as CampaignAudienceFilter;
    const where = this.audienceWhere(filter);

    const candidates = await this.prisma.outreachContact.findMany({ where });
    const audienceSize = candidates.length;

    const cutoff = new Date(Date.now() - campaign.minDaysBetweenSends * 24 * 60 * 60 * 1000);
    const needsPhone = campaign.channel !== 'email';

    const reachable = candidates.filter((c) =>
      needsPhone ? !!c.phoneE164 : !!c.email,
    );

    // One query rather than per-contact lookups — audiences run to thousands of rows.
    const values = reachable
      .map((c) => (needsPhone ? c.phoneE164 : c.email))
      .filter((v): v is string => !!v);
    const suppressed = new Set(
      (
        await this.prisma.suppressionEntry.findMany({
          where: { value: { in: values } },
          select: { value: true },
        })
      ).map((s) => s.value),
    );

    let suppressedCount = 0;
    let recentlyContactedCount = 0;
    const eligible: OutreachContact[] = [];

    for (const contact of reachable) {
      const value = needsPhone ? contact.phoneE164 : contact.email;
      if (contact.consentState === 'opted_out' || (value && suppressed.has(value))) {
        suppressedCount++;
        continue;
      }
      if (contact.lastContactedAt && contact.lastContactedAt > cutoff) {
        recentlyContactedCount++;
        continue;
      }
      eligible.push(contact);
    }

    const cap = limit ?? campaign.maxSendsPerRun;
    return {
      contacts: eligible.slice(0, cap),
      audienceSize,
      suppressedCount,
      recentlyContactedCount,
    };
  }

  /** Pre-flight check for the admin UI — the same resolution the runner will do, plus a few
   * rendered bodies so a broken placeholder is caught before anything is sent. */
  async previewCampaign(id: string): Promise<CampaignPreviewDto> {
    const campaign = await this.prisma.outreachCampaign.findUnique({ where: { id } });
    if (!campaign) throw new NotFoundException(`Campaign ${id} not found`);

    const resolved = await this.resolveEligible(campaign);
    const withCity = await this.prisma.outreachContact.findMany({
      where: { id: { in: resolved.contacts.slice(0, 3).map((c) => c.id) } },
      include: { city: true },
    });

    return {
      audienceSize: resolved.audienceSize,
      eligibleCount: resolved.contacts.length,
      suppressedCount: resolved.suppressedCount,
      recentlyContactedCount: resolved.recentlyContactedCount,
      sampleBodies: withCity.map((c) => renderTemplate(campaign.bodyTemplate, c, c.city?.name ?? null)),
    };
  }

  // --- Send history -------------------------------------------------------

  async listSends(query: {
    offset?: number;
    limit: number;
    campaignId?: string;
    contactId?: string;
  }): Promise<CampaignSendsPage> {
    const { offset, limit, campaignId, contactId } = query;
    const where: Prisma.CampaignSendWhereInput = {
      ...(campaignId ? { campaignId } : {}),
      ...(contactId ? { contactId } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.campaignSend.findMany({
        where,
        include: { campaign: { select: { name: true } }, contact: { select: { name: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: offset ?? 0,
        take: limit,
      }),
      this.prisma.campaignSend.count({ where }),
    ]);

    return {
      items: rows.map(
        (row): CampaignSendDto => ({
          id: row.id,
          campaignId: row.campaignId,
          campaignName: row.campaign.name,
          contactId: row.contactId,
          contactName: row.contact.name,
          channel: row.channel,
          status: row.status,
          runKey: row.runKey,
          renderedBody: row.renderedBody,
          sentAt: row.sentAt?.toISOString() ?? null,
          failureReason: row.failureReason,
          createdAt: row.createdAt.toISOString(),
        }),
      ),
      total,
    };
  }

  // --- Mapping ------------------------------------------------------------

  private async statsFor(campaignIds: string[]): Promise<Record<string, Record<SendStatus, number>>> {
    const out: Record<string, Record<SendStatus, number>> = {};
    for (const id of campaignIds) out[id] = emptyStats();
    if (campaignIds.length === 0) return out;

    const grouped = await this.prisma.campaignSend.groupBy({
      by: ['campaignId', 'status'],
      where: { campaignId: { in: campaignIds } },
      _count: { _all: true },
    });
    for (const row of grouped) {
      out[row.campaignId][row.status] = row._count._all;
    }
    return out;
  }

  private toContactDto(
    row: OutreachContact & {
      city?: { name: string } | null;
      area?: { name: string } | null;
      claimedListing?: { claimedAt: Date | null; claimSource?: ClaimSource | null } | null;
    },
  ): OutreachContactDto {
    return {
      id: row.id,
      name: row.name,
      phone: row.phone,
      phoneE164: row.phoneE164,
      email: row.email,
      address: row.address,
      lat: row.lat,
      lng: row.lng,
      cityId: row.cityId,
      cityName: row.city?.name ?? null,
      areaName: row.area?.name ?? null,
      googleRating: row.googleRating,
      googleReviewCount: row.googleReviewCount,
      googleRatingAt: row.googleRatingAt?.toISOString() ?? null,
      googlePlaceId: row.googlePlaceId,
      businessCategory: row.businessCategory,
      businessStatus: row.businessStatus,
      placesFetchLogId: row.placesFetchLogId,
      website: row.website,
      source: row.source,
      sourceRef: row.sourceRef,
      status: row.status,
      tags: row.tags,
      notes: row.notes,
      consentState: row.consentState,
      lastContactedAt: row.lastContactedAt?.toISOString() ?? null,
      contactedCount: row.contactedCount,
      userId: row.userId,
      createdAt: row.createdAt.toISOString(),
      hasClaimableListing: !!row.claimedListing && !row.claimedListing.claimedAt,
      hasListing: !!row.claimedListing,
      /** Set only once claimedAt is set too — see Listing.claimSource's own doc comment: the
       * channel is recorded at claim time, from the ?via= the claim link carried, not at send
       * time. A claimed listing with this still null just means the ?via param was missing
       * (e.g. someone pasted the bare /claim/<id> URL) — still a real claim, just an unknown
       * channel, not a failure of anything. */
      claimedViaChannel: row.claimedListing?.claimedAt ? (row.claimedListing.claimSource ?? null) : null,
    };
  }

  private toCampaignDto(row: OutreachCampaign, stats: Record<SendStatus, number>): OutreachCampaignDto {
    return {
      id: row.id,
      name: row.name,
      channel: row.channel,
      status: row.status,
      bodyTemplate: row.bodyTemplate,
      subject: row.subject,
      dltTemplateId: row.dltTemplateId,
      audienceFilter: (row.audienceFilter ?? {}) as CampaignAudienceFilter,
      cadenceCron: row.cadenceCron,
      scheduledAt: row.scheduledAt?.toISOString() ?? null,
      lastRunAt: row.lastRunAt?.toISOString() ?? null,
      maxSendsPerRun: row.maxSendsPerRun,
      minDaysBetweenSends: row.minDaysBetweenSends,
      dryRun: row.dryRun,
      createdAt: row.createdAt.toISOString(),
      stats,
    };
  }
}

function emptyStats(): Record<SendStatus, number> {
  return Object.fromEntries(SEND_STATUSES.map((s) => [s, 0])) as Record<SendStatus, number>;
}

/** Resolves {{name}}/{{city}} against a contact. Unknown placeholders are left intact rather
 * than blanked, so a typo shows up as "{{frist_name}}" in the preview instead of silently
 * vanishing into a message that reads fine but says the wrong thing. */
export function renderTemplate(
  template: string,
  contact: Pick<OutreachContact, 'name' | 'businessCategory'>,
  cityName: string | null,
): string {
  const values: Record<string, string> = {
    name: contact.name,
    city: cityName ?? '',
    category: contact.businessCategory ?? '',
  };
  return template.replace(/\{\{(\w+)\}\}/g, (whole, key: string) =>
    key in values ? values[key] : whole,
  );
}
