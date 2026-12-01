import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ListingCopyLlmProvider } from './listing-copy-llm.provider';

export const AI_WRITER_UNAVAILABLE = "AI writing isn't available right now. Please write the title and description yourself.";

/** A live server with no AI key. It writes nothing: the posting screens hide the AI writer, and an app
 * built before they did shows this message. */
@Injectable()
export class UnavailableListingCopyProvider implements ListingCopyLlmProvider {
  readonly available = false;

  async generateTitle(): Promise<string> {
    throw new ServiceUnavailableException(AI_WRITER_UNAVAILABLE);
  }

  async generateDescription(): Promise<{ text: string }> {
    throw new ServiceUnavailableException(AI_WRITER_UNAVAILABLE);
  }
}
