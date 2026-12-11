import Dexie from 'dexie';

/**
 * Local database. Everything stays on the device; nothing is sent anywhere.
 *
 * items:    one row per catalog card the user owns.
 *           { cardId, setId, count, manualPrice, note, addedAt, updatedAt }
 *           cardId = "<setId>:<number>" (see catalog.js)
 * scans:    raw/cropped scan images for later phases (recognition, references).
 *           { id++, cardId, blob, createdAt }
 * settings: key/value store, e.g. geminiApiKey. Never leaves the device.
 */
export const db = new Dexie('cardly');

db.version(1).stores({
  items: 'cardId, setId, updatedAt',
  scans: '++id, cardId, createdAt',
  settings: 'key'
});

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    /* not supported, ignore */
  }
}

export async function getItem(cardId) {
  return db.items.get(cardId);
}

/** Change the owned count of a card by delta. Removes the row at 0. Returns the new count. */
export async function changeCount(cardId, setId, delta) {
  return db.transaction('rw', db.items, async () => {
    const now = new Date().toISOString();
    const existing = await db.items.get(cardId);
    const count = Math.max(0, (existing?.count ?? 0) + delta);
    if (count === 0) {
      if (existing && existing.manualPrice == null && !existing.note) {
        await db.items.delete(cardId);
      } else if (existing) {
        await db.items.put({ ...existing, count: 0, updatedAt: now });
      }
      return 0;
    }
    await db.items.put({
      manualPrice: null,
      note: '',
      addedAt: now,
      ...existing,
      cardId,
      setId,
      count,
      updatedAt: now
    });
    return count;
  });
}

export async function updateItem(cardId, setId, patch) {
  const now = new Date().toISOString();
  const existing = await db.items.get(cardId);
  await db.items.put({
    count: 0,
    manualPrice: null,
    note: '',
    addedAt: now,
    ...existing,
    ...patch,
    cardId,
    setId,
    updatedAt: now
  });
}

export async function getSetting(key, fallback = null) {
  const row = await db.settings.get(key);
  return row ? row.value : fallback;
}

export async function setSetting(key, value) {
  if (value === null || value === undefined || value === '') {
    await db.settings.delete(key);
  } else {
    await db.settings.put({ key, value });
  }
}

/** Stores the cropped scan of a card (JPEG blob) on the device. */
export async function saveScan(cardId, blob) {
  return db.scans.add({ cardId, blob, createdAt: new Date().toISOString() });
}

/** Most recent own scan of a card, or undefined. */
export async function latestScan(cardId) {
  const rows = await db.scans.where('cardId').equals(cardId).sortBy('createdAt');
  return rows.at(-1);
}
