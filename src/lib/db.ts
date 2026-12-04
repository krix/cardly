import Dexie, { type Table } from 'dexie';
import type { CardIdentity } from '@shared/schemas/card';
import type { LastPrice } from '@shared/schemas/card';
import type { PriceReport } from '@shared/schemas/price';
import { buildCardKey } from '@shared/pricing/normalize';

export interface StoredCard {
  id: string;
  cardKey: string;
  identity: CardIdentity;
  imageBlob: Blob;
  imageWidth: number;
  imageHeight: number;
  createdAt: string;
  updatedAt: string;
  notes: string;
  lastPrice?: LastPrice;
}

export interface StoredSnapshot {
  id: string;
  cardId: string;
  createdAt: string;
  report: PriceReport;
}

export class CardlyDatabase extends Dexie {
  cards!: Table<StoredCard, string>;
  snapshots!: Table<StoredSnapshot, string>;

  constructor() {
    super('cardly');
    this.version(1).stores({
      cards: 'id, cardKey, createdAt, updatedAt',
      snapshots: 'id, cardId, createdAt',
    });
  }
}

export const db = new CardlyDatabase();

interface SaveScannedCardInput {
  identity: CardIdentity;
  imageBlob: Blob;
  imageWidth: number;
  imageHeight: number;
  existingId?: string;
}

export async function saveScannedCard(input: SaveScannedCardInput): Promise<StoredCard> {
  const now = new Date().toISOString();
  const cardKey = buildCardKey(input.identity);

  if (input.existingId) {
    const existing = await db.cards.get(input.existingId);
    if (existing) {
      const updated: StoredCard = {
        ...existing,
        cardKey,
        identity: input.identity,
        imageBlob: input.imageBlob,
        imageWidth: input.imageWidth,
        imageHeight: input.imageHeight,
        updatedAt: now,
      };
      await db.cards.put(updated);
      return updated;
    }
  }

  const card: StoredCard = {
    id: crypto.randomUUID(),
    cardKey,
    identity: input.identity,
    imageBlob: input.imageBlob,
    imageWidth: input.imageWidth,
    imageHeight: input.imageHeight,
    createdAt: now,
    updatedAt: now,
    notes: '',
  };

  await db.cards.add(card);
  return card;
}

export function findCardByKey(cardKey: string): Promise<StoredCard | undefined> {
  return db.cards.where('cardKey').equals(cardKey).first();
}

export async function savePriceSnapshot(cardId: string, report: PriceReport): Promise<void> {
  const createdAt = new Date().toISOString();
  const snapshot: StoredSnapshot = {
    id: crypto.randomUUID(),
    cardId,
    createdAt,
    report,
  };

  await db.transaction('rw', db.cards, db.snapshots, async () => {
    await db.snapshots.add(snapshot);
    if (report.stats) {
      const lastPrice: LastPrice = {
        median: report.stats.median,
        currency: report.currency,
        providerName: report.provider.name,
        fetchedAt: report.fetchedAt,
        count: report.stats.count,
        confidence: report.confidence,
        isDemo: report.isDemo,
      };
      await db.cards.update(cardId, {
        lastPrice,
        updatedAt: createdAt,
      });
    }
  });
}

export async function deleteCard(cardId: string): Promise<void> {
  await db.transaction('rw', db.cards, db.snapshots, async () => {
    await db.snapshots.where('cardId').equals(cardId).delete();
    await db.cards.delete(cardId);
  });
}

export async function deleteAllData(): Promise<void> {
  await db.transaction('rw', db.cards, db.snapshots, async () => {
    await db.snapshots.clear();
    await db.cards.clear();
  });
}

export function getSnapshotsForCard(cardId: string): Promise<StoredSnapshot[]> {
  return db.snapshots.where('cardId').equals(cardId).sortBy('createdAt');
}
