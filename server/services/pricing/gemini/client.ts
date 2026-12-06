import { GoogleGenAI, type Schema } from '@google/genai';
import { config } from '@server/config';
import { AppError } from '@server/http/errors';

export interface GeminiGenerateRequest {
  model: string;
  systemInstruction: string;
  prompt: string;
  temperature: number;
  useSearch: boolean;
  responseSchema?: Schema;
  timeoutMs: number;
  maxRetries: number;
  signal?: AbortSignal;
}

export interface GeminiUsage {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  searchQueries: number;
}

export interface GeminiGenerateResult {
  text: string;
  groundingMetadata: unknown;
  usage: GeminiUsage;
}

let client: GoogleGenAI | null = null;
let clientKey: string | null = null;

function getClient(): GoogleGenAI {
  if (!config.GEMINI_API_KEY) {
    throw new AppError(
      503,
      'PRICE_PROVIDER_ERROR',
      'Gemini ist nicht konfiguriert. Bitte GEMINI_API_KEY serverseitig setzen.',
    );
  }

  if (!client || clientKey !== config.GEMINI_API_KEY) {
    client = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY });
    clientKey = config.GEMINI_API_KEY;
  }

  return client;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') {
    const message = String(error ?? '');
    const match = message.match(/\b(4\d\d|5\d\d)\b/);
    return match ? Number(match[1]) : undefined;
  }

  const value = error as Record<string, unknown>;
  for (const key of ['status', 'statusCode', 'code']) {
    if (typeof value[key] === 'number') return value[key] as number;
  }

  const message = String(value.message ?? '');
  const match = message.match(/\b(4\d\d|5\d\d)\b/);
  return match ? Number(match[1]) : undefined;
}

function isAbortError(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'name' in error &&
      (error as { name?: unknown }).name === 'AbortError',
  );
}

function isRetryable(error: unknown): boolean {
  if (isAbortError(error)) return true;
  const status = errorStatus(error);
  if (status === undefined) return true;
  return status === 429 || status >= 500;
}

function mapError(error: unknown, timedOut: boolean): AppError {
  if (timedOut || isAbortError(error)) {
    return new AppError(
      504,
      'PRICE_TIMEOUT',
      'Die Gemini-Preisabfrage hat zu lange gedauert. Bitte erneut versuchen.',
    );
  }

  const status = errorStatus(error);
  if (status === 429) {
    return new AppError(
      429,
      'PRICE_QUOTA',
      'Das Gemini-Kontingent ist gerade erschöpft. Bitte später erneut versuchen.',
    );
  }
  if (status === 401 || status === 403) {
    return new AppError(
      502,
      'PRICE_ACCESS_DENIED',
      'Der Gemini-API-Key wurde abgelehnt oder hat keine Berechtigung für dieses Modell.',
    );
  }
  if (status === 400) {
    return new AppError(
      502,
      'PRICE_PROVIDER_ERROR',
      'Gemini konnte die Preisabfrage nicht verarbeiten.',
      { reason: 'INVALID_ARGUMENT' },
    );
  }

  return new AppError(502, 'PRICE_PROVIDER_ERROR', 'Gemini ist gerade nicht erreichbar.');
}

export async function generateWithGemini(
  request: GeminiGenerateRequest,
): Promise<GeminiGenerateResult> {
  const ai = getClient();
  let lastError: unknown;
  let timedOut = false;

  for (let attempt = 0; attempt <= request.maxRetries; attempt += 1) {
    const controller = new AbortController();
    let attemptTimedOut = false;
    const timer = setTimeout(() => {
      attemptTimedOut = true;
      controller.abort();
    }, request.timeoutMs);
    const forwardAbort = () => {
      attemptTimedOut = true;
      controller.abort();
    };
    request.signal?.addEventListener('abort', forwardAbort, { once: true });

    try {
      const response = await ai.models.generateContent({
        model: request.model,
        contents: request.prompt,
        config: {
          systemInstruction: request.systemInstruction,
          temperature: request.temperature,
          ...(request.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
          ...(request.responseSchema
            ? {
                responseMimeType: 'application/json',
                responseSchema: request.responseSchema,
              }
            : {}),
          abortSignal: controller.signal,
        },
      });

      const text = response.text ?? '';
      if (!text.trim()) {
        throw new AppError(502, 'PRICE_PROVIDER_ERROR', 'Gemini lieferte keine verwertbare Antwort.');
      }

      const usage = response.usageMetadata;
      const grounding = response.candidates?.[0]?.groundingMetadata;
      const queries =
        grounding && typeof grounding === 'object' && Array.isArray(grounding.webSearchQueries)
          ? grounding.webSearchQueries.length
          : 0;

      return {
        text,
        groundingMetadata: grounding ?? null,
        usage: {
          promptTokens: usage?.promptTokenCount ?? 0,
          outputTokens: usage?.candidatesTokenCount ?? 0,
          totalTokens: usage?.totalTokenCount ?? 0,
          searchQueries: queries,
        },
      };
    } catch (error) {
      lastError = error;
      timedOut = attemptTimedOut || isAbortError(error);
      // Ein Timeout wird nicht erneut versucht: Er würde das Zeitbudget der
      // Anfrage nur weiter überschreiten. Retries gelten für 429/5xx/Netzfehler.
      if (attempt >= request.maxRetries || timedOut || !isRetryable(error)) break;
      await sleep(500 * 2 ** attempt + Math.floor(Math.random() * 250));
    } finally {
      clearTimeout(timer);
      request.signal?.removeEventListener('abort', forwardAbort);
    }
  }

  throw mapError(lastError, timedOut);
}
