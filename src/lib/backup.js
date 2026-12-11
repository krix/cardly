import { db } from './db.js';

export const BACKUP_FORMAT = 'cardly-backup';
export const BACKUP_VERSION = 1;

/** Settings that must never end up in a backup file. */
const SECRET_SETTINGS = new Set(['geminiApiKey']);

export async function createBackup() {
  const items = await db.items.toArray();
  const settings = (await db.settings.toArray()).filter((s) => !SECRET_SETTINGS.has(s.key));
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    items,
    settings
  };
}

export function validateBackup(data) {
  if (!data || data.format !== BACKUP_FORMAT) throw new Error('Keine Cardly-Sicherung.');
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION) {
    throw new Error('Diese Sicherung stammt aus einer neueren App-Version.');
  }
  if (!Array.isArray(data.items)) throw new Error('Sicherung enthält keine Karten.');
  for (const item of data.items) {
    if (typeof item.cardId !== 'string' || typeof item.setId !== 'string' || typeof item.count !== 'number') {
      throw new Error('Sicherung enthält ungültige Einträge.');
    }
  }
  return data;
}

/**
 * Restore a backup.
 * mode "replace": collection is replaced by the backup.
 * mode "merge":   backup rows win for cards present in both, others are kept.
 */
export async function restoreBackup(data, mode = 'merge') {
  validateBackup(data);
  const settings = (data.settings ?? []).filter((s) => s && typeof s.key === 'string' && !SECRET_SETTINGS.has(s.key));
  await db.transaction('rw', db.items, db.settings, async () => {
    if (mode === 'replace') await db.items.clear();
    await db.items.bulkPut(data.items);
    await db.settings.bulkPut(settings);
  });
  return { items: data.items.length };
}

export function backupFileName(date = new Date()) {
  return `cardly-backup-${date.toISOString().slice(0, 10)}.json`;
}

export async function downloadBackup() {
  const data = await createBackup();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const name = backupFileName();
  const file = new File([blob], name, { type: 'application/json' });
  // On phones the share sheet is the most useful target (Drive, Files, Mail ...).
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Cardly-Sicherung' });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
