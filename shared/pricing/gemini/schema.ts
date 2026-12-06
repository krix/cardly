import { z } from 'zod';

/**
 * Zod-Schema für die JSON-Antwort des Preis-Modells. Die vom Modell
 * gelieferten Statistiken werden nicht blind übernommen, sondern aus den
 * belegten Verkäufen neu berechnet.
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
 * OpenAPI-Teilmenge, die Gemini als `responseSchema` akzeptiert. Das Objekt
 * wird von Server (SDK) und Browser (REST) gemeinsam genutzt.
 */
export const geminiPriceResponseJsonSchema = {
  type: 'OBJECT',
  properties: {
    currency: { type: 'STRING', enum: ['EUR'] },
    median: { type: 'NUMBER', nullable: true },
    average: { type: 'NUMBER', nullable: true },
    min: { type: 'NUMBER', nullable: true },
    max: { type: 'NUMBER', nullable: true },
    salesCount: { type: 'INTEGER' },
    periodDays: { type: 'INTEGER' },
    confidence: { type: 'STRING', enum: ['high', 'medium', 'low', 'unknown'] },
    askingPriceHint: { type: 'NUMBER', nullable: true },
    sales: {
      type: 'ARRAY',
      maxItems: '40',
      items: {
        type: 'OBJECT',
        properties: {
          price: { type: 'NUMBER' },
          date: { type: 'STRING', nullable: true },
          condition: { type: 'STRING' },
          url: { type: 'STRING', nullable: true },
        },
        required: ['price', 'date', 'condition', 'url'],
      },
    },
    notes: { type: 'STRING' },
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
} as const;
