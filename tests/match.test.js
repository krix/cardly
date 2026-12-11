import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { normalize, extractNumbers, rankCandidates, isConfident } from '../src/lib/scan/match.js';

const set = JSON.parse(readFileSync(new URL('../public/catalog/sets/bl-2025-26.json', import.meta.url), 'utf8'));
const cards = set.cards.map((c) => ({ ...c, id: `${set.id}:${c.number}` }));

describe('normalize', () => {
  it('strips accents and special letters', () => {
    expect(normalize('Benjamin Šeško')).toBe('benjamin sesko');
    expect(normalize('Isak Hansen-Aarøen')).toBe('isak hansen aaroen');
    expect(normalize('Pascal Groß')).toBe('pascal gross');
  });
});

describe('extractNumbers', () => {
  it('finds plain and prefixed numbers', () => {
    const n = extractNumbers('LE 4  HARRY KANE\nFE-12 xx 195 U-3');
    expect(n.has('le4')).toBe(true);
    expect(n.has('fe12')).toBe(true);
    expect(n.has('u3')).toBe(true);
    expect(n.has('195')).toBe(true);
  });
});

describe('rankCandidates', () => {
  it('identifies a base card from noisy OCR', () => {
    const r = rankCandidates('FC BAYERN MUNCHEN\nJ0SHUA KlMMlCH\n 152 SERGE GNABRY\nSTURM', cards);
    expect(r[0].card.number).toBe('152');
  });

  it('uses the number to pick between cards of the same player', () => {
    const r = rankCandidates('HARRY KANE  LIMITED EDITION  LE4', cards);
    expect(r[0].card.number).toBe('LE4');
    expect(isConfident(r)).toBe(true);
    const r2 = rankCandidates('418 HARRY KANE CLUB 100', cards);
    expect(r2[0].card.number).toBe('418');
  });

  it('tolerates OCR errors in the surname', () => {
    const r = rankCandidates('Jamal Musia1a 339 STAR SPIELER', cards);
    expect(r[0].card.number).toBe('339');
  });

  it('does not offer a card that only shares the number', () => {
    // A Champions League card: number 63 is Jonathan Burkardt in the Bundesliga set.
    expect(rankCandidates('63\nErling Haaland\nManchester City', cards)).toEqual([]);
  });

  it('accepts a number when club or card type confirm it', () => {
    const r = rankCandidates('63\nEintracht Frankfurt', cards);
    expect(r.map((x) => x.card.number)).toContain('63');
  });

  it('returns nothing for unrelated text', () => {
    expect(rankCandidates('lorem ipsum dolor', cards)).toEqual([]);
  });
});

describe('Limited Edition and insert cards across all sets', () => {
  const index = JSON.parse(readFileSync(new URL('../public/catalog/index.json', import.meta.url), 'utf8'));
  const all = index.sets.flatMap((s) => {
    const data = JSON.parse(readFileSync(new URL(`../public/catalog/${s.file}`, import.meta.url), 'utf8'));
    return data.cards.map((c) => ({ ...c, setId: s.id, id: `${s.id}:${c.number}` }));
  });

  it('normalizes prefixes and leading zeros', () => {
    const n = extractNumbers('AK-07 GLE 3 WLE12');
    expect(n.has('ak7')).toBe(true);
    expect(n.has('gle3')).toBe(true);
    expect(n.has('wle12')).toBe(true);
  });

  it('finds the Haaland Limited Edition (UCC 2025/26) among all Haaland cards', () => {
    const r = rankCandidates('LIMITED EDITION\nERLING HAALAND\nMANCHESTER CITY\nLE1', all);
    expect(r[0].card.id).toBe('ucc-2025-26:LE1');
    expect(isConfident(r)).toBe(true);
  });

  it('keeps the Limited Edition in the list when no number is read', () => {
    const r = rankCandidates('LIMITED EDITION\nERLING HAALAND', all);
    expect(r.map((x) => x.card.id)).toContain('ucc-2025-26:LE1');
  });

  it('finds a Flagship insert with a zero-padded number', () => {
    const r = rankCandidates('ERLING HAALAND\nAK-7', all);
    expect(r[0].card.id).toBe('blf-2026-27:AK-07');
  });
});
