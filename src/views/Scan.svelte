<script>
  import PageHero from '../components/PageHero.svelte';
  import CornerEditor from '../components/CornerEditor.svelte';
  import { loadAllSets } from '../lib/catalog.js';
  import { changeCount, getSetting, setSetting, saveScan } from '../lib/db.js';
  import { rankCandidates, isConfident } from '../lib/scan/match.js';
  import { identifyWithGemini, geminiToText, DEFAULT_GEMINI_MODEL } from '../lib/scan/gemini.js';

  // idle → working → adjust (corners) → working → result → added
  let phase = $state('idle');
  let step = $state('');
  let error = $state('');
  let cropUrl = $state(null);
  let cropFound = $state(true);
  let candidates = $state([]);
  let confident = $state(false);
  let selected = $state(null);
  let query = $state('');
  let added = $state(null);
  let geminiKey = $state('');
  let geminiModel = $state(DEFAULT_GEMINI_MODEL);
  let geminiBusy = $state(false);
  let ocrText = $state('');
  let showText = $state(false);

  let cropCanvas = null;
  // The photo and corners stay around so the crop can be corrected later.
  let photo = $state.raw(null);
  let corners = $state.raw(null);
  let autoCorners = $state.raw(null);
  let warpSync = null;
  let reviewCorners = $state(true);
  getSetting('scanReviewCorners', true).then((v) => (reviewCorners = v));

  function setReviewCorners(v) {
    reviewCorners = v;
    setSetting('scanReviewCorners', v);
  }
  let allCards = [];
  let setNames = $state('');
  const setsPromise = loadAllSets().then((sets) => {
    // Demo set only if it is the only one.
    const real = sets.filter((s) => !s.demo);
    setNames = (real.length ? real : sets).map((s) => s.name).join(', ');
    allCards = (real.length ? real : sets).flatMap((s) => s.cards.map((c) => ({ ...c, setName: s.name })));
    return sets;
  });
  getSetting('geminiApiKey').then((k) => (geminiKey = k ?? ''));
  getSetting('geminiModel').then((m) => m && (geminiModel = m));

  const manualMatches = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return allCards
      .filter((c) => [c.number, c.name, c.club, c.type].some((f) => f?.toLowerCase().includes(q)))
      .slice(0, 20);
  });

  function reset() {
    if (cropUrl) URL.revokeObjectURL(cropUrl);
    phase = 'idle';
    error = step = query = ocrText = '';
    cropUrl = selected = added = null;
    candidates = [];
    cropCanvas = null;
    showText = false;
    photo = corners = autoCorners = null;
  }

  async function onFile(e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    reset();
    phase = 'working';
    try {
      const scan = await import('../lib/scan/recognize.js');
      step = 'Foto wird geladen …';
      photo = await scan.loadPhoto(file);
      step = 'Suche die Karte im Foto (beim ersten Mal wird die Bildverarbeitung geladen) …';
      const loc = await scan.locatePhoto(photo);
      const { loadOpenCV } = await import('../lib/scan/opencv.js');
      const { warpToCanvas } = await import('../lib/scan/crop.js');
      const cv = await loadOpenCV();
      warpSync = (c) => warpToCanvas(cv, photo, c);
      autoCorners = loc.found || loc.score > 0 ? loc.corners : null;
      corners = loc.corners;
      cropFound = loc.found;
      if (reviewCorners || !loc.found) phase = 'adjust';
      else await recognizeAt(corners);
    } catch (err) {
      console.error(err);
      error = 'Scan fehlgeschlagen: ' + (err?.message ?? err);
      phase = 'idle';
    }
  }

  /** Cuts the card at the given corners and recognises it. */
  async function recognizeAt(c) {
    corners = c;
    phase = 'working';
    error = '';
    try {
      const scan = await import('../lib/scan/recognize.js');
      const crop = await scan.cropAt(photo, c);
      await setsPromise;
      step = 'Lade Texterkennung …';
      const r = await scan.recognize(crop, allCards, (s) => (step = s));
      cropCanvas = r.canvas;
      if (cropUrl) URL.revokeObjectURL(cropUrl);
      cropUrl = URL.createObjectURL(await toBlob(cropCanvas));
      ocrText = r.text;
      candidates = r.ranked;
      confident = r.confident;
      selected = r.confident ? r.ranked[0].card : null;
      phase = 'result';
    } catch (err) {
      console.error(err);
      error = 'Scan fehlgeschlagen: ' + (err?.message ?? err);
      phase = cropCanvas ? 'result' : 'idle';
    }
  }

  function confirmCorners(c) {
    cropFound = true; // the user checked the outline
    recognizeAt(c);
  }

  function cancelCorners() {
    if (cropCanvas) phase = 'result';
    else reset();
  }

  // Turn the crop by 180° and read it again (if the automatic orientation was wrong).
  async function rotateAndRetry() {
    if (!cropCanvas) return;
    error = '';
    phase = 'working';
    try {
      const { rotate180, readText } = await import('../lib/scan/ocr.js');
      const turned = rotate180(cropCanvas);
      step = 'Lese die gedrehte Karte …';
      const { text } = await readText(turned);
      cropCanvas = turned;
      if (cropUrl) URL.revokeObjectURL(cropUrl);
      cropUrl = URL.createObjectURL(await toBlob(turned));
      ocrText = text;
      candidates = rankCandidates(text, allCards);
      confident = isConfident(candidates);
      selected = confident ? candidates[0].card : null;
    } catch (err) {
      error = 'Lesen fehlgeschlagen: ' + (err?.message ?? err);
    }
    phase = 'result';
  }

  function toBlob(canvas) {
    return new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
  }

  async function askGemini() {
    error = '';
    geminiBusy = true;
    try {
      const sets = await setsPromise;
      const answer = await identifyWithGemini(cropCanvas, {
        apiKey: geminiKey,
        model: geminiModel,
        setName: sets.filter((s) => !s.demo).map((s) => s.name).join(', ')
      });
      ocrText = geminiToText(answer);
      const ranked = rankCandidates(ocrText, allCards);
      candidates = ranked;
      selected = ranked[0]?.card ?? null;
      confident = !!selected;
      if (!ranked.length) error = 'Gemini hat die Karte gelesen, aber keine passende Karte im Katalog gefunden.';
    } catch (err) {
      error = err.message;
    } finally {
      geminiBusy = false;
    }
  }

  async function add(card) {
    error = '';
    try {
      const count = await changeCount(card.id, card.setId, 1);
      if (cropCanvas) await saveScan(card.id, await toBlob(cropCanvas));
      added = { card, count };
      phase = 'added';
    } catch (err) {
      error = err.message;
    }
  }
