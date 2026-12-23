import { parseMapsUrl, placeNameFromMapsUrl, pointFromMapsUrl } from '@bhavano/types/mapsLink';
import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  Area as AreaDto,
  City as CityDto,
  PlaceAutocompletePrediction,
  PlaceGeocodeResultDto,
  ReverseGeocodeResultDto,
} from '@bhavano/types';
import { slugify } from '@bhavano/types/slugify';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { PrismaService } from '../prisma/prisma.service';
import { logThirdPartyCall, maskUrlParam } from '../logging/thirdPartyCallLogger';
import { cleanAreaName } from './area-name';
import type { Area, City } from '@prisma/client';
import { MARKET } from '../market/market-config';
import { citySlug as toCitySlug } from '@bhavano/types/citySlug';

interface GoogleGeocodeAddressComponent {
  long_name: string;
  short_name: string;
  types: string[];
}

interface GoogleGeocodeResult {
  formatted_address: string;
  address_components: GoogleGeocodeAddressComponent[];
}

interface GoogleGeocodeResponse {
  status: string;
  results: GoogleGeocodeResult[];
  error_message?: string;
}

/** True for an undefined/empty name, or one containing only ASCII — the range every English
 * place name Google returns actually falls in, punctuation and digits included. Deliberately not
 * a narrower "letters only" check: legitimate names contain "-", "'", "." (Rajaji Nagar,
 * D'Souza Circle, St. Marks Road), and this only needs to catch a name in a different script,
 * not validate its shape. See reverseGeocodeGoogle's own comment for the incident this closes. */
function isLatinText(name: string | undefined): name is string {
  return !!name && /^[\x00-\x7F]*$/.test(name);
}

/** Google's `formatted_address` is one pre-composed, comma-delimited string, so unlike the
 * address_components above there's no separate translated alternative to fall back to — the
 * fields feeding it just get built from the individual segments untranslated when Google has
 * never registered an English name for that specific feature. Confirmed live: `language=en`
 * still returned "...off ಬನ್ನೇರುಘಟ್ಟ ಮುಖ್ಯ ರಸ್ತೆ..." — a road name — inside an otherwise-English
 * address for a Bengaluru pin. Dropping the offending segment (rather than the whole address)
 * keeps the building/landmark/locality/city/state/country segments that did translate correctly,
 * which is everything a seller's address actually needs. Falls back to the untouched original if
 * every segment were non-Latin, so a real but fully-local-script result never renders as "". */
function stripNonLatinSegments(formattedAddress: string): string {
  const kept = formattedAddress.split(', ').filter(isLatinText);
  return kept.length > 0 ? kept.join(', ') : formattedAddress;
}

/** Google components that can name the market city. Sublocality is the area, not a candidate. */
/** A named town/city. Trusted as the market city on its own. */
const TOWN_COMPONENT_TYPES = ['locality', 'postal_town'];
/** A district or taluk. Covers a huge area (often 50+ km across), and Google's boundaries lag
 * reality — Pallavaram/Tambaram are still labelled with the pre-2019 "Kancheepuram" district
 * though they are part of Chennai's metro — so it is only a fallback for a pin no curated city's
 * catchment contains. See docs/plans/district-name-vs-catchment-city.md. */
const DISTRICT_COMPONENT_TYPES = ['administrative_area_level_2', 'administrative_area_level_3'];

/** Components that can name the area, most-preferred first. */
const PLACE_COMPONENT_TYPES = [
  'sublocality_level_1',
  'sublocality',
  'sublocality_level_2',
  'sublocality_level_3',
  'neighborhood',
];

/** A gated community or building, not a locality: "Green Villas", "Prestige Towers". Such a name
 * must not become an area (and so a public URL segment). "Layout" and "Nagar" are deliberately
 * absent: HSR Layout and Rajaji Nagar are real localities. */
const SOCIETY_NAME =
  /\b(villas?|apartments?|residency|residences?|towers?|heights|enclave|society|homes|gardens?|township|phase\s*\d+)\b/i;

