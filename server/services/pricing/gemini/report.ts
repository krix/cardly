import type { PriceReport } from '@shared/schemas/price';
import { GeminiPriceError } from '@shared/pricing/gemini/errors';
import {
  buildGeminiPriceReport as buildSharedReport,
  isComparableGrading,
  type BuildGeminiReportInput,
} from '@shared/pricing/gemini/report';
import { config } from '@server/config';
import { AppError } from '@server/http/errors';

export { isComparableGrading };
export type { BuildGeminiReportInput };

/**
 * Server-Wrapper um die gemeinsame Nachbearbeitung. Er setzt die konfigurierte
 * Mindestanzahl belegter Verkäufe und übersetzt Fehler in HTTP-Fehler.
 */
export function buildGeminiPriceReport(input: BuildGeminiReportInput): PriceReport {
  try {
    return buildSharedReport({
      ...input,
      minimumSales: input.minimumSales ?? config.GEMINI_PRICING_MIN_SALES,
    });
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