</script>

{#if phase !== 'adjust'}
  <PageHero title="Karte scannen" subtitle="Foto machen, die App erkennt sie" art="scan" />
{/if}

{#if phase === 'idle'}
  <section class="panel scan-actions">
    <p>Leg die Karte auf einen ruhigen, möglichst einfarbigen Untergrund und fotografiere sie von oben. Die App schneidet die Karte automatisch aus und erkennt sie auf dem Gerät.</p>
    <label class="button">
      Foto aufnehmen
      <input type="file" accept="image/*" capture="environment" onchange={onFile} hidden />
    </label>
    <label class="button secondary">
      Aus Galerie wählen
      <input type="file" accept="image/*" onchange={onFile} hidden />
    </label>
    {#if error}<p class="error">{error}</p>{/if}
  </section>
{:else if phase === 'adjust' && photo}
  <CornerEditor
    {photo}
    {corners}
    {autoCorners}
    found={cropFound}
    warp={warpSync}
    alwaysShow={reviewCorners}
    onalwaysshow={setReviewCorners}
    onconfirm={confirmCorners}
    oncancel={cancelCorners}
  />
{:else if phase === 'working'}
  <section class="panel scan-working">
    <div class="spinner" aria-hidden="true"></div>
    <p>{step}</p>
  </section>
{:else if phase === 'result'}
  <section class="scan-result">
    {#if cropUrl}
      <div>
        <img class="scan-crop" src={cropUrl} alt="Ausgeschnittene Karte" />
        <div class="scan-crop-actions">
          {#if photo}<button class="linklike" onclick={() => (phase = 'adjust')}>✂︎ Ecken anpassen</button>{/if}
          <button class="linklike" onclick={rotateAndRetry}>↻ Drehen</button>
        </div>
      </div>
    {/if}
    <div class="scan-side">
      {#if !cropFound}
        <p class="hint">Kartenrand nicht sicher gefunden. Tipp „Ecken anpassen“, um den Zuschnitt selbst festzulegen. Ein dunklerer Untergrund hilft.</p>
      {/if}
      {#if candidates.length}
        <h2>{confident ? 'Erkannt' : 'Welche Karte ist es?'}</h2>
        {#if selected}
          <button class="button" onclick={() => add(selected)}>„{selected.name}“ hinzufügen</button>
        {/if}
        <ul class="list candidates">
          {#each candidates as { card, reasons } (card.id)}
            <li>
              <button class="candidate" class:active={selected?.id === card.id} onclick={() => (selected = card)}>
                <span class="num">{card.number}</span>
                <span class="info">
                  <span class="name">{card.name}</span>
                  <span class="meta">{card.club ?? ''}{card.type ? ' · ' + card.type : ''}{card.setName ? ' · ' + card.setName : ''}</span>
                  <span class="meta">Treffer: {reasons.join(', ')}</span>
                </span>
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        <p>Keine passende Karte im Katalog gefunden.</p>
        <p class="hint">Im Katalog sind: {setNames}. Stammt die Karte aus einer anderen Ausgabe, fehlt sie noch im Katalog. Sonst such sie unten von Hand{geminiKey ? ' oder frag Gemini' : ''}. Den gelesenen Text siehst du unten.</p>
        {#if selected}
          <button class="button" onclick={() => add(selected)}>„{selected.name}“ hinzufügen</button>
        {/if}
      {/if}
    </div>
  </section>

  <section class="panel">
    <label>Nicht dabei? Karte suchen
      <input type="search" placeholder="Name, Nummer, Verein …" bind:value={query} />
    </label>
    {#each manualMatches as card (card.id)}
      <button class="candidate" class:active={selected?.id === card.id} onclick={() => (selected = card)}>
        <span class="num">{card.number}</span>
        <span class="info">
          <span class="name">{card.name}</span>
          <span class="meta">{card.club ?? ''}{card.type ? ' · ' + card.type : ''}{card.setName ? ' · ' + card.setName : ''}</span>
        </span>
      </button>
    {/each}
    {#if geminiKey}
      <button class="button secondary" disabled={geminiBusy} onclick={askGemini}>
        {geminiBusy ? 'Frage Gemini …' : 'Mit Gemini erkennen'}
      </button>
      <p class="hint">Schickt nur den Kartenausschnitt mit deinem eigenen Schlüssel an Google.</p>
    {:else}
      <p class="hint">Tipp: Mit einem eigenen Gemini-Schlüssel (unter <a href="#/settings">Mehr</a>) kannst du schwierige Karten zusätzlich per KI erkennen lassen.</p>
    {/if}
    {#if error}<p class="error">{error}</p>{/if}
    <button class="button secondary" onclick={reset}>Neues Foto</button>
    {#if ocrText}
      <button class="linklike" onclick={() => (showText = !showText)}>{showText ? 'Gelesenen Text ausblenden' : 'Gelesenen Text zeigen'}</button>
      {#if showText}<pre class="ocr-text">{ocrText}</pre>{/if}
    {/if}
  </section>
{:else if phase === 'added'}
  <section class="panel">
    <p class="success">„{added.card.name}“ ({added.card.number}) hinzugefügt. Du hast sie jetzt {added.count}×.</p>
    {#if cropUrl}<img class="scan-crop small" src={cropUrl} alt="" />{/if}
    <div class="scan-actions">
      <label class="button">
        Nächste Karte
        <input type="file" accept="image/*" capture="environment" onchange={onFile} hidden />
      </label>
      <a class="button secondary" href={'#/card/' + encodeURIComponent(added.card.id)}>Karte ansehen</a>
    </div>
  </section>
{/if}