export function looksLikeSociety(name: string): boolean {
  return SOCIETY_NAME.test(name);
}

const ADMIN_NAME_SUFFIX = /\s+(Urban|Rural|District|Taluk|Tehsil|Tahsil|North|South|East|West|Central)$/i;

/** "Coimbatore North" → "Coimbatore", "Bengaluru Urban" → "Bengaluru". Trailing qualifiers only,
 * applied until none remain. Does not turn "South Delhi" into "Delhi" (the qualifier is leading)
 * and does not fuzzy-match "Delhi" to "Delhi NCR". */
function normalizeAdminName(name: string): string {
  let current = name.trim();
  let next = current.replace(ADMIN_NAME_SUFFIX, '').trim();
  while (next.length > 0 && next !== current) {
    current = next;
    next = current.replace(ADMIN_NAME_SUFFIX, '').trim();
  }
  return current;
}

function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** A known area's own coordinates count as that area only this close to the pin. */
const AREA_PIN_MATCH_KM = 5;

function uniqueNames(names: (string | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of names) {
    const trimmed = name?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

interface GooglePlacesAutocompleteResponse {
  status: string;
  predictions: { place_id: string; description: string }[];
  error_message?: string;
}

interface GooglePlaceDetailsResponse {
  status: string;
  result?: { geometry?: { location?: { lat: number; lng: number } } };
  error_message?: string;
}

interface GoogleFindPlaceResponse {
  status: string;
  candidates?: { geometry?: { location?: { lat: number; lng: number } } }[];
}

/** A shared link redirects once, sometimes twice. */
const MAPS_LINK_MAX_HOPS = 4;
const MAPS_LINK_TIMEOUT_MS = 5000;

function toDto(city: City): CityDto {
  return {
    id: city.id,
    name: city.name,
    state: city.state,
    lat: city.lat,
    lng: city.lng,
    isPopular: city.isPopular,
    isServed: city.isServed,
  };
}

function toAreaDto(area: Area): AreaDto {
  return { id: area.id, name: area.name, cityId: area.cityId, lat: area.lat, lng: area.lng };
}

@Injectable()
export class LocationsService {
  private readonly logger = new Logger(LocationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @InjectPinoLogger(LocationsService.name) private readonly callLogger: PinoLogger,
  ) {}

  async searchCities(q?: string, all?: boolean): Promise<CityDto[]> {
    if (!q && all) {
      const cities = await this.prisma.city.findMany({
        orderBy: [{ isPopular: 'desc' }, { name: 'asc' }],
      });
      return cities.map(toDto);
    }

    if (!q) {
      const popular = await this.prisma.city.findMany({
        where: { isPopular: true },
        orderBy: { name: 'asc' },
      });
      return popular.map(toDto);
    }

    const matches = await this.prisma.city.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { state: { contains: q, mode: 'insensitive' } },
        ],
      },
      orderBy: { name: 'asc' },
      take: 10,
    });
    return matches.map(toDto);
  }

  async searchAreas(cityId: string, q?: string, all?: boolean): Promise<AreaDto[]> {
    const matches = await this.prisma.area.findMany({
      where: { cityId, ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}) },
      orderBy: { name: 'asc' },
      // `all=true` (the multi-select area filter, which needs every area in the city) drops the
      // cap the location-picker's autocomplete-style search otherwise wants.
      ...(all ? {} : { take: 15 }),
    });
    return matches.map(toAreaDto);
  }

  /** Active, live listing count per area in a city, for ranking the area links on city pages (the
   * footer, "Explore nearby") by how much is actually there instead of alphabetically. Only areas
   * with at least one listing appear. Public data; the web app caches it. */
  async areaListingCounts(cityId: string): Promise<Record<string, number>> {
    const rows = await this.prisma.$queryRaw<{ areaId: string; count: number }[]>`
      SELECT l."areaId" AS "areaId", COUNT(*)::int AS "count"
      FROM "Listing" l
      WHERE l."cityId" = ${cityId} AND l."status" = 'active' AND l."publishState" = 'live'
      GROUP BY l."areaId"`;
    return Object.fromEntries(rows.map((r) => [r.areaId, r.count]));
  }

  /** Former city slug left behind when a user-submitted city was merged onto a curated one.
   * The web catch-all 308s `/{slug}/...` to this city. */
  async resolveSlugRedirect(slug: string): Promise<CityDto | null> {
    const redirect = await this.prisma.citySlugRedirect.findUnique({
      where: { slug },
      include: { city: true },
    });
    return redirect ? toDto(redirect.city) : null;
  }

  /** Case-insensitive match against existing areas in the city first, so casing/whitespace
   * variants of an already-known area ("koramangala" vs "Koramangala") don't create a duplicate.
   * Shared by ListingsService (posting a new ad) and SavedSearchesService (saving a search with
   * an area not yet in the curated list). */
  async ensureArea(cityId: string, name?: string): Promise<Area> {
    if (!name?.trim()) throw new BadRequestException('Either areaId or areaName is required');
    const trimmed = cleanAreaName(name);
    // slugify() strips anything outside [a-z0-9] — a name entirely in a non-Latin script (or
    // entirely punctuation/emoji) collapses to "", which can never be resolved back from a URL
    // (see resolveArea in apps/web/src/lib/browseRoute.ts, an exact slugify(name) match). Refuse
    // it here rather than silently creating an area no listing under it could ever be reached
    // through — see ensureCity's own guard below for the real incident this was found from.
    if (!slugify(trimmed)) {
      throw new BadRequestException('That location name needs at least one letter or number to build a URL from');
    }

    const existing = await this.prisma.area.findFirst({
      where: { cityId, name: { equals: trimmed, mode: 'insensitive' } },
    });
    if (existing) return existing;

    return this.prisma.area.create({ data: { name: trimmed, cityId, source: 'user-submitted' } });
  }

  /** Curated city whose catchment contains this pin, choosing the nearest centroid when more than
   * one circle overlaps. Null when the pin is outside every curated city. User-submitted cities
   * are never candidates — a ward that was previously auto-created as its own city must not win
   * the next pin dropped near it. See docs/plans/canonical-city-catchment.md. */
  private cityWithinCatchment(curated: City[], lat: number, lng: number): City | null {
    let best: { city: City; distance: number } | null = null;
    for (const candidate of curated) {
      const distance = distanceKm(lat, lng, candidate.lat, candidate.lng);
      const radius = candidate.catchmentKm > 0 ? candidate.catchmentKm : 25;
      if (distance <= radius && (!best || distance < best.distance)) {
        best = { city: candidate, distance };
      }
    }
    return best?.city ?? null;
  }

  /** When several curated areas share a name, prefer the one whose own pin is within
   * AREA_PIN_MATCH_KM, else the single candidate whose city catchment contains the pin. */
  private cityFromKnownAreas(
    areas: (Area & { city: City })[],
    lat: number,
    lng: number,
  ): City | null {
    if (areas.length === 0) return null;
    const nearPin = areas.filter(
      (area) =>
        area.lat != null && area.lng != null && distanceKm(lat, lng, area.lat, area.lng) <= AREA_PIN_MATCH_KM,
    );
    if (nearPin.length === 1) return nearPin[0].city;
    if (nearPin.length > 1) {
      return nearPin.reduce((nearest, area) =>
        distanceKm(lat, lng, area.lat!, area.lng!) < distanceKm(lat, lng, nearest.lat!, nearest.lng!) ? area : nearest,
      ).city;
    }
    const inCatchment = areas.filter(
      (area) => distanceKm(lat, lng, area.city.lat, area.city.lng) <= (area.city.catchmentKm > 0 ? area.city.catchmentKm : 25),
    );
    if (inCatchment.length === 1) return inCatchment[0].city;
    return null;
  }

  /** Case-insensitive match on (name, state) first, so casing variants of an already-known city
   * don't create a duplicate — mirrors `ensureArea`'s semantics. Unlike `ensureArea`, City can
   * come back `null`: a same-slug collision with an existing city in a *different* state would be
   * permanently unreachable via `resolveCity` (apps/web/src/lib/browseRoute.ts matches purely on
   * slugify(name), no state disambiguation in the URL) — the caller treats `null` the same as an
   * unmatched location today, rather than creating an unroutable duplicate. No longer called from
   * `reverseGeocodeGoogle` — a pin never mints a city. See docs/plans/canonical-city-catchment.md. */
  async ensureCity(name: string, state: string, lat: number, lng: number): Promise<City | null> {
    const trimmedName = name.trim();
    const trimmedState = state.trim();

    const existing = await this.prisma.city.findFirst({
      where: { name: { equals: trimmedName, mode: 'insensitive' }, state: { equals: trimmedState, mode: 'insensitive' } },
    });
    if (existing) return existing;

    // Real incident this guards against: Google's Geocoding API returned "मुंबई"/"महाराष्ट्र"
    // (Devanagari) for a dropped pin instead of "Mumbai"/"Maharashtra" — reverseGeocodeGoogle's
    // request didn't pin a response language, so Google fell back to the locality's local script.
    // slugify() strips anything outside [a-z0-9], so a non-Latin name collapses to "" — the
    // listing that got created under that city was permanently unreachable (every one of its
    // URLs, e.g. buildListingPath's `/${citySlug}/...`, had an empty first segment, which a
    // browser or <Link> then resolves as protocol-relative to a bogus host instead of a same-site
    // path). Treated the same as the existing same-slug-collision case below: decline rather than
    // create a city no listing under it could ever be reached through.
    const newSlug = toCitySlug(trimmedName);
    const allCities = await this.prisma.city.findMany();
    if (!newSlug || allCities.some((c) => toCitySlug(c.name) === newSlug)) return null;

    return this.prisma.city.create({
      data: { name: trimmedName, state: trimmedState, lat, lng, source: 'user-submitted' },
    });
  }

  /** Real Google-backed reverse geocoding — used by the posting flow's map pin-picker and by
   * "Auto-detect my current location". This is the only reverse-geocoding path in the app; the
   * plain haversine nearest-city scan that used to live here, and the IP-based city guess built
   * on top of it, were removed — see docs/plans/remove-automatic-ip-city-detection.md. Uses a
   * server-side, IP-restricted API key — never call Google's Geocoding API directly from a
   * browser/app with this key.
   *
   * City is a curated market, never a Google locality string. Served cities (the 37 the ads
   * target) are tried first — alias, town name, known area, then reach — so a town within a served
   * city's reach is an area of it (Yadagirigutta → Hyderabad). Only a pin beyond every reach falls
   * to the census towns: a LocalityAlias, a curated city name read from every geocode result
   * (after stripping a trailing district/taluk/direction qualifier), an existing Area's parent
   * city, then the nearest curated city whose catchmentKm contains the pin. Outside every
   * catchment, `cityId` stays unset and nothing is created — the seller picks a city, and the
   * local place is saved as an area under it. See docs/plans/serve-only-ad-targeted-cities.md
   * and docs/plans/canonical-city-catchment.md. */
  async reverseGeocodeGoogle(lat: number, lng: number): Promise<ReverseGeocodeResultDto> {
    const apiKey = this.config.get<string>('GOOGLE_MAPS_SERVER_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException('Location lookup is not configured on this server yet');
    }

    // `language=en`: without it, Google answers in the locality's local script when it has one
    // (confirmed live — a Kharghar/Navi Mumbai pin came back with locality "मुंबई" and
    // administrative_area_level_1 "महाराष्ट्र", not "Mumbai"/"Maharashtra"). Every city/area name
    // in this app is otherwise Latin-script, and slugify() can't build a URL segment from
    // anything else — see ensureCity/ensureArea's own guards against that, added after this was
    // exactly what let one such city through.
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}&language=en`;
    const maskedUrl = maskUrlParam(url, 'key');
    const res = await fetch(url);
    const responseText = await res.text();
    if (!res.ok) {
      this.logger.warn(`Google Geocoding API request failed: ${res.status}`);
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'google-maps',
        method: 'reverseGeocode',
        url: maskedUrl,
        request: { lat, lng },
        status: res.status,
        responseText,
        ok: false,
      });
      throw new ServiceUnavailableException('Failed to look up that location');
    }

    const data = JSON.parse(responseText) as GoogleGeocodeResponse;
    const result = data.results[0];
    if (data.status !== 'OK' || !result) {
      this.logger.warn(
        `Google Geocoding API returned ${data.status} for ${lat},${lng}${data.error_message ? `: ${data.error_message}` : ''}`,
      );
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'google-maps',
        method: 'reverseGeocode',
        url: maskedUrl,
        request: { lat, lng },
        status: res.status,
        responseText,
        ok: false,
      });
      return { formattedAddress: '', resolvedLocality: '' };
    }

    const locality = result.address_components.find((c) => c.types.includes('locality'));
    // `language=en` on the request (above) isn't a hard guarantee — Google still answers a
    // hyperlocal component (a hamlet/neighborhood name) in its local script when it has never
    // registered an English name for that specific place, even though the same response's
    // locality/state fields come back correctly translated. ensureArea's slugify() guard below
    // only catches a name that's *entirely* non-Latin (collapses to ""); it does nothing for one
    // that's non-Latin mixed with otherwise-English text, which is what actually reached the
    // screen as visible Kannada. Coarsen to the next reliable option instead of surfacing it.
    // Google can label a gated community ("Green Villas") as the level-1 sublocality and put the
    // real locality (Halanayakanahalli) one level down or under neighborhood. Gather every
    // candidate, then prefer one that is not a society name; the sublocality stays the fallback.
    const placeCandidates = uniqueNames(
      PLACE_COMPONENT_TYPES.flatMap((type) =>
        data.results.flatMap((geocodeResult) =>
          geocodeResult.address_components.filter((c) => c.types.includes(type)).map((c) => c.long_name),
        ),
      ).filter(isLatinText),
    );
    const bestCandidate = placeCandidates.find((name) => !looksLikeSociety(name)) ?? placeCandidates[0];
    const resolvedLocality = bestCandidate
      ? bestCandidate
      : isLatinText(locality?.long_name)
        ? locality!.long_name
        : '';

    const namesOfTypes = (types: string[]): string[] =>
      data.results.flatMap((geocodeResult) =>
        geocodeResult.address_components
          .filter((component) => types.some((type) => component.types.includes(type)))
          .map((component) => component.long_name),
      );
    const townNames = uniqueNames([resolvedLocality, locality?.long_name, ...namesOfTypes(TOWN_COMPONENT_TYPES)]);
    const districtNames = uniqueNames(namesOfTypes(DISTRICT_COMPONENT_TYPES));

    const findAlias = (names: string[]) =>
      names.length > 0
        ? this.prisma.localityAlias.findFirst({
            where: { OR: names.map((name) => ({ name: { equals: name, mode: 'insensitive' as const } })) },
            include: { city: true },
          })
        : Promise.resolve(null);
    const matchCuratedName = (curatedCities: City[], names: string[]): City | null => {
      for (const raw of names) {
        const normalized = normalizeAdminName(raw);
        const hit =
          curatedCities.find((candidate) => candidate.name.toLowerCase() === raw.trim().toLowerCase()) ??
          curatedCities.find((candidate) => candidate.name.toLowerCase() === normalized.toLowerCase()) ??
          null;
        if (hit) return hit;
      }
      return null;
    };

    const townAlias = (await findAlias(townNames))?.city ?? null;
    let knownAreas: (Area & { city: City })[] | null = null;
    const findKnownAreas = async () =>
      (knownAreas ??= resolvedLocality
        ? await this.prisma.area.findMany({
            where: { name: { equals: resolvedLocality, mode: 'insensitive' }, city: { source: 'curated' } },
            include: { city: true },
          })
        : []);

    // Served first: an alias or town name for a served city, a known area under one, or a pin
    // within one's reach. A census town inside that reach (Bhongir, Meerut) never wins the pin.
    let city: City | null = townAlias?.isServed ? townAlias : null;
    let curated: City[] = [];
    if (!city) {
      curated = await this.prisma.city.findMany({ where: { source: 'curated' } });
      const served = curated.filter((candidate) => candidate.isServed);
      city =
        matchCuratedName(served, townNames) ??
        this.cityFromKnownAreas((await findKnownAreas()).filter((area) => area.city.isServed), lat, lng) ??
        this.cityWithinCatchment(served, lat, lng);
    }

    // Beyond every served city's reach, the town keeps its own city.
    // 1. Admin-patched alias for the town/locality names, including spelling pairs.
    if (!city) city = townAlias;

    if (!city) {
      // 2. Curated city name from a town-level component — "Coimbatore North" matches Coimbatore.
      // A user-submitted city with the ward's name is not in this list, so it cannot keep the pin.
      city = matchCuratedName(curated, townNames);

      // 2b. Only when no curated city's catchment contains the pin may a *district* label choose
      // the city (alias first, then curated name). A district is too coarse to override geography:
      // Google still calls Pallavaram/Tambaram — inside Chennai's catchment — "Kancheepuram", and
      // an alias for that district's spelling then sent the pin to Kanchipuram, 50 km away.
      if (!city && !this.cityWithinCatchment(curated, lat, lng)) {
        city = (await findAlias(districtNames))?.city ?? matchCuratedName(curated, districtNames);
      }
    }

    // 3. A place name that is already an Area under a curated city inherits that city.
    if (!city && resolvedLocality) city = this.cityFromKnownAreas(await findKnownAreas(), lat, lng);

    // 4. Pin inside a curated city's catchment. The local place stays the area.
    if (!city) city = this.cityWithinCatchment(curated, lat, lng);

    // A pin folded into a served city from out of town is named for its town: Google's
    // neighbourhood there ("Gandhi Nagar" in Yadagirigutta) would read as a place in the city.
    const townName = isLatinText(locality?.long_name) ? locality!.long_name : '';
    const placeName =
      city?.isServed &&
      townName &&
      townName.trim().toLowerCase() !== city.name.trim().toLowerCase() &&
      distanceKm(lat, lng, city.lat, city.lng) > city.catchmentKm / 2
        ? townName
        : resolvedLocality;
    const areaName =
      city && placeName && placeName.trim().toLowerCase() !== city.name.trim().toLowerCase() ? placeName : '';
    const area = areaName && city ? await this.ensureArea(city.id, areaName) : null;

    logThirdPartyCall({
      logger: this.callLogger,
      provider: 'google-maps',
      method: 'reverseGeocode',
      url: maskedUrl,
      request: { lat, lng },
      status: res.status,
      responseText,
      ok: true,
    });

    return {
      cityId: city?.id,
      areaId: area?.id,
      formattedAddress: stripNonLatinSegments(result.formatted_address),
      resolvedLocality: placeName,
      areaAlternatives: placeCandidates.filter((n) => n.toLowerCase() !== placeName.toLowerCase()).slice(0, 4),
      cityName: city?.name,
      isNewCity: false,
    };
  }

  /** Backs the map picker's address search box (native's own — web loads the Places JS SDK
   * client-side with a referrer-restricted key, which a distributed app binary can't do, same
   * reasoning as `getStaticMapImage`). `components=country:<market>` (India for the India deployment): the deployment serves one country, and
   * without it a search for a common street name returns predictions from anywhere in the world
   * before the relevant Indian one. `near` puts places within about 40 km of it first, without leaving the others out. */
  async placeAutocomplete(query: string, near: { lat: number; lng: number } | null = null): Promise<PlaceAutocompletePrediction[]> {
    const apiKey = this.config.get<string>('GOOGLE_MAPS_SERVER_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException('Location lookup is not configured on this server yet');
    }

    const bias = near ? `&location=${near.lat.toFixed(2)},${near.lng.toFixed(2)}&radius=40000` : '';
    const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(query)}&components=country:${MARKET.countryCode.toLowerCase()}&language=en${bias}&key=${apiKey}`;
    const maskedUrl = maskUrlParam(url, 'key');
    const res = await fetch(url);
    const responseText = await res.text();
    if (!res.ok) {
      this.logger.warn(`Google Places Autocomplete API request failed: ${res.status}`);
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'google-maps',
        method: 'placeAutocomplete',
        url: maskedUrl,
        request: { query },
        status: res.status,
        responseText,
        ok: false,
      });
      throw new ServiceUnavailableException('Failed to search for that location');
    }

    const data = JSON.parse(responseText) as GooglePlacesAutocompleteResponse;
    logThirdPartyCall({
      logger: this.callLogger,
      provider: 'google-maps',
      method: 'placeAutocomplete',
      url: maskedUrl,
      request: { query },
      status: res.status,
      responseText,
      ok: data.status === 'OK' || data.status === 'ZERO_RESULTS',
    });
    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      this.logger.warn(
        `Google Places Autocomplete API returned ${data.status} for "${query}"${data.error_message ? `: ${data.error_message}` : ''}`,
      );
      return [];
    }

    // Same untranslated-segment issue as reverseGeocodeGoogle's formatted_address — Autocomplete's
    // `description` is Google's own separate dataset, so `language=en` on this request doesn't
    // guarantee it either. This is the field actually shown in the search dropdown, so it's the
    // one users see the Kannada road-name problem on in practice.
    return data.predictions.map((p) => ({ placeId: p.place_id, description: stripNonLatinSegments(p.description) }));
  }

  /** Resolves a `placeId` from `placeAutocomplete` into coordinates (Place Details), then runs
   * it straight through `reverseGeocodeGoogle` — the same City/Area resolution a dropped pin
   * gets, so the caller can treat "picked a search result" and "dropped a pin" identically.
   * `null` means Google couldn't resolve the place (expired/invalid id) — the caller's own
   * concern to handle, same as an empty `reverseGeocodeGoogle` result. */
  async resolvePlaceId(placeId: string): Promise<PlaceGeocodeResultDto | null> {
    const apiKey = this.config.get<string>('GOOGLE_MAPS_SERVER_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException('Location lookup is not configured on this server yet');
    }

    const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(placeId)}&fields=geometry&key=${apiKey}`;
    const maskedUrl = maskUrlParam(url, 'key');
    const res = await fetch(url);
    const responseText = await res.text();
    if (!res.ok) {
      this.logger.warn(`Google Place Details API request failed: ${res.status}`);
      logThirdPartyCall({
        logger: this.callLogger,
        provider: 'google-maps',
        method: 'placeDetails',
        url: maskedUrl,
        request: { placeId },
        status: res.status,
        responseText,
        ok: false,
      });
      throw new ServiceUnavailableException('Failed to look up that place');
    }

    const data = JSON.parse(responseText) as GooglePlaceDetailsResponse;
    const location = data.result?.geometry?.location;
    logThirdPartyCall({
      logger: this.callLogger,
      provider: 'google-maps',
      method: 'placeDetails',
      url: maskedUrl,
      request: { placeId },
      status: res.status,
      responseText,
      ok: data.status === 'OK' && !!location,
    });
    if (data.status !== 'OK' || !location) {
      this.logger.warn(
        `Google Place Details API returned ${data.status} for ${placeId}${data.error_message ? `: ${data.error_message}` : ''}`,
      );
      return null;
    }

    const reverse = await this.reverseGeocodeGoogle(location.lat, location.lng);
    return { ...reverse, lat: location.lat, lng: location.lng };
  }

  /** The point a pasted Google Maps link is about, or null when it cannot be told. Short links are opened here because a browser may not
   * read where they lead. Only Google Maps addresses are ever requested: redirects are followed by hand and each one is checked, so a link
   * cannot send this server anywhere else. A link that only names a place is looked up by that name. */
  async resolveMapsLink(link: string): Promise<{ lat: number; lng: number } | null> {
    let url = parseMapsUrl(link);
    for (let hop = 0; url && hop < MAPS_LINK_MAX_HOPS; hop++) {
      const found = pointFromMapsUrl(url);
      if (found) return found;
      const name = placeNameFromMapsUrl(url);
      if (name) return this.findPlaceByText(name);
      let location: string | null;
      try {
        const res = await fetch(url.toString(), { redirect: 'manual', signal: AbortSignal.timeout(MAPS_LINK_TIMEOUT_MS) });
        await res.body?.cancel();
        location = res.headers.get('location');
      } catch (error) {
        this.logger.warn(`Opening a Google Maps link failed: ${(error as Error).message}`);
        throw new ServiceUnavailableException('Failed to open that link');
      }
      url = location && URL.canParse(location, url.toString()) ? parseMapsUrl(new URL(location, url.toString()).toString()) : null;
    }
    return null;
  }

  private async findPlaceByText(text: string): Promise<{ lat: number; lng: number } | null> {
    const apiKey = this.config.get<string>('GOOGLE_MAPS_SERVER_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException('Location lookup is not configured on this server yet');
    }
    const url = `https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${encodeURIComponent(text)}&inputtype=textquery&fields=geometry&language=en&key=${apiKey}`;
    const res = await fetch(url);
    const responseText = await res.text();
    const data = res.ok ? (JSON.parse(responseText) as GoogleFindPlaceResponse) : null;
    const location = data?.candidates?.[0]?.geometry?.location;
    logThirdPartyCall({
      logger: this.callLogger,
      provider: 'google-maps',
      method: 'findPlaceFromText',
      url: maskUrlParam(url, 'key'),
      request: { text },
      status: res.status,
      responseText,
      ok: data?.status === 'OK' || data?.status === 'ZERO_RESULTS',
    });
    if (!res.ok) throw new ServiceUnavailableException('Failed to look up that place');
    return location ? { lat: location.lat, lng: location.lng } : null;
  }

  /**
   * Proxies the Google Static Maps API rather than handing the mobile app a URL to call directly
   * (the way the website does with its own browser-exposed `NEXT_PUBLIC_GOOGLE_MAPS_JS_KEY`) —
   * the Static Maps API only supports HTTP-referrer/IP-address key restrictions, neither of which
   * means anything for a distributed app binary with no fixed referrer or client IP, so a key
   * usable there could not be safely restricted the way an "Android/iOS app" key restriction
   * would. Keeping the key server-side and returning the image bytes directly avoids ever
   * shipping it in the app bundle. Web keeps using its own key/URL unchanged — it already works
   * and a browser page genuinely can enforce a referrer restriction. */
  async getStaticMapImage(lat: number, lng: number): Promise<{ buffer: Buffer; contentType: string }> {
    const apiKey = this.config.get<string>('GOOGLE_MAPS_SERVER_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException('Map preview is not configured on this server yet');
    }

    const params = new URLSearchParams({
      center: `${lat},${lng}`,
      zoom: '15',
      size: '640x200',
      scale: '2', // retina-sharp on a phone without doubling the requested tile size itself
      markers: `color:0x0b3d2e|${lat},${lng}`,
      key: apiKey,
    });
    const res = await fetch(`https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`);
    if (!res.ok) {
      this.logger.warn(`Google Static Maps API request failed: ${res.status}`);
      throw new ServiceUnavailableException('Failed to load the map preview');
    }

    return { buffer: Buffer.from(await res.arrayBuffer()), contentType: res.headers.get('content-type') ?? 'image/png' };
  }
}
