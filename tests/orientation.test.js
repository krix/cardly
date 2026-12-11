import { describe, it, expect } from 'vitest';
import { textQuality } from '../src/lib/scan/ocr.js';
import { betterReading } from '../src/lib/scan/recognize.js';

const w = (text, confidence) => ({ text, confidence });

describe('textQuality', () => {
  it('rates readable words higher than upside-down garbage', () => {
    const upright = textQuality([w('HARRY', 91), w('KANE', 88), w('Bayern', 80), w('LE4', 70)]);
    const upsideDown = textQuality([w('ʞ', 30), w('3NV', 41), w('xvll', 55), w('—', 20)]);
    expect(upright).toBeGreaterThan(upsideDown);
    expect(upsideDown).toBe(0);
  });
});

describe('betterReading', () => {
  const r = (score, quality, rotated) => ({ ranked: score ? [{ score }] : [], quality, rotated });
  it('prefers a catalog match', () => {
    expect(betterReading(r(0, 50, false), r(9, 5, true)).rotated).toBe(true);
    expect(betterReading(r(9, 5, false), r(0, 50, true)).rotated).toBe(false);
  });
  it('falls back to text quality without a match', () => {
    expect(betterReading(r(0, 3, false), r(0, 20, true)).rotated).toBe(true);
    expect(betterReading(r(0, 20, false), r(0, 3, true)).rotated).toBe(false);
  });
});
