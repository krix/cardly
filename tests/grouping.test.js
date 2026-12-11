import { describe, it, expect } from 'vitest';
import { enrich, groupCards, summarize } from '../src/lib/grouping.js';
import { estimateValue } from '../src/lib/value.js';

const rarities = { common: { label: 'Basis', estimate: 0.1 }, rare: { label: 'LE', estimate: 2 } };
const set = {
  name: 'Demo',
  rarities,
  cards: [
    { id: 'd:1', number: '1', name: 'B', club: 'X', rarity: 'common', order: 0 },
    { id: 'd:2', number: '2', name: 'A', club: 'Y', rarity: 'rare', order: 1 },
    { id: 'd:3', number: '3', name: 'C', club: 'X', rarity: 'rare', estimate: 5, order: 2 }
  ]
};

describe('value', () => {
  it('prefers manual price, then card estimate, then rarity', () => {
    expect(estimateValue(set.cards[0], rarities, { manualPrice: 1 })).toEqual({ value: 1, source: 'manual' });
    expect(estimateValue(set.cards[2], rarities).value).toBe(5);
    expect(estimateValue(set.cards[1], rarities).value).toBe(2);
  });
});

describe('grouping', () => {
  const owned = new Map([['d:1', { count: 2 }], ['d:3', { count: 1, manualPrice: 7 }]]);
  const cards = enrich([set], owned);

  it('groups owned cards by club', () => {
    const groups = groupCards(cards, { group: 'club', sort: 'number', filter: 'owned' });
    expect(groups.map((g) => g.name)).toEqual(['X']);
    expect(groups[0].cards.map((c) => c.number)).toEqual(['1', '3']);
  });

  it('lists missing cards and summarizes', () => {
    expect(groupCards(cards, { group: 'set', sort: 'name', filter: 'missing' })[0].cards[0].id).toBe('d:2');
    expect(summarize(cards)).toEqual({ unique: 2, total: 3, doubles: 1, value: 7.2 });
  });
});
