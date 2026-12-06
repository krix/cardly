import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_PRICING_MODEL = 'gemini-3.8-flash';
  process.env.GEMINI_PRICING_STRUCTURED_WITH_TOOLS = 'auto';
  process.env.GEMINI_PRICING_MIN_SALES = '3';
  process.env.PRICE_PROVIDER = 'hybrid';
  process.env.EBAY_CLIENT_ID = 'test-client';
  process.env.EBAY_CLIENT_SECRET = 'test-secret';
});

vi.mock('@server/services/pricing/gemini/client', () => ({
  generateWithGemini: vi.fn(),
}));

vi.mock('@server/services/pricing/ebay', () => ({
  buildEbayPriceReport: vi.fn(),
}));

import type { CardIdentity } from '@shared/schemas/card';
import type { PriceReport } from '@shared/schemas/price';
import { AppError } from '@server/http/errors';
import { generateWithGemini } from '@server/services/pricing/gemini/client';
import { geminiSearchProvider } from '@server/services/pricing/gemini';
import {
  canonicalizeUrl,
  extractGrounding,
  matchSource,
} from '@server/services/pricing/gemini/grounding';
import { buildGeminiPriceReport } from '@server/services/pricing/gemini/report';
import { geminiPriceResponseSchema } from '@server/services/pricing/gemini/schema';

const card: CardIdentity = {
  player: 'Jude Bellingham',
  club: 'Real Madrid',
  manufacturer: 'Topps',
  set: 'Chrome UEFA Club Competitions',
  season: '2024/25',
  cardNumber: '1',
  variant: 'Base',
  language: 'Deutsch',
  conditionEstimate: 8,
  grading: 'Raw',
};

const fiveDaysAgo = new Date(Date.now() - 5 * 86_400_000).toISOString().slice(0, 10);

function usage() {
  return { promptTokens: 100, outputTokens: 50, totalTokens: 150, searchQueries: 1 };
}

function evidenceFor(urls: string[]) {
  return {
    webSearchQueries: ['Bellingham Topps Chrome 1 sold'],
    groundingChunks: urls.map((url) => ({ web: { uri: url, title: 'eBay Verkauf' } })),
  };
}

function responsePayload(urls: string[], prices = [100, 120, 110]) {
  return {
    currency: 'EUR',
    median: 999,
    average: 999,
    min: 1,
    max: 9999,
    salesCount: 99,
    periodDays: 90,
    confidence: 'high',
    askingPriceHint: 180,
    sales: urls.map((url, index) => ({
      price: prices[index] ?? 100,
      date: fiveDaysAgo,
      condition: 'Raw',
      url,
    })),
    notes: 'Drei belegte Verkäufe.',
  };
}

function parsedResponse(urls: string[], prices = [100, 120, 110]) {
  return geminiPriceResponseSchema.parse(responsePayload(urls, prices));
}

function miniReport(providerId: string, salesCount: number): PriceReport {
  return {
    cardKey: 'card-key',
    provider: {
      id: providerId,
      name: providerId,
      attributionUrl: 'https://example.com',
    },
    currency: 'EUR',
    windowDays: 90,
    stats: null,
    byCondition: [],
    samples: [],
    sources: [],
    confidence: 'unknown',
    salesCount,
    periodDays: 90,
    askingPriceHint: null,
    aiEstimated: false,
    fetchedAt: new Date().toISOString(),
    isDemo: false,
    cached: false,
    stale: false,
    disclaimer: 'test',
  };
}

beforeEach(() => {
  vi.mocked(generateWithGemini).mockReset();
});

describe('geminiPriceResponseSchema', () => {
  it('accepts a valid EUR response and normalizes lowercase currency', () => {
    const parsed = geminiPriceResponseSchema.parse({
      ...responsePayload(['https://www.ebay.de/itm/1'], [100]),
      currency: 'eur',
    });
    expect(parsed.currency).toBe('EUR');
    expect(parsed.sales).toHaveLength(1);
  });

  it('rejects non-EUR currency and unknown confidence values', () => {
    expect(
      geminiPriceResponseSchema.safeParse({
        ...responsePayload(['https://www.ebay.de/itm/1'], [100]),
        currency: 'USD',
      }).success,
    ).toBe(false);

    expect(
      geminiPriceResponseSchema.safeParse({
        ...responsePayload(['https://www.ebay.de/itm/1'], [100]),
        confidence: 'certain',
      }).success,
    ).toBe(false);
  });
});

