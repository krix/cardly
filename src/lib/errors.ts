export type ApiErrorCode =
  | 'OFFLINE'
  | 'TIMEOUT'
  | 'UNKNOWN'
  | 'IMAGE_MISSING'
  | 'IMAGE_TYPE'
  | 'IMAGE_TOO_LARGE'
  | 'IMAGE_INVALID'
  | 'VISION_CONFIG'
  | 'VISION_FAILED'
  | 'VISION_INVALID'
  | 'PRICE_INVALID'
  | 'PRICE_ACCESS_DENIED'
  | 'PRICE_RATE_LIMIT'
  | 'PRICE_QUOTA'
  | 'PRICE_TIMEOUT'
  | 'PRICE_KEY_MISSING'
  | 'PRICE_PROVIDER_ERROR'
  | 'RATE_LIMITED'
  | 'NOT_FOUND'
  | 'INTERNAL'
  | 'NO_DATA';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status = 0, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function errorTranslationKey(error: unknown): string {
  if (error instanceof ApiError) {
    return `errors.${error.code}`;
  }
  return 'errors.UNKNOWN';
}
