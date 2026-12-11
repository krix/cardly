/**
 * Static card catalog served from /catalog (see docs/catalog-format.md).
 *
 * index.json  lists all sets and the rarity tiers incl. value estimates.
 * sets/*.json one file per set (season/series) with its checklist.
 */
const base = import.meta.env.BASE_URL + 'catalog/';
// GitHub Pages sends max-age=600: revalidate so a new catalog shows up right after a deployment.

let indexPromise;
const setCache = new Map();

export function cardId(setId, number) {
  return `${setId}:${number}`;
}

export function loadIndex() {
  indexPromise ??= fetch(base + 'index.json', { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error('Katalog konnte nicht geladen werden.');
    return r.json();
  });
  return indexPromise;
}

export async function loadSet(setId) {
  if (!setCache.has(setId)) {
    const promise = (async () => {
      const index = await loadIndex();
      const meta = index.sets.find((s) => s.id === setId);
      if (!meta) throw new Error(`Set ${setId} nicht im Katalog.`);
      const r = await fetch(base + meta.file, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`Set ${setId} konnte nicht geladen werden.`);
      const set = await r.json();
      const rarities = { ...index.rarities, ...(set.rarities ?? {}) };
      const cards = set.cards.map((c, i) => ({
        ...c,
        id: cardId(set.id, c.number),
        setId: set.id,
        order: i,
        image: c.image ? base + c.image : null
      }));
      return { ...meta, ...set, rarities, cards };
    })();
    promise.catch(() => setCache.delete(setId));
    setCache.set(setId, promise);
  }
  return setCache.get(setId);
}

export async function loadAllSets() {
  const index = await loadIndex();
  return Promise.all(index.sets.map((s) => loadSet(s.id)));
}
