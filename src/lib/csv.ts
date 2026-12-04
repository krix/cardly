import type { StoredCard } from './db';
import { formatDateTime } from './format';

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function exportCollectionCsv(cards: StoredCard[]): void {
  const header = [
    'Spieler',
    'Verein',
    'Hersteller',
    'Serie',
    'Saison',
    'Kartennummer',
    'Variante',
    'Sprache',
    'Zustand',
    'Grading',
    'Letzter Median',
    'Währung',
    'Verkäufe',
    'Quelle',
    'Abgerufen',
    'Erfasst',
    'Notiz',
  ];

  const rows = cards.map((card) => [
    card.identity.player,
    card.identity.club,
    card.identity.manufacturer,
    card.identity.set,
    card.identity.season,
    card.identity.cardNumber,
    card.identity.variant,
    card.identity.language,
    card.identity.conditionEstimate,
    card.identity.grading,
    card.lastPrice?.median ?? '',
    card.lastPrice?.currency ?? '',
    card.lastPrice?.count ?? '',
    card.lastPrice?.providerName ?? '',
    card.lastPrice?.fetchedAt ? formatDateTime(card.lastPrice.fetchedAt) : '',
    formatDateTime(card.createdAt),
    card.notes,
  ]);

  const csv = [header, ...rows]
    .map((row) => row.map((cell) => csvCell(cell)).join(';'))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `cardly-sammlung-${date}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
