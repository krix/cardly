import { z } from 'zod';
import { cardIdentitySchema } from './card';

export const priceWindowSchema = z.union([z.literal(30), z.literal(90)]);
export type PriceWindow = z.infer<typeof priceWindowSchema>;

export const priceQuerySchema = z.object({
  card: cardIdentitySchema,
  windowDays: priceWindowSchema.default(90),
});

export type PriceQueryInput = z.infer<typeof priceQuerySchema>;

export const priceStatsSchema = z.object({
  count: z.number().int().nonnegative(),
  mean: z.number().nonnegative(),
  median: z.number().nonnegative(),
  min: z.number().nonnegative(),
  max: z.number().nonnegative(),
  p25: z.number().nonnegative(),
  p75: z.number().nonnegative(),
  filteredOut: z.number().int().nonnegative(),
});

export type PriceStats = z.infer<typeof priceStatsSchema>;

export const priceSampleSchema = z.object({
  id: z.string(),
  title: z.string(),
  price: z.number().nonnegative(),
  soldAt: z.string(),
  condition: z.string(),
  grading: z.string(),
  url: z.string().url().optional(),
});

export type PriceSample = z.infer<typeof priceSampleSchema>;

export const conditionBucketSchema = z.object({
  label: z.string(),
  count: z.number().int().nonnegative(),
  median: z.number().nonnegative(),
});

export type ConditionBucket = z.infer<typeof conditionBucketSchema>;

export const priceProviderSchema = z.object({
  id: z.string(),
  name: z.string(),
  attributionUrl: z.string().url(),
  termsUrl: z.string().url().optional(),
});

export type PriceProviderInfo = z.infer<typeof priceProviderSchema>;

export const priceSourceSchema = z.object({
  url: z.string().url(),
  title: z.string().optional(),
  kind: z.enum(['sold', 'asking', 'reference']).default('reference'),
  platform: z.string().optional(),
  date: z.string().optional(),
  condition: z.string().optional(),
});

export type PriceSource = z.infer<typeof priceSourceSchema>;

export const priceConfidenceSchema = z.enum(['high', 'medium', 'low', 'unknown', 'none']);
export type PriceConfidence = z.infer<typeof priceConfidenceSchema>;

export const priceReportSchema = z.object({
  cardKey: z.string(),
  provider: priceProviderSchema,
  currency: z.string().length(3),
  windowDays: priceWindowSchema,
  stats: priceStatsSchema.nullable(),
  byCondition: z.array(conditionBucketSchema),
  samples: z.array(priceSampleSchema),
  sources: z.array(priceSourceSchema).default([]),
  confidence: priceConfidenceSchema,
  salesCount: z.number().int().nonnegative().default(0),
  periodDays: z.number().int().positive().optional(),
  askingPriceHint: z.number().nonnegative().nullable().default(null),
  aiEstimated: z.boolean().default(false),
  fetchedAt: z.string(),
  isDemo: z.boolean(),
  cached: z.boolean().default(false),
  stale: z.boolean().default(false),
  warning: z.string().optional(),
  disclaimer: z.string(),
});

export type PriceReport = z.infer<typeof priceReportSchema>;

export const priceApiResponseSchema = z.object({
  report: priceReportSchema,
});

export type PriceApiResponse = z.infer<typeof priceApiResponseSchema>;
