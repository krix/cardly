import type { Schema } from '@google/genai';
import {
  geminiPriceResponseJsonSchema as sharedResponseSchema,
  geminiPriceResponseSchema,
  geminiSaleSchema,
} from '@shared/pricing/gemini/schema';

export { geminiPriceResponseSchema, geminiSaleSchema };
export type { GeminiPriceResponse, GeminiSale } from '@shared/pricing/gemini/schema';

/**
 * Das gemeinsame JSON-Schema ist bewusst ohne SDK-Abhängigkeit definiert, damit
 * der Browser es direkt an die REST-API senden kann. Hier wird es für das
 * offizielle SDK typisiert.
 */
export const geminiPriceResponseJsonSchema = sharedResponseSchema as unknown as Schema;
