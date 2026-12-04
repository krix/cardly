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

export const priceReportSchema = z.object({
  cardKey: z.string(),
  provider: priceProviderSchema,
  currency: z.string().length(3),
  windowDays: priceWindowSchema,
  stats: priceStatsSchema.nullable(),
  byCondition: z.array(conditionBucketSchema),
  samples: z.array(priceSampleSchema),
  confidence: z.enum(['high', 'medium', 'low', 'none']),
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
