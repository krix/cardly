import type { VisionResult } from '@shared/schemas/card';
import {
  buildGeminiRequestBody,
  DEFAULT_GEMINI_MODEL,
  parseGeminiVisionResult,
  VisionParseError,
} from '@shared/vision/gemini';
import { ApiError } from './errors';

const KEY_STORAGE = 'cardly:gemini-api-key:v1';
const MODEL_STORAGE = 'cardly:gemini-model:v1';
const REQUEST_TIMEOUT_MS = 45_000;

/**
 * Optionaler "Bring your own key"-Modus für rein statisches Hosting.
 * Der Key bleibt in localStorage dieses Browsers und wird ausschließlich für
 * die Bilderkennung direkt an Google gesendet. Preise benötigen weiterhin die
 * Cardly-API, weil eBay-Zugangsdaten serverseitig bleiben müssen.
 */

export function getLocalGeminiKey(): string | null {
  try {
    const value = window.localStorage.getItem(KEY_STORAGE)?.trim();
    return value ? value : null;
  } catch {
    return null;
  }
}

export function getLocalGeminiModel(): string {
  try {
    return window.localStorage.getItem(MODEL_STORAGE)?.trim() || DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

export function saveLocalGeminiKey(key: string, model: string): void {
  const trimmed = key.trim();
  if (!trimmed) {
    throw new Error('API-Key fehlt.');
  }
  window.localStorage.setItem(KEY_STORAGE, trimmed);
  window.localStorage.setItem(MODEL_STORAGE, model.trim() || DEFAULT_GEMINI_MODEL);
}

export function clearLocalGeminiKey(): void {
  window.localStorage.removeItem(KEY_STORAGE);
  window.localStorage.removeItem(MODEL_STORAGE);
}

export function maskApiKey(key: string): string {
  if (key.length <= 8) return '••••••••';
  return `••••${key.slice(-4)}`;
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x2000;
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function identifyWithGemini(
  blob: Blob,
  key: string,
  model: string,
): Promise<VisionResult> {
  const data = await blobToBase64(blob);
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
        },
        body: JSON.stringify(buildGeminiRequestBody(data, blob.type || 'image/jpeg')),
        signal: controller.signal,
      },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('TIMEOUT', 'Die Bilderkennung hat zu lange gedauert.');
    }
    throw new ApiError('OFFLINE', 'Keine Verbindung zu Google Gemini.');
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (!response.ok) {
    const message =
      response.status === 400 || response.status === 401 || response.status === 403
        ? 'Der Gemini-API-Key wurde abgelehnt. Bitte Key und Modell in den Einstellungen prüfen.'
        : response.status === 429
          ? 'Das Gemini-Kontingent ist erschöpft. Bitte später erneut versuchen.'
          : `Google Gemini antwortet mit Fehler ${response.status}.`;
    throw new ApiError('VISION_FAILED', message, response.status);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError('VISION_INVALID', 'Die Bilderkennung lieferte unerwartete Daten.');
  }

  try {
    return parseGeminiVisionResult(body, model);
  } catch (error) {
    if (error instanceof VisionParseError) {
      throw new ApiError('VISION_INVALID', error.message, 0, error.details);
    }
    throw error;
  }
}
