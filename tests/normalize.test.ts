import { describe, expect, it } from 'vitest';
import type { CardIdentity } from '@shared/schemas/card';
import {
  buildCacheKey,
  buildCardKey,
  buildEbaySearchUrl,
  buildSearchQuery,
  compactText,
  conditionLabel,
  isUsefulValue,
  normalizeText,
} from '@shared/pricing/normalize';

const baseCard: CardIdentity = {
  player: 'Luka Modrić',
  club: 'Real Madrid',
  manufacturer: 'Topps',
  set: 'Chrome UEFA',
  season: '2024/25',
  cardNumber: '42',
  variant: 'Base',
  language: 'Deutsch',
  conditionEstimate: 8,
  grading: 'Raw',
};

describe('normalizeText', () => {
  it('lowercases and strips accents', () => {
    expect(normalizeText('Luka Modrić')).toBe('luka modric');
    expect(normalizeText('Müller')).toBe('muller');
  });

  it('turns ampersands and punctuation into spaces', () => {
    expect(normalizeText('Panini & Topps / Chrome')).toBe('panini und topps chrome');
    expect(normalizeText('  FC   Bayern  ')).toBe('fc bayern');
  });
});

describe('compactText', () => {
  it('joins words with hyphens', () => {
    expect(compactText('Real Madrid')).toBe('real-madrid');
  });
});

describe('buildCardKey', () => {
  it('is stable across cosmetic differences', () => {
    const first = buildCardKey(baseCard);
    const second = buildCardKey({
      ...baseCard,
      player: '  LUKA   MODRIC ',
      set: 'Chrome  UEFA',
    });
    expect(first).toBe(second);
  });

  it('ignores grading and condition so re-valuations merge', () => {
    const updated = { ...baseCard, grading: 'PSA 10' as const, conditionEstimate: 10 };
    expect(buildCardKey(updated)).toBe(buildCardKey(baseCard));
  });

  it('changes when the card number changes', () => {
    expect(buildCardKey({ ...baseCard, cardNumber: '43' })).not.toBe(buildCardKey(baseCard));
  });
});

describe('buildCacheKey', () => {
  it('includes provider, window, grading and rounded condition', () => {
    const key = buildCacheKey(buildCardKey(baseCard), 90, { ...baseCard, conditionEstimate: 8.4 }, 'demo');
    expect(key).toContain('demo|');
    expect(key).toContain('|w90|');
    expect(key).toContain('|raw|c8');
  });

  it('differs between windows', () => {
    const cardKey = buildCardKey(baseCard);
    expect(buildCacheKey(cardKey, 30, baseCard, 'demo')).not.toBe(
      buildCacheKey(cardKey, 90, baseCard, 'demo'),
    );
  });
});

describe('buildSearchQuery', () => {
  it('omits unknown placeholders and duplicates', () => {
    const query = buildSearchQuery({
      ...baseCard,
      club: 'Unbekannt',
      cardNumber: 'unbekannt',
      season: '2024/25',
      set: '2024/25',
    });
    expect(query).not.toMatch(/unbekannt/i);
    expect(query.split(' ').filter((part) => part === '2024/25')).toHaveLength(1);
  });
});

describe('buildEbaySearchUrl', () => {
  it('requests sold listings sorted by most recent', () => {
    const url = new URL(buildEbaySearchUrl('Luka Modric Topps Chrome'));
    expect(url.host).toBe('www.ebay.de');
    expect(url.searchParams.get('LH_Sold')).toBe('1');
    expect(url.searchParams.get('LH_Complete')).toBe('1');
    expect(url.searchParams.get('_nkw')).toBe('Luka Modric Topps Chrome');
  });
});

describe('conditionLabel', () => {
  it('uses the grading when graded', () => {
    expect(conditionLabel({ grading: 'PSA 10', conditionEstimate: 9 })).toBe('PSA 10');
  });

  it('formats raw condition', () => {
    expect(conditionLabel({ grading: 'Raw', conditionEstimate: 7.5 })).toBe('Raw 7.5/10');
  });
});

describe('isUsefulValue', () => {
  it('rejects placeholders', () => {
    for (const value of ['', 'Unbekannt', 'unknown', 'n/a', '-', null, undefined]) {
      expect(isUsefulValue(value)).toBe(false);
    }
  });

  it('accepts real values', () => {
    expect(isUsefulValue('Topps')).toBe(true);
    expect(isUsefulValue('189')).toBe(true);
  });
});
