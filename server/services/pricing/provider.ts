import type { CardIdentity } from '@shared/schemas/card';
import type { PriceReport, PriceWindow } from '@shared/schemas/price';

/**
 * Ein Preisbericht ist gleichzeitig das Ergebnis eines Providers. Der Alias
 * hält die Provider-Grenze unabhängig von der konkreten HTTP-Antwort.
 */
export type PriceResult = PriceReport;

export interface PriceFetchOptions {
  windowDays: PriceWindow;
  now?: Date;
  signal?: AbortSignal;
}

export interface PriceProvider {
  readonly id: 'ebay' | 'gemini' | 'demo';
  readonly name: string;
  isConfigured(): boolean;
  getPrice(card: CardIdentity, options: PriceFetchOptions): Promise<PriceResult>;
}
