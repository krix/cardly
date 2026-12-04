import type { CardIdentity } from '@shared/schemas/card';
import type { PriceReport, PriceWindow } from '@shared/schemas/price';
import { buildCacheKey, buildCardKey } from '@shared/pricing/normalize';
import { config } from '@server/config';
import { isAppError } from '@server/http/errors';
import { priceCache } from './cache';
import { buildDemoPriceReport } from './demo';
import { buildEbayPriceReport } from './ebay';

export async function getPriceReport(
  card: CardIdentity,
  windowDays: PriceWindow,
): Promise<PriceReport> {
  const cardKey = buildCardKey(card);
  const primaryProvider = config.pricingMode;
  const cacheKey = buildCacheKey(cardKey, windowDays, card, primaryProvider);
  const cached = priceCache.get(cacheKey);

  if (cached && !cached.stale) {
    return cached.report;
  }

  try {
    const report =
      primaryProvider === 'ebay'
        ? await buildEbayPriceReport(card, windowDays)
        : buildDemoPriceReport(card, windowDays);

    priceCache.set(cacheKey, report);
    return report;
  } catch (error) {
    if (cached) {
      return {
        ...cached.report,
        cached: true,
        stale: true,
        warning: [
          cached.report.warning,
          'Die Preisquelle war gerade nicht erreichbar. Angezeigt wird der letzte gespeicherte Stand.',
        ]
          .filter(Boolean)
          .join(' '),
      };
    }

    // Im Auto-Modus bleibt die App benutzbar, aber der Fallback ist immer
    // klar als Demo gekennzeichnet und wird nur kurz gecacht.
    if (primaryProvider === 'ebay' && config.PRICE_PROVIDER === 'auto') {
      const reason = isAppError(error) ? error.message : 'eBay war nicht erreichbar.';
      const demo = buildDemoPriceReport(
        card,
        windowDays,
        `eBay-Preisquelle nicht verfügbar: ${reason} Es werden Demo-Daten angezeigt.`,
      );
      priceCache.set(cacheKey, demo, 300);
      return demo;
    }

    throw error;
  }
}

export const pricingStatus = {
  provider: config.pricingMode,
  ebayConfigured: config.hasEbay,
  cache: 'in-memory',
};
