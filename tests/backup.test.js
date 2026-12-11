import { describe, it, expect, beforeEach } from 'vitest';
import { db, changeCount, setSetting, updateItem } from '../src/lib/db.js';
import { createBackup, restoreBackup, validateBackup } from '../src/lib/backup.js';

beforeEach(async () => {
  await db.items.clear();
  await db.settings.clear();
});

describe('collection', () => {
  it('counts up and removes at zero', async () => {
    expect(await changeCount('demo:1', 'demo', 1)).toBe(1);
    expect(await changeCount('demo:1', 'demo', 1)).toBe(2);
    expect(await changeCount('demo:1', 'demo', -2)).toBe(0);
    expect(await db.items.get('demo:1')).toBeUndefined();
  });

  it('keeps a row with a manual price at zero count', async () => {
    await changeCount('demo:2', 'demo', 1);
    await updateItem('demo:2', 'demo', { manualPrice: 3.5 });
    await changeCount('demo:2', 'demo', -1);
    expect(await db.items.get('demo:2')).toMatchObject({ count: 0, manualPrice: 3.5 });
  });
});

describe('backup', () => {
  it('round-trips and never exports the API key', async () => {
    await changeCount('demo:1', 'demo', 3);
    await setSetting('geminiApiKey', 'secret');
    await setSetting('theme', 'dark');
    const backup = await createBackup();
    expect(JSON.stringify(backup)).not.toContain('secret');

    await db.items.clear();
    await changeCount('demo:5', 'demo', 1);
    await restoreBackup(backup, 'merge');
    expect((await db.items.get('demo:1')).count).toBe(3);
    expect(await db.items.get('demo:5')).toBeDefined();

    await restoreBackup(backup, 'replace');
    expect(await db.items.get('demo:5')).toBeUndefined();
    expect((await db.settings.get('geminiApiKey')).value).toBe('secret');
  });

  it('rejects foreign files', () => {
    expect(() => validateBackup({ foo: 1 })).toThrow();
    expect(() => validateBackup({ format: 'cardly-backup', version: 99, items: [] })).toThrow();
  });
});
