<script>
  import { loadIndex, loadSet } from '../lib/catalog.js';
  import { ownedItems } from '../lib/stores.js';
  import CardRow from './CardRow.svelte';

  let { setId } = $props();
  let query = $state('');

  const indexPromise = loadIndex();
  const setPromise = $derived(setId ? loadSet(setId) : null);

  function matches(card, q) {
    if (!q) return true;
    q = q.toLowerCase();
    return [card.number, card.name, card.club, card.type].some((f) => f?.toLowerCase().includes(q));
  }
</script>

{#if !setId}
  <header><h1>Katalog</h1></header>
  {#await indexPromise}
    <p class="muted">Lade Katalog …</p>
  {:then index}
    <ul class="list">
      {#each index.sets as set}
        <li>
          <a class="set-link" href={'#/catalog/' + encodeURIComponent(set.id)}>
            <strong>{set.name}</strong>
            <span class="muted">{set.series} · {set.season}</span>
          </a>
        </li>
      {/each}
    </ul>
    <p class="hint">Die echte Checkliste wird ergänzt, sobald die Startsaison feststeht.</p>
  {:catch e}
    <p class="error">{e.message}</p>
  {/await}
{:else}
  {#await setPromise}
    <p class="muted">Lade Set …</p>
  {:then set}
    <header>
      <a href="#/catalog" class="back">‹ Katalog</a>
      <h1>{set.name}</h1>
      {#if set.note}<p class="hint">{set.note}</p>{/if}
      <input type="search" placeholder="Name, Nummer, Verein …" bind:value={query} />
    </header>
    <div class="cards">
      {#each set.cards.filter((c) => matches(c, query)) as card (card.id)}
        <CardRow {card} rarities={set.rarities} item={$ownedItems?.get(card.id)} showButtons />
      {:else}
        <p class="muted">Keine Karte gefunden.</p>
      {/each}
    </div>
    <p class="hint">* Schätzung nach Seltenheit</p>
  {:catch e}
    <p class="error">{e.message}</p>
  {/await}
{/if}
