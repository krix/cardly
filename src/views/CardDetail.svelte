<script>
  import Art from '../components/Art.svelte';
  import { loadSet } from '../lib/catalog.js';
  import { changeCount, updateItem, latestScan } from '../lib/db.js';
  import { ownedItems } from '../lib/stores.js';
  import { estimateValue, formatEuro } from '../lib/value.js';

  let { id } = $props();
  const setId = $derived(id?.split(':')[0]);
  const setPromise = $derived(setId ? loadSet(setId) : Promise.reject(new Error('Keine Karte angegeben.')));
  const item = $derived($ownedItems?.get(id));

  // Own scan of this card (stored on the device), shown when there is no catalog image.
  let scanUrl = $state(null);
  $effect(() => {
    let url = null;
    latestScan(id).then((s) => { if (s?.blob) scanUrl = url = URL.createObjectURL(s.blob); else scanUrl = null; });
    return () => url && URL.revokeObjectURL(url);
  });

  function savePrice(card, e) {
    const raw = e.currentTarget.value.replace(',', '.').trim();
    const price = raw === '' ? null : Number(raw);
    if (price !== null && (Number.isNaN(price) || price < 0)) return;
    updateItem(card.id, card.setId, { manualPrice: price });
  }
</script>

{#await setPromise}
  <p class="muted">Lade …</p>
{:then set}
  {@const card = set.cards.find((c) => c.id === id)}
  {#if !card}
    <p class="error">Karte nicht im Katalog gefunden.</p>
  {:else}
    {@const value = estimateValue(card, set.rarities, item)}
    {@const rarityEstimate = estimateValue(card, set.rarities, null).value}
    <header>
      <a href="#/" onclick={(e) => { if (history.length > 1) { e.preventDefault(); history.back(); } }} class="back">‹ Zurück</a>
      <h1>{card.name}</h1>
      <p class="muted">{set.name} · Nr. {card.number}</p>
    </header>

    <div class="detail">
      <div class="card-image">
        {#if card.image}<img src={card.image} alt={card.name} />{:else if scanUrl}<img src={scanUrl} alt={'Eigener Scan: ' + card.name} />{:else}<Art name="cardback" class="cardback" /><span class="no-image">Kein Bild</span>{/if}
      </div>
      <dl>
        {#if card.club}<dt>Verein</dt><dd>{card.club}</dd>{/if}
        {#if card.position}<dt>Position</dt><dd>{card.position}</dd>{/if}
        {#if card.type}<dt>Kartentyp</dt><dd>{card.type}</dd>{/if}
        <dt>Seltenheit</dt><dd>{set.rarities[card.rarity]?.label ?? card.rarity}</dd>
        <dt>Wert</dt><dd>{formatEuro(value.value)} <span class="muted">({value.source === 'manual' ? 'eigener Preis' : 'Schätzung'})</span></dd>
      </dl>
    </div>

    <section class="panel">
      <div class="counter big">
        <button aria-label="Eine weniger" disabled={!item?.count} onclick={() => changeCount(card.id, card.setId, -1)}>−</button>
        <span class="count">{item?.count ?? 0}</span>
        <button aria-label="Eine mehr" onclick={() => changeCount(card.id, card.setId, 1)}>+</button>
      </div>
      <label>Eigener Preis (€)
        <input type="text" inputmode="decimal" placeholder={'Schätzung ' + formatEuro(rarityEstimate)}
          value={item?.manualPrice ?? ''} onchange={(e) => savePrice(card, e)} />
      </label>
      <label>Notiz
        <textarea rows="2" value={item?.note ?? ''}
          onchange={(e) => updateItem(card.id, card.setId, { note: e.currentTarget.value })}></textarea>
      </label>
    </section>
  {/if}
{:catch e}
  <p class="error">{e.message}</p>
{/await}
