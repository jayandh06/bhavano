import { CHANNEL_MEASURES, CHANNELS, type Channel, type ChannelFigures, type ChannelsDto } from '@bhavano/types/channels';
import { bucketSpans, type ReportRange } from './ads-and-sales.report';

/** Which channel a visit or a person belongs to, and the sums behind the Channels page. Pure: no database, no clock. */

/** Before this day almost no visit was confirmed to be a real browser, so visits cannot be told from automated ones. */
export const VISITS_KNOWN_FROM = '2026-09-17';

export interface Origin {
  source: string | null;
  medium: string | null;
  /** Has a Google click id or an ad campaign id. */
  adClick: boolean;
  /** The campaign id is one of Meta's (15 digits or more). */
  metaCampaign: boolean;
  /** A visit made in our app. */
  app: boolean;
}

const APP_STORES = new Set(['google-play', 'app-store', 'bhavano_web']);
const AI = /(^|\.)(chatgpt\.com|openai(\.com)?|perplexity(\.ai)?|claude\.ai|copilot\.microsoft\.com|gemini\.google\.com)$/;
const SOCIAL = /(^|\.)(facebook(\.com)?|instagram(\.com)?|whatsapp(\.com)?|wl\.co|linkedin(\.com)?|twitter\.com|x\.com|t\.co|youtube\.com|reddit\.com|pinterest\.com)$/;
const SEARCH = /^(www\.)?google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$|^syndicatedsearch\.goog$|(^|\.)(bing\.com|yahoo\.com|duckduckgo\.com|baidu\.com|ecosia\.org|yandex\.[a-z]+)$|^search\.brave\.com$/;
/** Not a place anyone was sent from: no referrer, coming back from Google's sign-in page, or our own site. */
const DIRECT = /^(direct|\(not set\)|\(direct\)|accounts\.google\.com|(www\.|admin\.|admin-us\.)?bhavano\.com)$/;

export function channelOf(o: Origin): Channel {
  const source = (o.source ?? 'direct').toLowerCase();
  if (o.medium === 'paid_social' || o.metaCampaign) return 'meta_ads';
  if (o.adClick || o.medium === 'cpc') return 'google_ads';
  if (o.app || APP_STORES.has(source)) return 'app';
  if (AI.test(source)) return 'ai';
  // Listings shared from the site or the app carry medium "share", whatever they were shared through.
  if (o.medium === 'share' || SOCIAL.test(source)) return 'social';
  if (SEARCH.test(source)) return 'search';
  return DIRECT.test(source) ? 'direct' : 'other';
}

interface Row {
  day: string;
  channel: Channel;
  count: number;
}

export interface ChannelsData {
  /** Real browsers only. `abroad`: from another country and not an ad click. */
  visits: (Row & { abroad: boolean })[];
  signups: Row[];
  listings: Row[];
  /** In the market's currency; `amount` is in whole units. */
  sales: (Row & { amount: number })[];
}

const total = <T extends Row>(rows: T[], from: string, to: string, channel: Channel | null, pick: (row: T) => number) =>
  rows.reduce((sum, r) => (r.day >= from && r.day <= to && (channel === null || r.channel === channel) ? sum + pick(r) : sum), 0);

/** One channel's figures over some days, or every channel's. Visits are unknown for days that all come before they were tracked. */
function figures(data: ChannelsData, from: string, to: string, channel: Channel | null): ChannelFigures {
  const count = (r: Row) => r.count;
  return {
    visits: to < VISITS_KNOWN_FROM ? null : total(data.visits.filter((r) => !r.abroad && r.day >= VISITS_KNOWN_FROM), from, to, channel, count),
    signups: total(data.signups, from, to, channel, count),
    listings: total(data.listings, from, to, channel, count),
    payments: total(data.sales, from, to, channel, count),
    sales: total(data.sales, from, to, channel, (r) => r.amount),
  };
}

export function buildChannels(data: ChannelsData, range: ReportRange): ChannelsDto {
  const { from, to, today, bucket, compare } = range;
  const rows = CHANNELS.map((channel) => {
    const previous = compare && figures(data, compare.previousFrom, compare.previousTo, channel);
    // Part of the earlier period has no visits to count, which would make any change look like growth.
    if (previous && compare.previousFrom < VISITS_KNOWN_FROM) previous.visits = null;
    return {
      channel,
      ...figures(data, from, to, channel),
      compared: compare && previous && { current: figures(data, compare.from, compare.to, channel), previous },
    };
  }).filter((r) => [r, r.compared?.previous].some((f) => f && CHANNEL_MEASURES.some((m) => f[m])));

  return {
    from,
    to,
    today,
    bucket,
    visitsFrom: from > VISITS_KNOWN_FROM ? from : VISITS_KNOWN_FROM,
    visitsAbroad: total(data.visits.filter((r) => r.abroad && r.day >= VISITS_KNOWN_FROM), from, to, null, (r) => r.count),
    comparison: compare,
    totals: figures(data, from, to, null),
    rows,
    points: bucketSpans(range).map(({ start, end }) => {
      const each = rows.map(({ channel }) => figures(data, start, end, channel));
      return {
        start,
        end,
        partial: today >= start && today <= end,
        values: {
          visits: each.map((f) => f.visits),
          signups: each.map((f) => f.signups),
          listings: each.map((f) => f.listings),
          payments: each.map((f) => f.payments),
          sales: each.map((f) => f.sales),
        },
      };
    }),
  };
}
