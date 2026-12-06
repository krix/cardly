import type { CardIdentity } from '@shared/schemas/card';
import type { PriceReport, PriceWindow } from '@shared/schemas/price';
import { buildCacheKey, buildCardKey } from '@shared/pricing/normalize';
import { config } from '@server/config';
import { AppError, isAppError } from '@server/http/errors';
import { priceCache } from './cache';
import { buildDemoPriceReport } from './demo';
import type { PriceProvider } from './provider';
import { resolveProviderChain } from './registry';

async function runProviders(
  chain: PriceProvider[],
  card: CardIdentity,
  windowDays: PriceWindow,
): Promise<PriceReport> {
  let best: PriceReport | null = null;
  let lastError: unknown;

  for (const provider of chain) {
    if (!provider.isConfigured()) {
      lastError ??= new AppError(
        503,
        'PRICE_PROVIDER_ERROR',
        `${provider.name} ist nicht konfiguriert. Bitte die Zugangsdaten serverseitig setzen.`,
      );
      continue;
    }

    try {
      const report = await provider.getPrice(card, { windowDays });

      if (!best || report.salesCount > best.salesCount) {
        best = report;
      }

      // Bei hybrid zählt nur ein Ergebnis mit genügend belegten Verkäufen.
      // Alle anderen Modi liefern das Ergebnis ihres Providers direkt zurück.
      if (config.pricingMode !== 'hybrid') {
        return report;
      }
      if (report.salesCount >= config.GEMINI_PRICING_MIN_SALES) {
        return report;
      }
    } catch (error) {
      lastError = error;
    }
  }

  if (best) {
    return best;
  }

  throw lastError ?? new AppError(502, 'PRICE_PROVIDER_ERROR', 'Keine Preisquelle verfügbar.');
}

export async function getPriceReport(
  card: CardIdentity,
  windowDays: PriceWindow,
): Promise<PriceReport> {
  const cardKey = buildCardKey(card);
  const mode = config.pricingMode;
  const cacheKey = buildCacheKey(cardKey, windowDays, card, mode);
  const cached = priceCache.get(cacheKey);

  if (cached && !cached.stale) {
    return cached.report;
  }

  try {
    const report = await runProviders(resolveProviderChain(mode), card, windowDays);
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
    if (config.PRICE_PROVIDER === 'auto') {
      const reason = isAppError(error) ? error.message : 'Die Preisquelle war nicht erreichbar.';
      const demo = buildDemoPriceReport(
        card,
        windowDays,
        `Echte Preisquelle nicht verfügbar: ${reason} Es werden Demo-Daten angezeigt.`,
      );
      priceCache.set(cacheKey, demo, 300);
      return demo;
    }

    throw error;
  }
}

const pricingConfigured =
  config.pricingMode === 'demo'
    ? true
    : config.pricingMode === 'ebay'
      ? config.hasEbay
      : config.pricingMode === 'gemini'
        ? config.hasGemini
        : config.hasEbay || config.hasGemini;

export const pricingStatus = {
  provider: config.pricingMode,
  configured: pricingConfigured,
  ebayConfigured: config.hasEbay,
  geminiConfigured: config.hasGemini,
  model: config.GEMINI_PRICING_MODEL,
  cache: 'in-memory',
};
