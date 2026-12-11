<script>
  import { downloadBackup, restoreBackup } from '../lib/backup.js';
  import { getSetting, setSetting } from '../lib/db.js';
  import { DEFAULT_GEMINI_MODEL } from '../lib/scan/gemini.js';

  let message = $state('');
  let error = $state('');
  let mode = $state('merge');
  let apiKey = $state('');
  let model = $state('');
  let keySaved = $state(false);
  let storage = $state(null);

  getSetting('geminiApiKey').then((k) => { apiKey = k ?? ''; keySaved = !!k; });
  getSetting('geminiModel').then((m) => (model = m ?? ''));
  navigator.storage?.estimate?.().then((s) => (storage = s));

  async function exportBackup() {
    error = message = '';
    try {
      await downloadBackup();
      message = 'Sicherung erstellt.';
    } catch (e) {
      error = e.message;
    }
  }

  async function importBackup(e) {
    error = message = '';
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    if (mode === 'replace' && !confirm('Die aktuelle Sammlung wird durch die Sicherung ersetzt. Fortfahren?')) return;
    try {
      const data = JSON.parse(await file.text());
      const res = await restoreBackup(data, mode);
      message = `${res.items} Einträge wiederhergestellt.`;
    } catch (err) {
      error = err instanceof SyntaxError ? 'Datei ist kein gültiges JSON.' : err.message;
    }
  }

  async function saveKey() {
    await setSetting('geminiApiKey', apiKey.trim());
    await setSetting('geminiModel', model.trim());
    keySaved = !!apiKey.trim();
    message = keySaved ? 'Schlüssel gespeichert (nur auf diesem Gerät).' : 'Schlüssel entfernt.';
  }

  const mb = (b) => (b / 1024 / 1024).toFixed(1) + ' MB';
</script>

<header><h1>Einstellungen</h1></header>

{#if message}<p class="success">{message}</p>{/if}
{#if error}<p class="error">{error}</p>{/if}

<section class="panel">
  <h2>Sicherung</h2>
  <p class="muted">Die Sammlung liegt nur auf diesem Gerät. Exportiere regelmäßig eine Sicherung.</p>
  <button class="button" onclick={exportBackup}>Sicherung exportieren</button>
  <div class="radio">
    <label><input type="radio" bind:group={mode} value="merge" /> Zusammenführen</label>
    <label><input type="radio" bind:group={mode} value="replace" /> Ersetzen</label>
  </div>
  <label class="button secondary">
    Sicherung importieren
    <input type="file" accept="application/json,.json" onchange={importBackup} hidden />
  </label>
</section>

<section class="panel">
  <h2>Gemini (optional)</h2>
  <p class="muted">
    Beim Scannen erscheint dann der Knopf „Mit Gemini erkennen“ für Karten, die auf dem Gerät nicht sicher
    erkannt werden. Dabei wird nur der Kartenausschnitt an Google geschickt. Der Schlüssel bleibt auf diesem
    Gerät und ist nicht Teil der Sicherung.
  </p>
  <input type="password" autocomplete="off" placeholder="API-Schlüssel" bind:value={apiKey} />
  <label>Modell (leer = {DEFAULT_GEMINI_MODEL})
    <input type="text" autocomplete="off" placeholder={DEFAULT_GEMINI_MODEL} bind:value={model} />
  </label>
  <button class="button secondary" onclick={saveKey}>{keySaved ? 'Aktualisieren' : 'Speichern'}</button>
</section>

<section class="panel">
  <h2>Über</h2>
  <p class="muted">Cardly {__APP_VERSION__}{storage ? ` · Speicher belegt: ${mb(storage.usage)}` : ''}</p>
</section>
