import { z } from 'zod';
import type { CardIdentity } from '@shared/schemas/card';
import type {
  ConditionBucket,
  PriceReport,
  PriceSample,
  PriceWindow,
} from '@shared/schemas/price';
import {
  buildCardKey,
  buildEbaySearchUrl,
  buildSearchQuery,
} from '@shared/pricing/normalize';
import {
  calculatePriceStats,
  computeOutlierBounds,
  confidenceForStats,
  median,
  roundMoney,
} from '@shared/pricing/stats';
import { config } from '@server/config';
import { AppError } from '@server/http/errors';

const saleSchema = z.object({
  itemId: z.string().optional(),
  title: z.string(),
  itemWebUrl: z.string().url().optional(),
  lastSoldPrice: z
    .object({
      value: z.union([z.string(), z.number()]),
      currency: z.string(),
    })
    .optional(),
  lastSoldDate: z.string().optional(),
  condition: z.string().optional(),
});

const searchResponseSchema = z.object({
  itemSales: z.array(saleSchema).default([]),
  total: z.number().optional(),
});

const NOISE_PATTERN =
  /\b(lot|konvolut|reprint|nachdruck|custom|proxy|digital|choose|pick|set of|bundle|job lot|sammlung|beschädigt|damaged|creased|crease|poor|defekt)\b/i;

const rawGradingPattern = /\b(psa|bgs|sgc|cgc|graded|slab)\b/i;

interface TokenCacheEntry {
  token: string;
  expiresAt: number;
}

let tokenCache: TokenCacheEntry | null = null;

function basicAuth(clientId: string, clientSecret: string): string {
  return Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
}

