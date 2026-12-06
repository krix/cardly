import type { CardIdentity } from '@shared/schemas/card';
import { priceReportSchema, type PriceReport, type PriceWindow } from '@shared/schemas/price';
import { GeminiPriceError } from '@shared/pricing/gemini/errors';
import { extractGrounding, type GroundingEvidence } from '@shared/pricing/gemini/grounding';
import { parseGeminiPriceResponse } from '@shared/pricing/gemini/parse';
import {
  buildCombinedPricePrompt,
  buildExtractionPrompt,
  buildSearchPrompt,
  EXTRACTION_SYSTEM_PROMPT,
  PRICE_SYSTEM_PROMPT,
  SEARCH_SYSTEM_PROMPT,
  supportsCombinedStructuredTools,
} from '@shared/pricing/gemini/prompt';
import {
  buildGeminiPriceReport,
  DEFAULT_MINIMUM_SALES,
} from '@shared/pricing/gemini/report';
import { geminiPriceResponseJsonSchema } from '@shared/pricing/gemini/schema';
import { buildCacheKey, compactText } from '@shared/pricing/normalize';
import { ApiError } from './errors';

/**
 * Optionale Preisquelle mit eigenem Gemini-Key ("Bring your own key").
 * Der Key bleibt in localStorage dieses Browsers und wird ausschließlich für
 * die Preisrecherche direkt an Google gesendet. Auf statischem Hosting ersetzt
 * dieser Weg die serverseitige Preisquelle.
 */

const PRICE_SOURCE_STORAGE = 'cardly:price-source:v1';
const PRICING_MODEL_STORAGE = 'cardly:gemini-pricing-model:v1';
const PRICE_CACHE_STORAGE = 'cardly:gemini-price-cache:v1';

export const DEFAULT_GEMINI_PRICING_MODEL = 'gemini-3.8-flash';

const REQUEST_TIMEOUT_MS = 30_000;
const MAX_RETRIES = 2;
const TEMPERATURE = 0.1;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export type LocalPriceSource = 'auto' | 'gemini';

export function getLocalPriceSource(): LocalPriceSource {
  try {
    return window.localStorage.getItem(PRICE_SOURCE_STORAGE) === 'gemini' ? 'gemini' : 'auto';
  } catch {
    return 'auto';
  }
}

export function setLocalPriceSource(source: LocalPriceSource): void {
  try {
    window.localStorage.setItem(PRICE_SOURCE_STORAGE, source);
  } catch {
    // Privater Modus o. Ä.: Einstellung gilt dann nur für diese Sitzung.
  }
}

export function getLocalPricingModel(): string {
  try {
    return window.localStorage.getItem(PRICING_MODEL_STORAGE)?.trim() || DEFAULT_GEMINI_PRICING_MODEL;
  } catch {
    return DEFAULT_GEMINI_PRICING_MODEL;
  }
}

export function saveLocalPricingModel(model: string): void {
  try {
    window.localStorage.setItem(PRICING_MODEL_STORAGE, model.trim() || DEFAULT_GEMINI_PRICING_MODEL);
  } catch {
    // siehe setLocalPriceSource
  }
}

function cacheKeyFor(card: CardIdentity, windowDays: PriceWindow): string {
  const cardKey = [
    card.player,
    card.manufacturer,
    card.set,
    card.season,
    card.cardNumber,
    card.variant,
    card.language,
  ]
    .map(compactText)
    .join('|');
  return buildCacheKey(cardKey, windowDays, card, 'gemini-byok');
}

function readCachedReport(card: CardIdentity, windowDays: PriceWindow): PriceReport | null {
  try {
    const raw = window.localStorage.getItem(`${PRICE_CACHE_STORAGE}:${cacheKeyFor(card, windowDays)}`);
    if (!raw) return null;
    const entry = JSON.parse(raw) as { savedAt?: unknown; report?: unknown };
    if (typeof entry.savedAt !== 'number' || Date.now() - entry.savedAt > CACHE_TTL_MS) return null;
    const parsed = priceReportSchema.safeParse(entry.report);
    return parsed.success ? { ...parsed.data, cached: true } : null;
  } catch {
    return null;
  }
}

function writeCachedReport(
  card: CardIdentity,
  windowDays: PriceWindow,
  report: PriceReport,
): void {
  try {
    window.localStorage.setItem(
      `${PRICE_CACHE_STORAGE}:${cacheKeyFor(card, windowDays)}`,
      JSON.stringify({ savedAt: Date.now(), report: { ...report, cached: false } }),
    );
  } catch {
    // Speicher voll oder gesperrt: Preis wird trotzdem angezeigt.
  }
}

