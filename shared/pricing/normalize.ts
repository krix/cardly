import type { CardIdentity } from '../schemas/card';

const UNKNOWN = new Set(['', 'unbekannt', 'unknown', 'n/a', 'na', '-']);

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' und ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function compactText(value: string): string {
  return normalizeText(value).replace(/\s+/g, '-');
}

/**
 * Stabile Identität einer Karte. Grading und Zustand gehören bewusst nicht
 * hinein: derselbe Karton bleibt dieselbe Karte, auch wenn er neu bewertet wird.
 */
export function buildCardKey(card: CardIdentity): string {
  return [
    card.player,
    card.manufacturer,
    card.set,
    card.season,
    card.cardNumber,
    card.variant,
    card.language,
  ]
    .map(compactText)
    .join('|');
}

// Bei Änderungen an Prompt, Schema oder Nachbearbeitung erhöhen, damit alte
// Cache-Einträge nicht weiterverwendet werden.
export const PRICE_CACHE_VERSION = 'v2';

export function buildCacheKey(
  cardKey: string,
  windowDays: number,
  card: Pick<CardIdentity, 'grading' | 'conditionEstimate'>,
  providerId: string,
): string {
  return [
    PRICE_CACHE_VERSION,
    providerId,
    cardKey,
    `w${windowDays}`,
    compactText(card.grading),
    `c${Math.round(card.conditionEstimate)}`,
  ].join('|');
}

export function buildSearchQuery(card: CardIdentity): string {
  const parts = [
    card.player,
    card.club,
    card.set,
    card.season,
    card.cardNumber,
    card.variant,
    card.grading,
  ]
    .map((part) => part.trim())
    .filter((part) => !UNKNOWN.has(part.toLowerCase()));

  return [...new Set(parts)].join(' ');
}

export function buildEbaySearchUrl(query: string): string {
  const params = new URLSearchParams({
    _nkw: query,
    LH_Sold: '1',
    LH_Complete: '1',
    _sop: '13',
  });
  return `https://www.ebay.de/sch/i.html?${params.toString()}`;
}

export function buildGeminiSearchUrl(query: string): string {
  const params = new URLSearchParams({ q: query });
  return `https://www.google.com/search?${params.toString()}`;
}

export function conditionLabel(card: Pick<CardIdentity, 'grading' | 'conditionEstimate'>): string {
  if (card.grading !== 'Raw') {
    return card.grading;
  }
  return `Raw ${card.conditionEstimate}/10`;
}

export function isUsefulValue(value: string | undefined | null): boolean {
  if (!value) return false;
  return !UNKNOWN.has(value.trim().toLowerCase());
}
