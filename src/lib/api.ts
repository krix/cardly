import { priceReportSchema, type PriceReport, type PriceWindow } from '@shared/schemas/price';
import { visionResultSchema, type CardIdentity, type VisionResult } from '@shared/schemas/card';
import { ApiError, type ApiErrorCode } from './errors';
import {
  fetchPriceWithGemini,
  getLocalPriceSource,
  getLocalPricingModel,
} from './localPricing';
import { getLocalGeminiKey, getLocalGeminiModel, identifyWithGemini } from './localVision';

interface ServerErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === 'true';

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

function demoDelay(ms = 650): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function requestJson<T>(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('TIMEOUT', 'Die Anfrage hat zu lange gedauert.');
    }
    throw new ApiError('OFFLINE', 'Keine Netzwerkverbindung.');
  } finally {
    window.clearTimeout(timeoutId);
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Fehlerhafte JSON-Antwort wird unten als Serverfehler behandelt.
  }

  if (!response.ok) {
    const serverError = (body as ServerErrorBody | null)?.error;
    const code = (serverError?.code ?? 'INTERNAL') as ApiErrorCode;
    throw new ApiError(
      code,
      serverError?.message ?? 'Die Anfrage ist fehlgeschlagen.',
      response.status,
      serverError?.details,
    );
  }

  return body as T;
}

export async function identifyCard(blob: Blob): Promise<VisionResult> {
  const localKey = getLocalGeminiKey();
  if (localKey) {
    return identifyWithGemini(blob, localKey, getLocalGeminiModel());
  }

  if (STATIC_DEMO) {
    const { buildStaticDemoVision } = await import('./staticDemo');
    await demoDelay();
    return buildStaticDemoVision(blob);
  }

  const form = new FormData();
  form.append('image', blob, 'card.jpg');

  const body = await requestJson<{ result: unknown }>(
    apiUrl('/api/identify'),
    { method: 'POST', body: form, headers: { Accept: 'application/json' } },
    50_000,
  );

  const parsed = visionResultSchema.safeParse(body.result);
  if (!parsed.success) {
    throw new ApiError('VISION_INVALID', 'Die Bilderkennung lieferte unerwartete Daten.');
  }
  return parsed.data;
}

export async function fetchPrice(
  card: CardIdentity,
  windowDays: PriceWindow,
): Promise<PriceReport> {
  const localKey = getLocalGeminiKey();
  if (getLocalPriceSource() === 'gemini') {
    if (!localKey) {
      throw new ApiError(
        'PRICE_KEY_MISSING',
        'Für die Gemini-Preisquelle fehlt ein API-Key in den Einstellungen.',
      );
    }
    return fetchPriceWithGemini(card, windowDays, localKey, getLocalPricingModel());
  }

  if (STATIC_DEMO) {
    const { buildStaticDemoPriceReport } = await import('./staticDemo');
    await demoDelay();
    return buildStaticDemoPriceReport(card, windowDays);
  }

  const body = await requestJson<{ report: unknown }>(
    apiUrl('/api/price'),
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ card, windowDays }),
    },
    90_000,
  );

  const parsed = priceReportSchema.safeParse(body.report);
  if (!parsed.success) {
    throw new ApiError('PRICE_PROVIDER_ERROR', 'Die Preisquelle lieferte unerwartete Daten.');
  }
  return parsed.data;
}

export interface HealthResponse {
  ok: boolean;
  vision: { provider: 'anthropic' | 'gemini' | 'demo'; model: string };
  pricing: {
    provider: 'demo' | 'ebay' | 'gemini' | 'hybrid';
    configured?: boolean;
    ebayConfigured: boolean;
    geminiConfigured?: boolean;
    model?: string;
    cache: string;
  };
  cache: { entries: number; ttlSeconds: number };
}

export async function fetchHealth(): Promise<HealthResponse> {
  const localKey = getLocalGeminiKey();
  const localPricing =
    getLocalPriceSource() === 'gemini'
      ? ({
          provider: 'gemini' as const,
          configured: Boolean(localKey),
          geminiConfigured: Boolean(localKey),
          ebayConfigured: false,
          model: getLocalPricingModel(),
          cache: STATIC_DEMO ? 'lokal' : 'Browser',
        } satisfies HealthResponse['pricing'])
      : null;

  if (STATIC_DEMO) {
    return {
      ok: true,
      vision: localKey
        ? { provider: 'gemini', model: getLocalGeminiModel() }
        : { provider: 'demo', model: 'cardly-static-demo' },
      pricing:
        localPricing ?? { provider: 'demo', ebayConfigured: false, cache: 'statisch' },
      cache: { entries: 0, ttlSeconds: 86_400 },
    };
  }

  const health = await requestJson<HealthResponse>(
    apiUrl('/api/health'),
    { headers: { Accept: 'application/json' } },
    10_000,
  );

  return {
    ...health,
    ...(localKey ? { vision: { provider: 'gemini' as const, model: getLocalGeminiModel() } } : {}),
    ...(localPricing ? { pricing: localPricing } : {}),
  };
}
