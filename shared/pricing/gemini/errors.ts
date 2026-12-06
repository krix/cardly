export type GeminiPriceErrorReason = 'INVALID_ARGUMENT' | 'INVALID_RESPONSE' | 'NO_SOURCES';

/**
 * Anbieterunabhängiger Fehler der gemeinsamen Gemini-Preislogik. Server und
 * Browser übersetzen ihn in ihre jeweilige Fehlerdarstellung.
 */
export class GeminiPriceError extends Error {
  readonly reason: GeminiPriceErrorReason;
  readonly details?: unknown;

  constructor(reason: GeminiPriceErrorReason, message: string, details?: unknown) {
    super(message);
    this.name = 'GeminiPriceError';
    this.reason = reason;
    this.details = details;
  }
}
