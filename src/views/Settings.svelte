<script>
  import PageHero from '../components/PageHero.svelte';
  import { downloadBackup, restoreBackup } from '../lib/backup.js';
  import { getSetting, setSetting } from '../lib/db.js';
  import { DEFAULT_GEMINI_MODEL } from '../lib/scan/gemini.js';
  import { pwaUpdate, checkForUpdate, applyUpdate } from '../lib/pwa-update.svelte.js';

  let message = $state('');
  let error = $state('');
  let mode = $state('merge');
  let apiKey = $state('');
  let model = $state('');
  let keySaved = $state(false);
  let storage = $state(null);

  getSetting('geminiApiKey').then((k) => { apiKey = k ?? ''; keySaved = !!k; });
  getSetting('geminiModel').then((m) => (model = m ?? ''));
  let reviewCorners = $state(true);
  getSetting('scanReviewCorners', true).then((v) => (reviewCorners = v));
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

  let updateInfo = $state('');

  async function searchUpdate() {
    updateInfo = 'Suche nach Updates…';
    const found = await checkForUpdate({ force: true });
    if (!navigator.onLine) updateInfo = 'Keine Internetverbindung.';
    else updateInfo = found ? 'Neue Version gefunden.' : 'Du hast die neueste Version.';
  }

  const mb = (b) => (b / 1024 / 1024).toFixed(1) + ' MB';
</script>

<PageHero title="Einstellungen" subtitle="Sicherung und Updates" art="settings" />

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
  <h2>Scannen</h2>
  <label class="ce-check">
    <input type="checkbox" bind:checked={reviewCorners} onchange={() => setSetting('scanReviewCorners', reviewCorners)} />
    Ecken vor dem Erkennen zeigen
  </label>
  <p class="hint">Nach dem Foto siehst du den erkannten Kartenrand und kannst die vier Ecken verschieben. Ausgeschaltet geht es direkt zur Erkennung; der Rahmen erscheint dann nur, wenn die Karte nicht sicher gefunden wurde.</p>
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
  <p class="muted">Cardly {__APP_VERSION__} (Build {__APP_BUILD__}){storage ? ` · Speicher belegt: ${mb(storage.usage)}` : ''}</p>
  {#if pwaUpdate.available}
    <button class="button" onclick={applyUpdate}>Jetzt aktualisieren</button>
  {:else}
    <button class="button secondary" onclick={searchUpdate} disabled={pwaUpdate.checking}>Nach Updates suchen</button>
  {/if}
  {#if updateInfo && !pwaUpdate.available}<p class="muted">{updateInfo}</p>{/if}
</section>