async function getAccessToken(): Promise<string> {
  if (!config.EBAY_CLIENT_ID || !config.EBAY_CLIENT_SECRET) {
    throw new AppError(
      503,
      'PRICE_PROVIDER_ERROR',
      'eBay ist nicht konfiguriert. Bitte EBAY_CLIENT_ID und EBAY_CLIENT_SECRET setzen.',
    );
  }

  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) {
    return tokenCache.token;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    scope: config.EBAY_OAUTH_SCOPE,
  });

  const response = await fetch(`${config.EBAY_API_BASE}/identity/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth(config.EBAY_CLIENT_ID, config.EBAY_CLIENT_SECRET)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
    signal: AbortSignal.timeout(12_000),
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new AppError(
        502,
        'PRICE_ACCESS_DENIED',
        'eBay hat die Zugangsdaten abgelehnt. Bitte Client-ID, Secret und API-Berechtigungen prüfen.',
      );
    }
    if (response.status === 429) {
      throw new AppError(
        503,
        'PRICE_RATE_LIMIT',
        'eBay begrenzt gerade die Anfragen. Bitte in einigen Minuten erneut versuchen.',
      );
    }
    throw new AppError(502, 'PRICE_PROVIDER_ERROR', 'eBay-Token konnte nicht geladen werden.');
  }

  const token = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
  };

  if (!token.access_token) {
    throw new AppError(502, 'PRICE_PROVIDER_ERROR', 'eBay lieferte kein gültiges Token.');
  }

  tokenCache = {
    token: token.access_token,
    expiresAt: Date.now() + Math.max(60, token.expires_in ?? 7_200) * 1_000,
  };

  return tokenCache.token;
}

function gradingFromTitle(title: string): string {
  const upper = title.toUpperCase();
  if (/\bPSA\s*10\b/.test(upper)) return 'PSA 10';
  if (/\bPSA\s*9\b/.test(upper)) return 'PSA 9';
  if (/\bBGS\s*9[.,]5\b/.test(upper)) return 'BGS 9.5';
  if (/\bSGC\s*10\b/.test(upper)) return 'SGC 10';
  if (rawGradingPattern.test(title)) return 'Graded';
  return 'Raw';
}

function toNumber(value: string | number): number {
  return typeof value === 'number' ? value : Number.parseFloat(value.replace(',', '.'));
}

async function fetchSales(card: CardIdentity, windowDays: PriceWindow): Promise<{
  samples: PriceSample[];
  removedNoise: number;
  total: number;
}> {
  const token = await getAccessToken();
  const query = buildSearchQuery(card);
  const url = new URL(`${config.EBAY_API_BASE}/buy/marketplace_insights/v1_beta/item_sales/search`);
  url.searchParams.set('q', query.slice(0, 250));
  url.searchParams.set('limit', '50');

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-EBAY-C-MARKETPLACE-ID': config.EBAY_MARKETPLACE_ID,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new AppError(
        502,
        'PRICE_ACCESS_DENIED',
        'Kein Zugriff auf eBay Marketplace Insights. Der API-Zugang muss von eBay genehmigt sein.',
      );
    }
    if (response.status === 429) {
      throw new AppError(
        503,
        'PRICE_RATE_LIMIT',
        'eBay begrenzt gerade die Anfragen. Bitte später erneut versuchen.',
      );
    }
    throw new AppError(
      502,
      'PRICE_PROVIDER_ERROR',
      `eBay-Preisabfrage fehlgeschlagen (HTTP ${response.status}).`,
    );
  }

  const parsed = searchResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new AppError(
      502,
      'PRICE_PROVIDER_ERROR',
      'eBay lieferte eine unerwartete Antwort. Bitte später erneut versuchen.',
    );
  }

  const cutoff = Date.now() - windowDays * 86_400_000;
  let removedNoise = 0;
  const samples: PriceSample[] = [];

  for (const sale of parsed.data.itemSales) {
    if (!sale.lastSoldPrice || !sale.lastSoldDate) continue;
    if (sale.lastSoldPrice.currency !== 'EUR') continue;
    if (Date.parse(sale.lastSoldDate) < cutoff) continue;
    if (NOISE_PATTERN.test(sale.title)) {
      removedNoise += 1;
      continue;
    }

    const price = toNumber(sale.lastSoldPrice.value);
    if (!Number.isFinite(price) || price <= 0) continue;

    samples.push({
      id: sale.itemId ?? `${sale.title}-${sale.lastSoldDate}`,
      title: sale.title,
      price: roundMoney(price),
      soldAt: sale.lastSoldDate,
      condition: sale.condition ?? 'Unbekannt',
      grading: gradingFromTitle(sale.title),
      url: sale.itemWebUrl,
    });
  }

  return { samples, removedNoise, total: parsed.data.total ?? samples.length };
}

export async function buildEbayPriceReport(
  card: CardIdentity,
  windowDays: PriceWindow,
): Promise<PriceReport> {
  const query = buildSearchQuery(card);
  const { samples: rawSamples, removedNoise } = await fetchSales(card, windowDays);
  const bounds = computeOutlierBounds(rawSamples.map((sample) => sample.price));
  const samples = bounds
    ? rawSamples.filter((sample) => sample.price >= bounds.lower && sample.price <= bounds.upper)
    : rawSamples;
  const removedOutliers = rawSamples.length - samples.length;
  const stats = calculatePriceStats(samples.map((sample) => sample.price));

  const groups = new Map<string, number[]>();
  for (const sample of samples) {
    const label = sample.grading;
    groups.set(label, [...(groups.get(label) ?? []), sample.price]);
  }

  const byCondition: ConditionBucket[] = [...groups.entries()]
    .map(([label, prices]) => ({
      label,
      count: prices.length,
      median: roundMoney(median(prices)),
    }))
    .sort((a, b) => b.count - a.count);

  const warnings: string[] = [];
  if (removedNoise > 0) warnings.push(`${removedNoise} unpassende Angebote ausgeblendet.`);
  if (removedOutliers > 0) warnings.push(`${removedOutliers} Preis-Ausreißer gefiltert.`);
  if (rawSamples.length === 0) warnings.push('Für diese Karte wurden keine passenden Verkäufe gefunden.');

  const sources = [...new Set(samples.map((sample) => sample.url).filter((url): url is string => Boolean(url)))]
    .slice(0, 12)
    .map((url) => ({
      url,
      kind: 'sold' as const,
      title: 'eBay-Verkauf',
    }));

  return {
    cardKey: buildCardKey(card),
    provider: {
      id: 'ebay',
      name: 'eBay Marketplace Insights',
      attributionUrl: buildEbaySearchUrl(query),
      termsUrl: 'https://developer.ebay.com/api-docs/buy/marketplace-insights/overview.html',
    },
    currency: 'EUR',
    windowDays,
    stats,
    byCondition,
    samples: [...samples]
      .sort((a, b) => Date.parse(b.soldAt) - Date.parse(a.soldAt))
      .slice(0, 18),
    sources,
    salesCount: rawSamples.length,
    periodDays: windowDays,
    askingPriceHint: null,
    aiEstimated: false,
    confidence: confidenceForStats(stats),
    fetchedAt: new Date().toISOString(),
    isDemo: false,
    cached: false,
    stale: false,
    ...(warnings.length > 0 ? { warning: warnings.join(' ') } : {}),
    disclaimer:
      'Verkaufte eBay-Artikel der letzten ' +
      `${windowDays} Tage. Preise sind nicht nach Zustand normiert; Grading, Variante und Versand können abweichen.`,
  };
}
