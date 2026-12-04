import { priceReportSchema, type PriceReport, type PriceWindow } from '@shared/schemas/price';
import { visionResultSchema, type CardIdentity, type VisionResult } from '@shared/schemas/card';
import { ApiError, type ApiErrorCode } from './errors';

interface ServerErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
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
  const form = new FormData();
  form.append('image', blob, 'card.jpg');

  const body = await requestJson<{ result: unknown }>(
    '/api/identify',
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
  const body = await requestJson<{ report: unknown }>(
    '/api/price',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ card, windowDays }),
    },
    30_000,
  );

  const parsed = priceReportSchema.safeParse(body.report);
  if (!parsed.success) {
    throw new ApiError('PRICE_PROVIDER_ERROR', 'Die Preisquelle lieferte unerwartete Daten.');
  }
  return parsed.data;
}

export interface HealthResponse {
  ok: boolean;
  vision: { provider: 'anthropic' | 'demo'; model: string };
  pricing: { provider: 'demo' | 'ebay'; ebayConfigured: boolean; cache: string };
  cache: { entries: number; ttlSeconds: number };
}

export async function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health', { headers: { Accept: 'application/json' } }, 10_000);
}
