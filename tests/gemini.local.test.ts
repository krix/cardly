import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardIdentity } from '@shared/schemas/card';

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
const urls = ['https://www.ebay.de/itm/1', 'https://www.ebay.de/itm/2', 'https://www.ebay.de/itm/3'];

function responsePayload() {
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
      price: [100, 120, 110][index],
      date: fiveDaysAgo,
      condition: 'Raw',
      url,
    })),
    notes: 'Drei belegte Verkäufe.',
  };
}

function groundingMetadata() {
  return {
    webSearchQueries: ['Bellingham Topps Chrome 1 sold'],
    groundingChunks: urls.map((url) => ({ web: { uri: url, title: 'eBay Verkauf' } })),
  };
}

function geminiBody(text: string) {
  return {
    candidates: [
      {
        content: { parts: [{ text }] },
        groundingMetadata: groundingMetadata(),
      },
    ],
    usageMetadata: { totalTokenCount: 150 },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function loadModule() {
  return import('@/lib/localPricing');
}

describe('local Gemini pricing', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('runs combined structured output with Google Search in the browser', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(geminiBody(JSON.stringify(responsePayload()))));
    vi.stubGlobal('fetch', fetchMock);

    const { fetchPriceWithGemini } = await loadModule();
    const report = await fetchPriceWithGemini(card, 90, 'test-key', 'gemini-3.8-flash');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const request = fetchMock.mock.calls[0]!;
    expect(String(request[0])).toContain('gemini-3.8-flash:generateContent');
    expect((request[1] as RequestInit).headers).toMatchObject({ 'x-goog-api-key': 'test-key' });

    const body = JSON.parse((request[1] as RequestInit).body as string);
    expect(body.tools).toEqual([{ googleSearch: {} }]);
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.responseSchema.type).toBe('OBJECT');

    expect(report.provider.id).toBe('gemini');
    expect(report.isDemo).toBe(false);
    expect(report.salesCount).toBe(3);
    expect(report.stats?.median).toBe(110);
    expect(report.sources.filter((source) => source.kind === 'sold')).toHaveLength(3);
  });

  it('uses two-stage search and extraction for older models', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(geminiBody(`Verkauf 1: 100 EUR, Raw, ${urls[0]} (${fiveDaysAgo})`)),
      )
      .mockResolvedValueOnce(jsonResponse(geminiBody(JSON.stringify(responsePayload()))));
    vi.stubGlobal('fetch', fetchMock);

    const { fetchPriceWithGemini } = await loadModule();
    const report = await fetchPriceWithGemini(card, 90, 'test-key', 'gemini-2.5-flash');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const searchBody = JSON.parse((fetchMock.mock.calls[0]![1] as RequestInit).body as string);
    const extractionBody = JSON.parse((fetchMock.mock.calls[1]![1] as RequestInit).body as string);

    expect(searchBody.tools).toEqual([{ googleSearch: {} }]);
    expect(searchBody.generationConfig?.responseSchema).toBeUndefined();
    expect(extractionBody.tools).toBeUndefined();
    expect(extractionBody.generationConfig.responseSchema.type).toBe('OBJECT');

    expect(report.salesCount).toBe(3);
    expect(report.stats?.median).toBe(110);
  });

  it('caches a report in localStorage for 24 hours', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(geminiBody(JSON.stringify(responsePayload()))));
    vi.stubGlobal('fetch', fetchMock);

    const { fetchPriceWithGemini } = await loadModule();
    const first = await fetchPriceWithGemini(card, 90, 'test-key', 'gemini-3.8-flash');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first.cached).toBe(false);

    const second = await fetchPriceWithGemini(card, 90, 'test-key', 'gemini-3.8-flash');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second.cached).toBe(true);
    expect(second.stats?.median).toBe(110);
  });

  it('rejects an empty key before calling Google', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { fetchPriceWithGemini } = await loadModule();

    await expect(fetchPriceWithGemini(card, 90, '   ', 'gemini-3.8-flash')).rejects.toMatchObject({
      code: 'PRICE_KEY_MISSING',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps a quota error to PRICE_QUOTA', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: { status: 'RESOURCE_EXHAUSTED' } }, 429));
    vi.stubGlobal('fetch', fetchMock);

    const { fetchPriceWithGemini } = await loadModule();

    await expect(
      fetchPriceWithGemini(card, 90, 'test-key', 'gemini-3.8-flash'),
    ).rejects.toMatchObject({ code: 'PRICE_QUOTA' });
  }, 20_000);
});