interface GeminiRestResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    groundingMetadata?: unknown;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  promptFeedback?: { blockReason?: string };
}

interface GeminiGenerateInput {
  key: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  temperature: number;
  useSearch: boolean;
  responseSchema?: unknown;
  timeoutMs?: number;
  maxRetries?: number;
}

interface GeminiGenerateOutput {
  text: string;
  groundingMetadata: unknown;
  searchQueries: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

function mapHttpError(status: number): ApiError {
  if (status === 429) {
    return new ApiError(
      'PRICE_QUOTA',
      'Das Gemini-Kontingent ist gerade erschöpft. Bitte später erneut versuchen.',
      status,
    );
  }
  if (status === 401 || status === 403) {
    return new ApiError(
      'PRICE_ACCESS_DENIED',
      'Der Gemini-API-Key wurde abgelehnt oder hat keine Berechtigung für dieses Modell.',
      status,
    );
  }
  if (status === 400) {
    return new ApiError(
      'PRICE_PROVIDER_ERROR',
      'Gemini konnte die Preisabfrage nicht verarbeiten.',
      status,
      { reason: 'INVALID_ARGUMENT' },
    );
  }
  return new ApiError('PRICE_PROVIDER_ERROR', 'Gemini ist gerade nicht erreichbar.', status);
}

function responseText(body: GeminiRestResponse): string {
  const parts = body.candidates?.[0]?.content?.parts ?? [];
  return parts.map((part) => part.text ?? '').join('');
}

async function generateWithGeminiRest(
  input: GeminiGenerateInput,
): Promise<GeminiGenerateOutput> {
  const timeoutMs = input.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const maxRetries = input.maxRetries ?? MAX_RETRIES;
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${encodeURIComponent(input.model)}:generateContent`;

  const requestBody = {
    systemInstruction: { parts: [{ text: input.systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: input.prompt }] }],
    ...(input.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
    generationConfig: {
      temperature: input.temperature,
      ...(input.responseSchema
        ? {
            responseMimeType: 'application/json',
            responseSchema: input.responseSchema,
          }
        : {}),
    },
  };

  let lastError: unknown;
  let timedOut = false;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    let attemptTimedOut = false;
    const timer = setTimeout(() => {
      attemptTimedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': input.key,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      if (!response.ok) {
        // 429/5xx werden wiederholt; alles andere ist ein endgültiger Fehler.
        if (attempt < maxRetries && isRetryableStatus(response.status)) {
          lastError = mapHttpError(response.status);
          await sleep(500 * 2 ** attempt + Math.floor(Math.random() * 250));
          continue;
        }
        throw mapHttpError(response.status);
      }

      const body = (await response.json()) as GeminiRestResponse;
      const text = responseText(body);
      if (!text.trim()) {
        throw new ApiError(
          'PRICE_PROVIDER_ERROR',
          'Gemini lieferte keine verwertbare Antwort.',
          502,
          { reason: 'INVALID_RESPONSE' },
        );
      }

      const grounding = body.candidates?.[0]?.groundingMetadata;
      const queries =
        grounding && typeof grounding === 'object' && Array.isArray((grounding as { webSearchQueries?: unknown }).webSearchQueries)
          ? ((grounding as { webSearchQueries: unknown[] }).webSearchQueries.length ?? 0)
          : 0;

      return { text, groundingMetadata: grounding ?? null, searchQueries: queries };
    } catch (error) {
      if (error instanceof ApiError && attempt >= maxRetries) throw error;
      if (error instanceof ApiError && !isRetryableStatus(error.status)) throw error;

      lastError = error;
      timedOut = attemptTimedOut || (error instanceof DOMException && error.name === 'AbortError');

      // Ein Timeout wird nicht erneut versucht: Er würde das Zeitbudget nur
      // weiter überschreiten. Retries gelten für 429/5xx und Netzfehler.
      if (attempt >= maxRetries || timedOut) break;
      await sleep(500 * 2 ** attempt + Math.floor(Math.random() * 250));
    } finally {
      clearTimeout(timer);
    }
  }

  if (timedOut) {
    throw new ApiError(
      'PRICE_TIMEOUT',
      'Die Gemini-Preisabfrage hat zu lange gedauert. Bitte erneut versuchen.',
      504,
    );
  }
  if (lastError instanceof ApiError) throw lastError;
  throw new ApiError(
    'PRICE_PROVIDER_ERROR',
    'Gemini ist gerade nicht erreichbar. Bitte Verbindung prüfen.',
    0,
  );
}

function parseResponse(text: string) {
  try {
    return parseGeminiPriceResponse(text);
  } catch (error) {
    if (error instanceof GeminiPriceError) {
      throw new ApiError('PRICE_PROVIDER_ERROR', error.message, 502, {
        reason: error.reason,
        ...(error.details && typeof error.details === 'object' ? error.details : {}),
      });
    }
    throw error;
  }
}

function buildReport(
  card: CardIdentity,
  windowDays: PriceWindow,
  parsed: ReturnType<typeof parseGeminiPriceResponse>,
  evidence: GroundingEvidence,
): PriceReport {
  try {
    return buildGeminiPriceReport({
      card,
      windowDays,
      parsed,
      evidence,
      minimumSales: DEFAULT_MINIMUM_SALES,
    });
  } catch (error) {
    if (error instanceof GeminiPriceError) {
      throw new ApiError('PRICE_PROVIDER_ERROR', error.message, 502, {
        reason: error.reason,
      });
    }
    throw error;
  }
}

function shouldFallBackToTwoStage(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.code !== 'PRICE_PROVIDER_ERROR') return false;
  const reason = (error.details as { reason?: unknown } | undefined)?.reason;
  return reason === 'INVALID_ARGUMENT' || reason === 'INVALID_RESPONSE';
}

async function runCombined(
  card: CardIdentity,
  windowDays: PriceWindow,
  key: string,
  model: string,
): Promise<PriceReport> {
  const result = await generateWithGeminiRest({
    key,
    model,
    systemInstruction: PRICE_SYSTEM_PROMPT,
    prompt: buildCombinedPricePrompt(card, windowDays, DEFAULT_MINIMUM_SALES),
    temperature: TEMPERATURE,
    useSearch: true,
    responseSchema: geminiPriceResponseJsonSchema,
  });

  return buildReport(
    card,
    windowDays,
    parseResponse(result.text),
    extractGrounding(result.groundingMetadata),
  );
}

async function runTwoStage(
  card: CardIdentity,
  windowDays: PriceWindow,
  key: string,
  model: string,
): Promise<PriceReport> {
  const search = await generateWithGeminiRest({
    key,
    model,
    systemInstruction: SEARCH_SYSTEM_PROMPT,
    prompt: buildSearchPrompt(card, windowDays, DEFAULT_MINIMUM_SALES),
    temperature: TEMPERATURE,
    useSearch: true,
  });

  const searchEvidence = extractGrounding(search.groundingMetadata);
  const extraction = await generateWithGeminiRest({
    key,
    model,
    systemInstruction: EXTRACTION_SYSTEM_PROMPT,
    prompt: buildExtractionPrompt(
      card,
      windowDays,
      DEFAULT_MINIMUM_SALES,
      search.text,
      searchEvidence.sources.map((source) => source.url),
    ),
    temperature: TEMPERATURE,
    useSearch: false,
    responseSchema: geminiPriceResponseJsonSchema,
  });

  const extractionEvidence = extractGrounding(extraction.groundingMetadata);
  const evidence: GroundingEvidence = {
    sources: [...searchEvidence.sources, ...extractionEvidence.sources],
    queries: [...new Set([...searchEvidence.queries, ...extractionEvidence.queries])],
  };

  return buildReport(card, windowDays, parseResponse(extraction.text), evidence);
}

/**
 * Führt die Gemini-Preissuche komplett im Browser aus. Wird nur verwendet,
 * wenn die Nutzerin in den Einstellungen Gemini als Preisquelle gewählt hat.
 */
export async function fetchPriceWithGemini(
  card: CardIdentity,
  windowDays: PriceWindow,
  key: string,
  model: string,
): Promise<PriceReport> {
  const trimmedKey = key.trim();
  if (!trimmedKey) {
    throw new ApiError(
      'PRICE_KEY_MISSING',
      'Für die Gemini-Preisquelle fehlt ein API-Key in den Einstellungen.',
      0,
    );
  }

  const cached = readCachedReport(card, windowDays);
  if (cached) return cached;

  const report = supportsCombinedStructuredTools(model)
    ? await runCombinedOrTwoStage(card, windowDays, trimmedKey, model)
    : await runTwoStage(card, windowDays, trimmedKey, model);

  writeCachedReport(card, windowDays, report);
  return report;
}

async function runCombinedOrTwoStage(
  card: CardIdentity,
  windowDays: PriceWindow,
  key: string,
  model: string,
): Promise<PriceReport> {
  try {
    return await runCombined(card, windowDays, key, model);
  } catch (error) {
    if (!shouldFallBackToTwoStage(error)) {
      throw error;
    }
    console.warn(
      '[price:gemini] Kombinierte strukturierte Ausgabe mit Google Search nicht möglich, wechsle zu zweistufig.',
    );
  }

  return runTwoStage(card, windowDays, key, model);
}