describe('grounding', () => {
  it('canonicalizes tracking parameters and fragments', () => {
    expect(canonicalizeUrl('https://www.ebay.de/itm/123?hash=abc&utm_source=news#top')).toBe(
      'https://ebay.de/itm/123',
    );
  });

  it('extracts sources from groundingChunks and url_citation annotations', () => {
    const evidence = extractGrounding({
      ...evidenceFor(['https://www.ebay.de/itm/123?hash=abc']),
      steps: [
        {
          type: 'model_output',
          content: [
            {
              annotations: [
                {
                  type: 'url_citation',
                  url: 'https://www.cardmarket.com/de/Football/Cards/Test',
                  title: 'Cardmarket',
                },
              ],
            },
          ],
        },
      ],
    });

    expect(evidence.sources).toHaveLength(2);
    expect(evidence.queries).toEqual(['Bellingham Topps Chrome 1 sold']);
    expect(matchSource('https://www.ebay.de/itm/123', evidence.sources)?.title).toBe('eBay Verkauf');
  });

  it('does not match an unrelated host', () => {
    const evidence = extractGrounding(evidenceFor(['https://www.ebay.de/itm/123']));
    expect(matchSource('https://example.com/itm/123', evidence.sources)).toBeNull();
  });

  it('does not treat the same host and path with a different query as the same sale', () => {
    const evidence = extractGrounding(evidenceFor(['https://shop.example/product?id=1']));
    expect(matchSource('https://shop.example/product?id=2', evidence.sources)).toBeNull();
    expect(matchSource('https://shop.example/product?id=1&utm_source=x', evidence.sources)).not.toBeNull();
  });
});

describe('buildGeminiPriceReport', () => {
  it('recomputes statistics from verified sales and ignores model medians', () => {
    const urls = ['https://www.ebay.de/itm/1', 'https://www.ebay.de/itm/2', 'https://www.ebay.de/itm/3'];
    const evidence = extractGrounding(evidenceFor(urls));
    const report = buildGeminiPriceReport({
      card,
      windowDays: 90,
      parsed: parsedResponse(urls, [100, 120, 110]),
      evidence,
    });

    expect(report.stats?.median).toBe(110);
    expect(report.stats?.mean).toBe(110);
    expect(report.stats?.min).toBe(100);
    expect(report.stats?.max).toBe(120);
    expect(report.salesCount).toBe(3);
    expect(report.askingPriceHint).toBe(180);
    expect(report.aiEstimated).toBe(true);
    expect(report.sources.filter((source) => source.kind === 'sold')).toHaveLength(3);
  });

  it('returns null price fields with low confidence below the minimum', () => {
    const urls = ['https://www.ebay.de/itm/1', 'https://www.ebay.de/itm/2'];
    const report = buildGeminiPriceReport({
      card,
      windowDays: 90,
      parsed: parsedResponse(urls, [100, 120]),
      evidence: extractGrounding(evidenceFor(urls)),
    });

    expect(report.stats).toBeNull();
    expect(report.confidence).toBe('low');
    expect(report.salesCount).toBe(2);
    expect(report.warning).toContain('Zu wenige belegte Verkäufe');
  });

  it('discards sales without a matching grounding source', () => {
    const report = buildGeminiPriceReport({
      card,
      windowDays: 90,
      parsed: parsedResponse(['https://www.ebay.de/itm/1', 'https://fake.example/item']),
      evidence: extractGrounding(evidenceFor(['https://www.ebay.de/itm/1'])),
    });

    expect(report.salesCount).toBe(1);
    expect(report.stats).toBeNull();
    expect(report.confidence).toBe('low');
    expect(report.warning).toContain('ohne belegbare Quelle');
  });

  it('discards sales outside the selected window', () => {
    const url = 'https://www.ebay.de/itm/1';
    const payload = responsePayload([url], [100]);
    payload.sales[0]!.date = '2020-01-01';

    const report = buildGeminiPriceReport({
      card,
      windowDays: 90,
      parsed: geminiPriceResponseSchema.parse(payload),
      evidence: extractGrounding(evidenceFor([url])),
    });

    expect(report.salesCount).toBe(0);
    expect(report.stats).toBeNull();
    expect(report.warning).toContain('ohne gültiges Datum');
  });

  it('discards graded sales when the scanned card is raw', () => {
    const urls = ['https://www.ebay.de/itm/1', 'https://www.ebay.de/itm/2', 'https://www.ebay.de/itm/3'];
    const payload = responsePayload(urls, [100, 120, 110]);
    payload.sales[2]!.condition = 'PSA 10';

    const report = buildGeminiPriceReport({
      card,
      windowDays: 90,
      parsed: geminiPriceResponseSchema.parse(payload),
      evidence: extractGrounding(evidenceFor(urls)),
    });

    expect(report.salesCount).toBe(2);
    expect(report.warning).toContain('abweichendem Grading');
  });

  it('discards raw sales when the scanned card is graded', () => {
    const urls = ['https://www.ebay.de/itm/1', 'https://www.ebay.de/itm/2', 'https://www.ebay.de/itm/3'];
    const payload = responsePayload(urls, [100, 120, 110]);
    payload.sales[0]!.condition = 'Raw Near Mint';
    payload.sales[1]!.condition = 'PSA 9';
    payload.sales[2]!.condition = 'PSA 10';

    const report = buildGeminiPriceReport({
      card: { ...card, grading: 'PSA 10' },
      windowDays: 90,
      parsed: geminiPriceResponseSchema.parse(payload),
      evidence: extractGrounding(evidenceFor(urls)),
    });

    expect(report.salesCount).toBe(1);
    expect(report.stats).toBeNull();
    expect(report.warning).toContain('abweichendem Grading');
  });

  it('deduplicates repeated source URLs', () => {
    const url = 'https://www.ebay.de/itm/1';
    const report = buildGeminiPriceReport({
      card,
      windowDays: 90,
      parsed: parsedResponse([url, url, url], [100, 105, 110]),
      evidence: extractGrounding(evidenceFor([url])),
    });

    expect(report.salesCount).toBe(1);
    expect(report.warning).toContain('doppelt');
  });

  it('keeps the model confidence only as a conservative downgrade', () => {    const urls = ['https://www.ebay.de/itm/1', 'https://www.ebay.de/itm/2', 'https://www.ebay.de/itm/3'];
    const payload = responsePayload(urls, [100, 120, 110]);
    payload.confidence = 'low';

    const report = buildGeminiPriceReport({
      card,
      windowDays: 90,
      parsed: geminiPriceResponseSchema.parse(payload),
      evidence: extractGrounding(evidenceFor(urls)),
    });

    expect(report.confidence).toBe('low');
  });
});

