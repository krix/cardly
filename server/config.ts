import 'dotenv/config';
import { z } from 'zod';

const optionalString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8787),
  CORS_ORIGIN: optionalString,

  VISION_PROVIDER: z.enum(['auto', 'anthropic', 'gemini']).default('auto'),
  ANTHROPIC_API_KEY: optionalString,
  VISION_MODEL: z.string().default('claude-sonnet-4-5'),
  GEMINI_API_KEY: optionalString,
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),

  PRICE_PROVIDER: z.enum(['auto', 'demo', 'ebay']).default('auto'),
  EBAY_CLIENT_ID: optionalString,
  EBAY_CLIENT_SECRET: optionalString,
  EBAY_MARKETPLACE_ID: z.string().default('EBAY_DE'),
  EBAY_OAUTH_SCOPE: z
    .string()
    .default('https://api.ebay.com/oauth/api_scope/buy.marketplace.insights'),
  EBAY_API_BASE: z.string().url().default('https://api.ebay.com'),

  PRICE_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(86_400),
  PRICE_CACHE_STALE_SECONDS: z.coerce.number().int().nonnegative().default(604_800),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
});

export const config = (() => {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Ungültige Umgebungsvariablen:', parsed.error.flatten().fieldErrors);
    throw new Error('Konfiguration ist ungültig. Bitte .env prüfen.');
  }

  const env = parsed.data;
  const hasAnthropic = Boolean(env.ANTHROPIC_API_KEY);
  const hasGemini = Boolean(env.GEMINI_API_KEY);
  const hasEbay = Boolean(env.EBAY_CLIENT_ID && env.EBAY_CLIENT_SECRET);

  // auto: Anthropic hat Vorrang (bisheriges Verhalten), sonst Gemini, sonst Demo.
  const visionMode =
    env.VISION_PROVIDER === 'anthropic'
      ? hasAnthropic
        ? 'anthropic'
        : 'demo'
      : env.VISION_PROVIDER === 'gemini'
        ? hasGemini
          ? 'gemini'
          : 'demo'
        : hasAnthropic
          ? 'anthropic'
          : hasGemini
            ? 'gemini'
            : 'demo';

  const pricingMode =
    env.PRICE_PROVIDER === 'demo'
      ? 'demo'
      : env.PRICE_PROVIDER === 'ebay'
        ? 'ebay'
        : hasEbay
          ? 'ebay'
          : 'demo';

  return {
    ...env,
    isProduction: env.NODE_ENV === 'production',
    hasAnthropic,
    hasGemini,
    hasEbay,
    visionMode,
    pricingMode,
  } as const;
})();

export type AppConfig = typeof config;
