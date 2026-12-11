<script>
  let preview = $state(null);

  function onFile(e) {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    if (preview) URL.revokeObjectURL(preview);
    preview = URL.createObjectURL(file);
  }
</script>

<header><h1>Karte scannen</h1></header>

<section class="panel">
  <p>
    Automatischer Zuschnitt und Erkennung kommen in den nächsten Ausbaustufen. Du kannst die Kamera
    hier schon ausprobieren.
  </p>
  <label class="button">
    Foto aufnehmen
    <input type="file" accept="image/*" capture="environment" onchange={onFile} hidden />
  </label>
  {#if preview}
    <img class="scan-preview" src={preview} alt="Aufgenommenes Foto" />
  {/if}
  <p class="muted">Bis dahin: Karte über den <a href="#/catalog">Katalog</a> suchen und hinzufügen.</p>
</section>
