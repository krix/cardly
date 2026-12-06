import { beforeEach, describe, expect, it, vi } from 'vitest';

const { generateContent } = vi.hoisted(() => ({
  generateContent: vi.fn(),
}));

vi.hoisted(() => {
  process.env.GEMINI_API_KEY = 'test-key';
});

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

import { generateWithGemini } from '@server/services/pricing/gemini/client';
import { AppError } from '@server/http/errors';

function request(overrides: Partial<Parameters<typeof generateWithGemini>[0]> = {}) {
  return {
    model: 'gemini-3.8-flash',
    systemInstruction: 'system',
    prompt: 'prompt',
    temperature: 0.1,
    useSearch: true,
    timeoutMs: 1_000,
    maxRetries: 0,
    ...overrides,
  };
}

beforeEach(() => {
  generateContent.mockReset();
});

describe('generateWithGemini', () => {
  it('passes Google Search and a response schema to the SDK and reads grounding metadata', async () => {
    generateContent.mockResolvedValue({
      text: '{"ok":true}',
      candidates: [
        {
          groundingMetadata: {
            webSearchQueries: ['karte verkauft'],
            groundingChunks: [{ web: { uri: 'https://www.ebay.de/itm/1', title: 'eBay' } }],
          },
        },
      ],
      usageMetadata: {
        promptTokenCount: 10,
        candidatesTokenCount: 5,
        totalTokenCount: 15,
      },
    });

    const result = await generateWithGemini(
      request({ responseSchema: { type: 'OBJECT' } as never }),
    );

    expect(result.text).toBe('{"ok":true}');
    expect(result.usage).toEqual({
      promptTokens: 10,
      outputTokens: 5,
      totalTokens: 15,
      searchQueries: 1,
    });
    expect(result.groundingMetadata).toMatchObject({
      webSearchQueries: ['karte verkauft'],
    });

    const config = generateContent.mock.calls[0]?.[0].config;
    expect(generateContent.mock.calls[0]?.[0].model).toBe('gemini-3.8-flash');
    expect(config.tools).toEqual([{ googleSearch: {} }]);
    expect(config.responseMimeType).toBe('application/json');
    expect(config.responseSchema).toEqual({ type: 'OBJECT' });
    expect(config.temperature).toBe(0.1);
  });

  it('does not send a search tool for the extraction call', async () => {
    generateContent.mockResolvedValue({
      text: 'text',
      candidates: [{}],
      usageMetadata: {},
    });

    await generateWithGemini(request({ useSearch: false }));

    expect(generateContent.mock.calls[0]?.[0].config.tools).toBeUndefined();
    expect(generateContent.mock.calls[0]?.[0].config.responseMimeType).toBeUndefined();
  });

  it('maps an exhausted quota to PRICE_QUOTA', async () => {
    generateContent.mockRejectedValue(Object.assign(new Error('quota'), { status: 429 }));

    await expect(generateWithGemini(request())).rejects.toMatchObject({
      status: 429,
      code: 'PRICE_QUOTA',
    });
  });

  it('maps rejected credentials to PRICE_ACCESS_DENIED', async () => {
    generateContent.mockRejectedValue(Object.assign(new Error('denied'), { status: 403 }));

    await expect(generateWithGemini(request())).rejects.toBeInstanceOf(AppError);
    await expect(generateWithGemini(request())).rejects.toMatchObject({
      status: 502,
      code: 'PRICE_ACCESS_DENIED',
    });
  });

  it('retries retryable server errors up to maxRetries', async () => {
    generateContent
      .mockRejectedValueOnce(Object.assign(new Error('unavailable'), { status: 503 }))
      .mockResolvedValueOnce({ text: 'ok', candidates: [{}], usageMetadata: {} });

    const result = await generateWithGemini(request({ maxRetries: 1 }));

    expect(result.text).toBe('ok');
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it('rejects an empty response', async () => {
    generateContent.mockResolvedValue({ text: '   ', candidates: [{}], usageMetadata: {} });

    await expect(generateWithGemini(request())).rejects.toMatchObject({
      status: 502,
      code: 'PRICE_PROVIDER_ERROR',
    });
  });
});
