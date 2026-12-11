<script>
  import { loadIndex, loadSet } from '../lib/catalog.js';
  import { ownedItems } from '../lib/stores.js';
  import CardRow from './CardRow.svelte';
  import PageHero from '../components/PageHero.svelte';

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
  <PageHero title="Katalog" subtitle="Alle Sets zum Abhaken" art="catalog" />
  {#await indexPromise}
    <p class="muted">Lade Katalog …</p>
  {:then index}
    <ul class="list">
      {#each index.sets as set}
        <li>
          <a class="set-link" class:cl={/champions/i.test(set.name + ' ' + set.series)} href={'#/catalog/' + encodeURIComponent(set.id)}>
            <span class="set-badge" aria-hidden="true">
              {#if /champions/i.test(set.name + ' ' + set.series)}
                <svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" fill="currentColor"/></svg>
              {:else}
                <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5l4.3 3.1-1.6 5h-5.4l-1.6-5z" fill="currentColor"/></svg>
              {/if}
            </span>
            <span class="set-text">
              <strong>{set.name}</strong>
              <span class="muted">{set.series} · {set.season}</span>
            </span>
            <span class="chev" aria-hidden="true">›</span>
          </a>
        </li>
      {/each}
    </ul>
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
