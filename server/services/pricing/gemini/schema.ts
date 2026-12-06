import { Type, type Schema } from '@google/genai';
import { z } from 'zod';

/**
 * Zod-Schema für die JSON-Antwort des Preis-Modells. Die vom Modell
 * gelieferten Statistiken werden im Backend nicht blind übernommen, sondern
 * aus den belegten Verkäufen neu berechnet.
 */
export const geminiSaleSchema = z.object({
  price: z.number().positive(),
  date: z.string().nullable().default(null),
  condition: z.string().trim().min(1).max(120),
  url: z.string().nullable().default(null),
});

export type GeminiSale = z.infer<typeof geminiSaleSchema>;

export const geminiPriceResponseSchema = z.object({
  currency: z
    .string()
    .transform((value) => value.trim().toUpperCase())
    .pipe(z.literal('EUR')),
  median: z.number().nonnegative().nullable(),
  average: z.number().nonnegative().nullable(),
  min: z.number().nonnegative().nullable(),
  max: z.number().nonnegative().nullable(),
  salesCount: z.number().int().nonnegative(),
  periodDays: z.number().int().positive(),
  confidence: z.enum(['high', 'medium', 'low', 'unknown']),
  askingPriceHint: z.number().nonnegative().nullable().default(null),
  sales: z.array(geminiSaleSchema).max(40).default([]),
  notes: z.string().max(4000).default(''),
});

export type GeminiPriceResponse = z.infer<typeof geminiPriceResponseSchema>;

/**
 * Entspricht strukturell `geminiPriceResponseSchema`, verwendet aber die
 * OpenAPI-Teilmenge, die Gemini als `responseSchema` akzeptiert.
 */
export const geminiPriceResponseJsonSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    currency: { type: Type.STRING, enum: ['EUR'] },
    median: { type: Type.NUMBER, nullable: true },
    average: { type: Type.NUMBER, nullable: true },
    min: { type: Type.NUMBER, nullable: true },
    max: { type: Type.NUMBER, nullable: true },
    salesCount: { type: Type.INTEGER },
    periodDays: { type: Type.INTEGER },
    confidence: { type: Type.STRING, enum: ['high', 'medium', 'low', 'unknown'] },
    askingPriceHint: { type: Type.NUMBER, nullable: true },
    sales: {
      type: Type.ARRAY,
      maxItems: '40',
      items: {
        type: Type.OBJECT,
        properties: {
          price: { type: Type.NUMBER },
          date: { type: Type.STRING, nullable: true },
          condition: { type: Type.STRING },
          url: { type: Type.STRING, nullable: true },
        },
        required: ['price', 'date', 'condition', 'url'],
      },
    },
    notes: { type: Type.STRING },
  },
  required: [
    'currency',
    'median',
    'average',
    'min',
    'max',
    'salesCount',
    'periodDays',
    'confidence',
    'askingPriceHint',
    'sales',
    'notes',
  ],
};
