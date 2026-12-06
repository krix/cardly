import type { CardIdentity } from '@shared/schemas/card';
import type { PriceReport, PriceWindow } from '@shared/schemas/price';
import { GeminiPriceError } from '@shared/pricing/gemini/errors';
import { parseGeminiPriceResponse } from '@shared/pricing/gemini/parse';
import type { GeminiPriceResponse } from '@shared/pricing/gemini/schema';
import { config } from '@server/config';
import { AppError } from '@server/http/errors';
import type { PriceFetchOptions, PriceProvider } from '../provider';
import { generateWithGemini, type GeminiUsage } from './client';
import { extractGrounding, type GroundingEvidence } from './grounding';
import {
  buildCombinedPricePrompt,
  buildExtractionPrompt,
  buildSearchPrompt,
  EXTRACTION_SYSTEM_PROMPT,
  PRICE_SYSTEM_PROMPT,
  SEARCH_SYSTEM_PROMPT,
  supportsCombinedStructuredTools,
} from './prompt';
import { buildGeminiPriceReport } from './report';
import { geminiPriceResponseJsonSchema } from './schema';

type PricingCallMode = 'combined' | 'two-stage';

function resolveCallMode(): PricingCallMode {
  if (config.GEMINI_PRICING_STRUCTURED_WITH_TOOLS === 'on') return 'combined';
  if (config.GEMINI_PRICING_STRUCTURED_WITH_TOOLS === 'off') return 'two-stage';
  return supportsCombinedStructuredTools(config.GEMINI_PRICING_MODEL) ? 'combined' : 'two-stage';
}

function parsePriceResponse(text: string): GeminiPriceResponse {
  try {
    return parseGeminiPriceResponse(text);
  } catch (error) {
    if (error instanceof GeminiPriceError) {
      throw new AppError(502, 'PRICE_PROVIDER_ERROR', error.message, {
        reason: error.reason,
        ...(error.details && typeof error.details === 'object' ? error.details : {}),
      });
    }
    throw error;
  }
}

function shouldFallBackToTwoStage(error: unknown): boolean {
  if (!(error instanceof AppError) || error.code !== 'PRICE_PROVIDER_ERROR') return false;
  const reason = (error.details as { reason?: unknown } | undefined)?.reason;
  return reason === 'INVALID_ARGUMENT' || reason === 'INVALID_RESPONSE';
}

function addUsage(a: GeminiUsage, b: GeminiUsage): GeminiUsage {
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    totalTokens: a.totalTokens + b.totalTokens,
    searchQueries: a.searchQueries + b.searchQueries,
  };
}

function logCall(
  mode: PricingCallMode,
  durationMs: number,
  usage: GeminiUsage,
  sales?: number,
): void {
  console.info(
    `[price:gemini] mode=${mode} model=${config.GEMINI_PRICING_MODEL} ` +
      `duration=${durationMs}ms tokens=${usage.totalTokens} searches=${usage.searchQueries}` +
      (sales !== undefined ? ` sales=${sales}` : ''),
  );
}

async function runCombined(
  card: CardIdentity,
  windowDays: PriceWindow,
  options: PriceFetchOptions,
): Promise<PriceReport> {
  const startedAt = Date.now();
  const result = await generateWithGemini({
    model: config.GEMINI_PRICING_MODEL,
    systemInstruction: PRICE_SYSTEM_PROMPT,
    prompt: buildCombinedPricePrompt(card, windowDays, config.GEMINI_PRICING_MIN_SALES),
    temperature: config.GEMINI_PRICING_TEMPERATURE,
    useSearch: true,
    responseSchema: geminiPriceResponseJsonSchema,
    timeoutMs: config.GEMINI_PRICING_TIMEOUT_MS,
    maxRetries: config.GEMINI_PRICING_MAX_RETRIES,
    signal: options.signal,
  });

  const parsed = parsePriceResponse(result.text);
  const evidence = extractGrounding(result.groundingMetadata);
  const report = buildGeminiPriceReport({
    card,
    windowDays,
    parsed,
    evidence,
    now: options.now,
  });

  logCall('combined', Date.now() - startedAt, result.usage, report.salesCount);
  return report;
}

async function runTwoStage(
  card: CardIdentity,
  windowDays: PriceWindow,
  options: PriceFetchOptions,
): Promise<PriceReport> {
  const startedAt = Date.now();
  const search = await generateWithGemini({
    model: config.GEMINI_PRICING_MODEL,
    systemInstruction: SEARCH_SYSTEM_PROMPT,
    prompt: buildSearchPrompt(card, windowDays, config.GEMINI_PRICING_MIN_SALES),
    temperature: config.GEMINI_PRICING_TEMPERATURE,
    useSearch: true,
    timeoutMs: config.GEMINI_PRICING_TIMEOUT_MS,
    maxRetries: config.GEMINI_PRICING_MAX_RETRIES,
    signal: options.signal,
  });

  const searchEvidence = extractGrounding(search.groundingMetadata);
  const extraction = await generateWithGemini({
    model: config.GEMINI_PRICING_MODEL,
    systemInstruction: EXTRACTION_SYSTEM_PROMPT,
    prompt: buildExtractionPrompt(
      card,
      windowDays,
      config.GEMINI_PRICING_MIN_SALES,
      search.text,
      searchEvidence.sources.map((source) => source.url),
    ),
    temperature: Math.min(config.GEMINI_PRICING_TEMPERATURE, 0.2),
    useSearch: false,
    responseSchema: geminiPriceResponseJsonSchema,
    timeoutMs: config.GEMINI_PRICING_TIMEOUT_MS,
    maxRetries: config.GEMINI_PRICING_MAX_RETRIES,
    signal: options.signal,
  });

  const parsed = parsePriceResponse(extraction.text);
  const extractionEvidence = extractGrounding(extraction.groundingMetadata);
  const evidence: GroundingEvidence = {
    sources: [...searchEvidence.sources, ...extractionEvidence.sources],
    queries: [...new Set([...searchEvidence.queries, ...extractionEvidence.queries])],
  };

  const report = buildGeminiPriceReport({
    card,
    windowDays,
    parsed,
    evidence,
    now: options.now,
  });

  logCall('two-stage', Date.now() - startedAt, addUsage(search.usage, extraction.usage), report.salesCount);
  return report;
}

export class GeminiSearchProvider implements PriceProvider {
  readonly id = 'gemini' as const;
  readonly name = 'Gemini + Google Suche';

  isConfigured(): boolean {
    return config.hasGemini;
  }

  async getPrice(card: CardIdentity, options: PriceFetchOptions): Promise<PriceReport> {
    if (!this.isConfigured()) {
      throw new AppError(
        503,
        'PRICE_PROVIDER_ERROR',
        'Die Gemini-Preisquelle ist nicht konfiguriert. Bitte GEMINI_API_KEY serverseitig setzen.',
      );
    }

    const mode = resolveCallMode();

    if (mode === 'combined') {
      try {
        return await runCombined(card, options.windowDays, options);
      } catch (error) {
        if (!shouldFallBackToTwoStage(error)) {
          throw error;
        }
        console.warn(
          '[price:gemini] Kombinierte strukturierte Ausgabe mit Google Search nicht möglich, wechsle zu zweistufig.',
        );
      }
    }

    return runTwoStage(card, options.windowDays, options);
  }
}

export const geminiSearchProvider = new GeminiSearchProvider();
