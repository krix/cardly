import type { StoredCard, StoredSnapshot } from './db';

export interface SeriesPoint {
  date: string;
  value: number;
}

function isValidNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function latestPerDay(points: SeriesPoint[]): SeriesPoint[] {
  const byDay = new Map<string, SeriesPoint>();
  for (const point of points) {
    byDay.set(point.date.slice(0, 10), point);
  }
  return [...byDay.values()].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

export function buildCardSeries(snapshots: StoredSnapshot[]): SeriesPoint[] {
  return latestPerDay(
    snapshots
      .filter((snapshot) => isValidNumber(snapshot.report.stats?.median))
      .map((snapshot) => ({
        date: snapshot.createdAt,
        value: snapshot.report.stats!.median,
      })),
  );
}

export function buildCollectionSeries(
  cards: StoredCard[],
  snapshots: StoredSnapshot[],
): SeriesPoint[] {
  const activeCards = new Set(cards.map((card) => card.id));
  const sorted = [...snapshots]
    .filter((snapshot) => activeCards.has(snapshot.cardId))
    .filter((snapshot) => isValidNumber(snapshot.report.stats?.median))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  const latest = new Map<string, number>();
  const points: SeriesPoint[] = [];

  for (const snapshot of sorted) {
    latest.set(snapshot.cardId, snapshot.report.stats!.median);
    const total = [...latest.values()].reduce((sum, value) => sum + value, 0);
    points.push({ date: snapshot.createdAt, value: Math.round(total * 100) / 100 });
  }

  return latestPerDay(points);
}

export function seriesChange(points: SeriesPoint[]): { absolute: number; percent: number | null } {
  if (points.length < 2) return { absolute: 0, percent: null };
  const first = points[0]!.value;
  const last = points[points.length - 1]!.value;
  const absolute = last - first;
  return {
    absolute,
    percent: first > 0 ? (absolute / first) * 100 : null,
  };
}