describe('GeminiSearchProvider', () => {
  it('uses combined structured output with grounding', async () => {
    const urls = ['https://www.ebay.de/itm/1', 'https://www.ebay.de/itm/2', 'https://www.ebay.de/itm/3'];
    vi.mocked(generateWithGemini).mockResolvedValue({
      text: JSON.stringify(responsePayload(urls)),
      groundingMetadata: evidenceFor(urls),
      usage: usage(),
    });

    const report = await geminiSearchProvider.getPrice(card, { windowDays: 90 });

    expect(generateWithGemini).toHaveBeenCalledTimes(1);
    expect(vi.mocked(generateWithGemini).mock.calls[0]?.[0].useSearch).toBe(true);
    expect(report.provider.id).toBe('gemini');
    expect(report.salesCount).toBe(3);
    expect(report.stats?.median).toBe(110);
  });

  it('falls back to two-stage search + extraction when combined output is rejected', async () => {
    const urls = ['https://www.ebay.de/itm/1', 'https://www.ebay.de/itm/2', 'https://www.ebay.de/itm/3'];
    vi.mocked(generateWithGemini)
      .mockRejectedValueOnce(
        new AppError(502, 'PRICE_PROVIDER_ERROR', 'invalid', { reason: 'INVALID_ARGUMENT' }),
      )
      .mockResolvedValueOnce({
        text: 'Verkauf 1: 100 EUR, Raw, ' + urls[0] + ` (${fiveDaysAgo})`,
        groundingMetadata: evidenceFor(urls),
        usage: usage(),
      })
      .mockResolvedValueOnce({
        text: JSON.stringify(responsePayload(urls)),
        groundingMetadata: null,
        usage: usage(),
      });

    const report = await geminiSearchProvider.getPrice(card, { windowDays: 90 });

    expect(generateWithGemini).toHaveBeenCalledTimes(3);
    expect(vi.mocked(generateWithGemini).mock.calls[1]?.[0].useSearch).toBe(true);
    expect(vi.mocked(generateWithGemini).mock.calls[2]?.[0].useSearch).toBe(false);
    expect(report.salesCount).toBe(3);
  });
});

describe('getPriceReport hybrid orchestration', () => {
  it('falls back to Gemini when eBay has too few verified sales', async () => {
    const { getPriceReport } = await import('@server/services/pricing');
    const { buildEbayPriceReport } = await import('@server/services/pricing/ebay');
    const { priceCache } = await import('@server/services/pricing/cache');

    priceCache.clear();
    const urls = ['https://www.ebay.de/itm/1', 'https://www.ebay.de/itm/2', 'https://www.ebay.de/itm/3'];

    vi.mocked(buildEbayPriceReport).mockResolvedValue(miniReport('ebay', 1));
    vi.mocked(generateWithGemini).mockResolvedValue({
      text: JSON.stringify(responsePayload(urls)),
      groundingMetadata: evidenceFor(urls),
      usage: usage(),
    });

    const report = await getPriceReport(card, 90);

    expect(buildEbayPriceReport).toHaveBeenCalledTimes(1);
    expect(generateWithGemini).toHaveBeenCalledTimes(1);
    expect(report.provider.id).toBe('gemini');
  });

  it('keeps the eBay result when Gemini fails', async () => {
    const { getPriceReport } = await import('@server/services/pricing');
    const { buildEbayPriceReport } = await import('@server/services/pricing/ebay');
    const { priceCache } = await import('@server/services/pricing/cache');

    priceCache.clear();
    vi.mocked(buildEbayPriceReport).mockResolvedValue(miniReport('ebay', 1));
    vi.mocked(generateWithGemini).mockRejectedValue(
      new AppError(504, 'PRICE_TIMEOUT', 'timeout'),
    );

    const report = await getPriceReport(card, 90);

    expect(report.provider.id).toBe('ebay');
    expect(report.salesCount).toBe(1);
  });
});
