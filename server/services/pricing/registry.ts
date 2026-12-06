import { config } from '@server/config';
import { buildDemoPriceReport } from './demo';
import { buildEbayPriceReport } from './ebay';
import { geminiSearchProvider } from './gemini';
import type { PriceProvider } from './provider';

export const ebayProvider: PriceProvider = {
  id: 'ebay',
  name: 'eBay Marketplace Insights',
  isConfigured: () => config.hasEbay,
  getPrice: (card, options) => buildEbayPriceReport(card, options.windowDays),
};

export const demoProvider: PriceProvider = {
  id: 'demo',
  name: 'Demo-Marktplätze',
  isConfigured: () => true,
  getPrice: async (card, options) => buildDemoPriceReport(card, options.windowDays),
};

/**
 * Reihenfolge der Provider. `hybrid` versucht eBay zuerst und wechselt erst
 * bei zu wenigen belegten Verkäufen zu Gemini. Nicht konfigurierte Provider
 * werden beim Ausführen übersprungen.
 */
export function resolveProviderChain(mode: typeof config.pricingMode): PriceProvider[] {
  switch (mode) {
    case 'demo':
      return [demoProvider];
    case 'ebay':
      return [ebayProvider];
    case 'gemini':
      return [geminiSearchProvider];
    case 'hybrid':
      return [ebayProvider, geminiSearchProvider];
    default:
      return [demoProvider];
  }
}
