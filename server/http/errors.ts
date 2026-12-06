import { ZodError } from 'zod';

export type ErrorCode =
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
  | 'PRICE_PROVIDER_ERROR'
  | 'RATE_LIMITED'
  | 'NOT_FOUND'
  | 'INTERNAL';

export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(status: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function publicError(error: unknown): {
  status: number;
  body: { error: { code: ErrorCode; message: string; details?: unknown } };
} {
  if (isAppError(error)) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
    };
  }

  if (error instanceof ZodError) {
    return {
      status: 400,
      body: {
        error: {
          code: 'PRICE_INVALID',
          message: 'Die übermittelten Daten sind ungültig.',
        },
      },
    };
  }

  return {
    status: 500,
    body: {
      error: {
        code: 'INTERNAL',
        message: 'Unerwarteter Serverfehler.',
      },
    },
  };
}
