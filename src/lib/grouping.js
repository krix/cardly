import { estimateValue } from './value.js';

export const GROUPS = {
  set: { label: 'Set', key: (c) => c.setName },
  club: { label: 'Verein', key: (c) => c.club || 'Ohne Verein' },
  type: { label: 'Kartentyp', key: (c) => c.type || 'Ohne Typ' },
  rarity: { label: 'Seltenheit', key: (c) => c.rarities[c.rarity]?.label ?? c.rarity }
};

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

export const SORTS = {
  number: { label: 'Nummer', cmp: (a, b) => a.order - b.order || collator.compare(a.number, b.number) },
  name: { label: 'Name', cmp: (a, b) => collator.compare(a.name, b.name) },
  value: { label: 'Wert', cmp: (a, b) => (b.value ?? -1) - (a.value ?? -1) }
};

export const FILTERS = {
  owned: { label: 'Besitze ich', test: (c) => c.count > 0 },
  doubles: { label: 'Doppelte', test: (c) => c.count > 1 },
  missing: { label: 'Fehlen', test: (c) => c.count === 0 }
};

/** Joins catalog cards with owned items and adds count + value. */
export function enrich(sets, owned) {
  return sets.flatMap((set) =>
    set.cards.map((card) => {
      const item = owned?.get(card.id);
      return {
        ...card,
        setName: set.name,
        rarities: set.rarities,
        item,
        count: item?.count ?? 0,
        value: estimateValue(card, set.rarities, item).value
      };
    })
  );
}

export function groupCards(cards, { group, sort, filter }) {
  const filtered = cards.filter(FILTERS[filter].test).sort(SORTS[sort].cmp);
  const groups = new Map();
  for (const c of filtered) {
    const k = GROUPS[group].key(c);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  }
  return [...groups].sort((a, b) => collator.compare(a[0], b[0])).map(([name, cards]) => ({ name, cards }));
}

export function summarize(cards) {
  const owned = cards.filter((c) => c.count > 0);
  return {
    unique: owned.length,
    total: owned.reduce((s, c) => s + c.count, 0),
    doubles: owned.reduce((s, c) => s + Math.max(0, c.count - 1), 0),
    value: owned.reduce((s, c) => s + (c.value ?? 0) * c.count, 0)
  };
}
