import { GeminiPriceError } from './errors';
import { geminiPriceResponseSchema, type GeminiPriceResponse } from './schema';

function parseJsonObject(text: string): unknown {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        // unten als ungültige Antwort behandelt
      }
    }
  }

  throw new GeminiPriceError(
    'INVALID_RESPONSE',
    'Gemini lieferte keine gültige JSON-Antwort.',
  );
}

export function parseGeminiPriceResponse(text: string): GeminiPriceResponse {
  const input = parseJsonObject(text);
  const parsed = geminiPriceResponseSchema.safeParse(input);

  if (!parsed.success) {
    throw new GeminiPriceError(
      'INVALID_RESPONSE',
      'Gemini lieferte unerwartete Preisdaten.',
      { issues: parsed.error.issues.map((issue) => issue.path.join('.')) },
    );
  }

  if (parsed.data.currency !== 'EUR') {
    throw new GeminiPriceError(
      'INVALID_RESPONSE',
      'Gemini lieferte Preise in einer nicht unterstützten Währung.',
    );
  }

  return parsed.data;
}
