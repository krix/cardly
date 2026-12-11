import { liveQuery } from 'dexie';
import { db } from './db.js';

/** Live map cardId -> item, updates whenever the collection changes. */
export const ownedItems = liveQuery(async () => {
  const rows = await db.items.toArray();
  return new Map(rows.map((r) => [r.cardId, r]));
});
