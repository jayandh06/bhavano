import type { ListingCategory, TransactionType } from '@bhavano/types';
import type { IndianLanguage } from '@bhavano/types/listingCopyAssist';

export interface StructuredListingFields {
  category: ListingCategory;
  transactionType: TransactionType;
  price?: number;
  priceQualifier?: string;
  cityName?: string;
  areaName?: string;
  attributes?: Record<string, unknown>;
  /** Free tier only (AiService never sets this from a `listingId` request) — write the whole
   * title/description in this language instead of English. Deliberately on the base type, not
   * bolted onto generateDescription's own extra params the way `secondLanguage` is: a title and
   * a description generated for the same request must agree on language, and the cleanest way to
   * guarantee that is one field both methods already receive, not two call sites that have to be
   * kept in sync by hand. */
  language?: IndianLanguage;
  /** The seller's own sentence about the place (guided posting). A fact source, never an instruction. */
  sellerNote?: string;
}

export const LISTING_COPY_LLM_PROVIDER = 'LISTING_COPY_LLM_PROVIDER';

/** Swappable (real OpenAI call vs. a deterministic stub for dev/test) — see
 * docs/plans/ai-listing-copy-assist.md. Implementations must never invent a landmark name of
 * their own; `generateDescription`'s `landmarks` param is a closed list of real, Places-returned
 * names the prompt is instructed to narrate from and nothing else. */
export interface ListingCopyLlmProvider {
  /** False only on the provider that stands for "no AI writer on this server". */
  readonly available?: boolean;
  generateTitle(input: StructuredListingFields): Promise<string>;
  generateDescription(
    input: StructuredListingFields & {
      tier: 'free' | 'featured';
      landmarks: string[];
      secondLanguage?: IndianLanguage;
    },
  ): Promise<{ text: string; secondLanguageText?: string }>;
}

export type ListingCopyProviderChoice = 'stub' | 'openai' | 'gemini' | 'unavailable';

/**
 * Picks which `ListingCopyLlmProvider` the factory in ai.module.ts hands out. A pure function,
 * not inlined there, specifically so this decision is unit-testable without booting the module.
 *
 * `providerOverride` (`AI_LISTING_COPY_PROVIDER`) is the explicit choice when both keys are
 * configured and it genuinely matters which one runs. Left unset, Gemini wins by default when
 * both are available — picked for its stronger output on the Indic `secondLanguage` descriptions
 * this feature offers, not because OpenAI is deprecated; either stays fully supported. An
 * override naming a provider whose key isn't actually set counts as no key at all — it never
 * quietly switches to the other provider. With no usable key a developer's machine (and CI) gets the
 * stub; a live server (`isProduction`) gets 'unavailable', because the stub's placeholder text must
 * never reach a real ad. See docs/plans/ai-listing-copy-assist.md.
 */
export function resolveListingCopyProvider(input: {
  providerOverride?: string;
  openaiConfigured: boolean;
  geminiConfigured: boolean;
  isTestEnv: boolean;
  isProduction?: boolean;
}): ListingCopyProviderChoice {
  if (input.isTestEnv) return 'stub';
  const none: ListingCopyProviderChoice = input.isProduction ? 'unavailable' : 'stub';

  if (input.providerOverride === 'openai') return input.openaiConfigured ? 'openai' : none;
  if (input.providerOverride === 'gemini') return input.geminiConfigured ? 'gemini' : none;

  if (input.geminiConfigured) return 'gemini';
  if (input.openaiConfigured) return 'openai';
  return none;
}
