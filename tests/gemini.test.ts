import { describe, expect, it } from 'vitest';
import {
  buildGeminiRequestBody,
  DEFAULT_GEMINI_MODEL,
  parseGeminiVisionResult,
  VisionParseError,
} from '@shared/vision/gemini';

const card = {
  player: 'Jude Bellingham',
  club: 'Real Madrid',
  manufacturer: 'Topps',
  set: 'Chrome',
  season: '2024/25',
  cardNumber: '1',
  variant: 'Base',
  language: 'Deutsch',
  conditionEstimate: 8,
  grading: 'Raw',
};

const fieldConfidence = {
  player: 0.9,
  club: 0.8,
  manufacturer: 0.9,
  set: 0.7,
  season: 0.8,
  cardNumber: 0.6,
  variant: 0.7,
  language: 0.9,
  conditionEstimate: 0.4,
  grading: 0.5,
};

function geminiBody(payload: unknown) {
  return {
    candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
  };
}

describe('buildGeminiRequestBody', () => {
  it('sends the image inline with a structured JSON response config', () => {
    const body = buildGeminiRequestBody('base64-image', 'image/jpeg');

    expect(body.contents[0].parts[0].inlineData).toEqual({
      mimeType: 'image/jpeg',
      data: 'base64-image',
    });
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.responseSchema).toBeTruthy();
    expect(body.systemInstruction.parts[0].text).toContain('Sammelkarten');
  });
});

describe('parseGeminiVisionResult', () => {
  it('maps a valid response to the card schema and provider', () => {
    const result = parseGeminiVisionResult(
      geminiBody({
        isCard: true,
        quality: { blurWarning: false, glareWarning: false, notes: ['scharf'] },
        card,
        confidence: 0.82,
        fieldConfidence,
      }),
      'gemini-2.5-flash',
    );

    expect(result.provider).toBe('gemini');
    expect(result.model).toBe('gemini-2.5-flash');
    expect(result.card?.player).toBe('Jude Bellingham');
    expect(result.quality.notes).toEqual(['scharf']);
  });

  it('accepts JSON wrapped in a markdown code fence', () => {
    const payload = JSON.stringify({
      isCard: true,
      quality: { blurWarning: false, glareWarning: false, notes: [] },
      card,
      confidence: 0.7,
      fieldConfidence,
    });

    const result = parseGeminiVisionResult(
      { candidates: [{ content: { parts: [{ text: `\`\`\`json\n${payload}\n\`\`\`` }] } }] },
      DEFAULT_GEMINI_MODEL,
    );

    expect(result.isCard).toBe(true);
    expect(result.card?.club).toBe('Real Madrid');
  });

  it('returns no card when the model reports isCard=false', () => {
    const result = parseGeminiVisionResult(
      geminiBody({
        isCard: false,
        message: 'Keine Karte sichtbar',
        quality: { blurWarning: true, glareWarning: true, notes: ['unscharf'] },
        card,
        confidence: 0,
        fieldConfidence,
      }),
      DEFAULT_GEMINI_MODEL,
    );

    expect(result.isCard).toBe(false);
    expect(result.card).toBeNull();
    expect(result.message).toBe('Keine Karte sichtbar');
  });

  it('rejects blocked prompts, empty answers, invalid JSON and schema mismatches', () => {
    expect(() =>
      parseGeminiVisionResult({ promptFeedback: { blockReason: 'SAFETY' } }, DEFAULT_GEMINI_MODEL),
    ).toThrowError(VisionParseError);

    expect(() =>
      parseGeminiVisionResult({ candidates: [] }, DEFAULT_GEMINI_MODEL),
    ).toThrowError(VisionParseError);

    expect(() =>
      parseGeminiVisionResult(
        { candidates: [{ content: { parts: [{ text: 'kein json' }] } }] },
        DEFAULT_GEMINI_MODEL,
      ),
    ).toThrowError(VisionParseError);

    expect(() =>
      parseGeminiVisionResult(
        geminiBody({
          isCard: true,
          quality: { blurWarning: false, glareWarning: false, notes: [] },
          card: { ...card, variant: 'Unbekannt' },
          confidence: 0.5,
          fieldConfidence,
        }),
        DEFAULT_GEMINI_MODEL,
      ),
    ).toThrowError(VisionParseError);
  });
});
