import { z } from 'zod';

export const CARD_VARIANTS = [
  'Base',
  'Parallel',
  'Refractor',
  'Auto',
  'Relic',
  'Insert',
  'Other',
] as const;

export const GRADING_OPTIONS = [
  'Raw',
  'PSA 10',
  'PSA 9',
  'BGS 9.5',
  'SGC 10',
  'Andere',
] as const;

export const variantSchema = z.enum(CARD_VARIANTS);
export const gradingSchema = z.enum(GRADING_OPTIONS);

export type CardVariant = z.infer<typeof variantSchema>;
export type Grading = z.infer<typeof gradingSchema>;

export const cardIdentitySchema = z.object({
  player: z.string().trim().min(1, 'Spieler fehlt').max(120),
  club: z.string().trim().max(120).default('Unbekannt'),
  manufacturer: z.string().trim().min(1, 'Hersteller fehlt').max(80),
  set: z.string().trim().min(1, 'Serie fehlt').max(160),
  season: z.string().trim().max(40).default('Unbekannt'),
  cardNumber: z.string().trim().max(40).default('Unbekannt'),
  variant: variantSchema.default('Base'),
  language: z.string().trim().min(1).max(60).default('Deutsch'),
  conditionEstimate: z.number().min(1).max(10).default(8),
  grading: gradingSchema.default('Raw'),
});

export type CardIdentity = z.infer<typeof cardIdentitySchema>;

export const visionQualitySchema = z.object({
  blurWarning: z.boolean().default(false),
  glareWarning: z.boolean().default(false),
  notes: z.array(z.string().max(240)).max(6).default([]),
});

export const visionResultSchema = z.object({
  isCard: z.boolean(),
  message: z.string().max(400).optional(),
  quality: visionQualitySchema.default({
    blurWarning: false,
    glareWarning: false,
    notes: [],
  }),
  card: cardIdentitySchema.nullable(),
  confidence: z.number().min(0).max(1).default(0),
  fieldConfidence: z.record(z.string(), z.number().min(0).max(1)).default({}),
  provider: z.enum(['anthropic', 'gemini', 'demo']).default('demo'),
  model: z.string().optional(),
});

export type VisionResult = z.infer<typeof visionResultSchema>;

export const cardRecordSchema = z.object({
  id: z.string().min(1),
  cardKey: z.string().min(1),
  identity: cardIdentitySchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  notes: z.string().max(1000).default(''),
});

export type CardRecord = z.infer<typeof cardRecordSchema> & {
  imageBlob: Blob;
  imageWidth: number;
  imageHeight: number;
  lastPrice?: LastPrice;
};

export interface LastPrice {
  median: number;
  currency: string;
  providerName: string;
  fetchedAt: string;
  count: number;
  confidence: 'high' | 'medium' | 'low' | 'unknown' | 'none';
  isDemo: boolean;
}
