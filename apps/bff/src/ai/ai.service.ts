import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AiGenerateUsageDto, GenerateListingCopyResult } from '@bhavano/types/listingCopyAssist';
import { PrismaService } from '../prisma/prisma.service';
import { isListingBoosted } from '../listings/listing-boost.util';
import { RateLimitService } from '../rate-limit/rate-limit.service';
import { GenerateListingCopyDto } from './dto/generate-listing-copy.dto';
import { LISTING_COPY_LLM_PROVIDER, type ListingCopyLlmProvider, type StructuredListingFields } from './providers/listing-copy-llm.provider';
import { NEARBY_LANDMARKS_PROVIDER, type NearbyLandmarksProvider } from './providers/nearby-landmarks.provider';
import { withoutSchoolAnswers } from '@bhavano/types/assignedSchools';
import { MARKET } from '../market/market-config';
import { AI_WRITER_UNAVAILABLE } from './providers/unavailable-listing-copy.provider';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimit: RateLimitService,
    @Inject(LISTING_COPY_LLM_PROVIDER) private readonly llm: ListingCopyLlmProvider,
    @Inject(NEARBY_LANDMARKS_PROVIDER) private readonly landmarks: NearbyLandmarksProvider,
  ) {}

  /** False on a live server with no AI key — the posting screens then leave the writer out. */
  isAvailable(): boolean {
    return this.llm.available !== false;
  }

  /** Backs the wizard's "N left today" label (`GET /ai/listing-copy/usage`) — read-only, never
   * records a hit itself. See RateLimitService.getUsage's own doc comment. */
  async getUsage(userId: string): Promise<AiGenerateUsageDto> {
    const { used, limit, windowMinutes } = await this.rateLimit.getUsage(userId, 'ai_generate');
    return { used, limit, remaining: Math.max(0, limit - used), windowMinutes };
  }

  async generate(dto: GenerateListingCopyDto, userId: string): Promise<GenerateListingCopyResult> {
    // Before anything else, so nothing is spent (the nearby-places lookup) on text that cannot be written.
    if (!this.isAvailable()) throw new ServiceUnavailableException(AI_WRITER_UNAVAILABLE);
    const { fields: structured, tier, lat, lng } = await this.resolveFields(dto, userId);

    const result: GenerateListingCopyResult = { tierUsed: tier, landmarksUsed: [] };

    if (dto.fields.includes('title')) {
      result.title = await this.llm.generateTitle(structured);
    }

    if (dto.fields.includes('description')) {
      let landmarkNames: string[] = [];
      // Featured-only (by far the most expensive call in this pipeline) and best-effort — a
      // Places failure must never block description generation, it just means no landmarks get
      // narrated this time. See docs/plans/ai-listing-copy-assist.md.
      if (tier === 'featured' && lat !== undefined && lng !== undefined) {
        try {
          landmarkNames = await this.landmarks.findNearby(lat, lng);
        } catch (error) {
          this.logger.warn(`Nearby-landmarks lookup failed, continuing without it: ${error}`);
        }
      }

      const { text, secondLanguageText } = await this.llm.generateDescription({
        ...structured,
        tier,
        landmarks: landmarkNames,
        // Second languages are Indian ones, offered only in India.
        secondLanguage: tier === 'featured' && MARKET.id === 'in' ? dto.secondLanguage : undefined,
      });
      result.description = text;
      result.descriptionSecondLanguage = secondLanguageText;
      result.landmarksUsed = landmarkNames;
    }

    return result;
  }

  /** The two valid request shapes — see GenerateListingCopyInput's own doc comment for why.
   * Tier and every structured field come from the DB, never the client, the moment a real
   * `listingId` is given; only the no-listing (details-step) shape trusts client-supplied
   * fields, and even then the tier is always 'free' since nothing can be boosted yet. */
  private async resolveFields(
    dto: GenerateListingCopyDto,
    userId: string,
  ): Promise<{ fields: StructuredListingFields; tier: 'free' | 'featured'; lat?: number; lng?: number }> {
    if (dto.listingId) {
      const listing = await this.prisma.listing.findUnique({
        where: { id: dto.listingId },
        include: { city: true, area: true },
      });
      if (!listing) throw new NotFoundException(`Listing ${dto.listingId} not found`);
      if (listing.ownerId !== userId) throw new ForbiddenException("You don't own this listing");

      return {
        fields: {
          category: listing.category,
          transactionType: listing.transactionType,
          price: listing.price,
          priceQualifier: listing.priceQualifier || undefined,
          cityName: listing.city.name,
          areaName: listing.area.name,
          attributes: listing.attributes ? withoutSchoolAnswers(listing.attributes as Record<string, unknown>) : undefined,
        },
        tier: isListingBoosted(listing) ? 'featured' : 'free',
        lat: listing.lat ?? undefined,
        lng: listing.lng ?? undefined,
      };
    }

    // No listingId — the posting wizard's "details" step, before any real Listing row exists.
    // Tier is hardcoded here, never from anything the client sends: there is categorically
    // nothing to be boosted yet.
    if (!dto.category || !dto.transactionType) {
      throw new BadRequestException('category and transactionType are required when no listingId is given');
    }
    return {
      fields: {
        category: dto.category,
        transactionType: dto.transactionType,
        price: dto.price,
        priceQualifier: dto.priceQualifier,
        cityName: dto.cityName,
        areaName: dto.areaName,
        attributes: dto.attributes ? withoutSchoolAnswers(dto.attributes) : undefined,
        language: MARKET.id === 'in' ? dto.language : undefined,
        sellerNote: dto.sellerNote?.trim() || undefined,
      },
      tier: 'free',
      lat: dto.lat,
      lng: dto.lng,
    };
  }
}
