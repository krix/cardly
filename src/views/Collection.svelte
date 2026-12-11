<script>
  import { loadAllSets } from '../lib/catalog.js';
  import { ownedItems } from '../lib/stores.js';
  import { enrich, groupCards, summarize, GROUPS, SORTS, FILTERS } from '../lib/grouping.js';
  import { formatEuro } from '../lib/value.js';
  import CardRow from './CardRow.svelte';
  import PageHero from '../components/PageHero.svelte';
  import Art from '../components/Art.svelte';

  const saved = JSON.parse(localStorage.getItem('cardly.view') ?? '{}');
  let group = $state(saved.group ?? 'set');
  let sort = $state(saved.sort ?? 'number');
  let filter = $state(saved.filter ?? 'owned');
  $effect(() => localStorage.setItem('cardly.view', JSON.stringify({ group, sort, filter })));

  let sets = $state(null);
  let error = $state(null);
  loadAllSets().then((s) => (sets = s), (e) => (error = e.message));

  const cards = $derived(sets ? enrich(sets, $ownedItems) : []);
  const stats = $derived(summarize(cards));
  const groups = $derived(groupCards(cards, { group, sort, filter }));
  const progress = $derived(
    (sets ?? []).map((set) => {
      const own = set.cards.filter((c) => ($ownedItems?.get(c.id)?.count ?? 0) > 0).length;
      return { name: set.name, own, total: set.cards.length };
    })
  );
</script>

<PageHero title="Meine Sammlung" subtitle="Karten, Doppelte und Lücken" art="collection" />

{#if error}
  <p class="error">{error}</p>
{:else if !sets}
  <p class="muted">Lade …</p>
{:else}
  <section class="stats">
    <div><strong>{stats.unique}</strong><span>Karten</span></div>
    <div><strong>{stats.total}</strong><span>gesamt</span></div>
    <div><strong>{stats.doubles}</strong><span>Doppelte</span></div>
    <div><strong>{formatEuro(stats.value)}</strong><span>Wert*</span></div>
  </section>

  <section class="progress">
    {#each progress as p}
      <div class="progress-row">
        <span>{p.name}</span>
        <span class="muted">{p.own}/{p.total}</span>
        <progress max={p.total} value={p.own}></progress>
      </div>
    {/each}
  </section>

  <section class="controls">
    <div class="chips">
      {#each Object.entries(FILTERS) as [key, f]}
        <button class="chip" class:active={filter === key} onclick={() => (filter = key)}>{f.label}</button>
      {/each}
    </div>
    <label>Gruppieren
      <select bind:value={group}>
        {#each Object.entries(GROUPS) as [key, g]}<option value={key}>{g.label}</option>{/each}
      </select>
    </label>
    <label>Sortieren
      <select bind:value={sort}>
        {#each Object.entries(SORTS) as [key, s]}<option value={key}>{s.label}</option>{/each}
      </select>
    </label>
  </section>

  {#each groups as g (g.name)}
    <h2 class="group-title">{g.name} <span class="muted">({g.cards.length})</span></h2>
    <div class="cards">
      {#each g.cards as card (card.id)}
        <CardRow {card} rarities={card.rarities} item={card.item} />
      {/each}
    </div>
  {:else}
    <div class="empty">
      {#if filter === 'owned'}
        <Art name="empty" class="empty-art" />
        <p>Noch keine Karten in der Sammlung.</p>
        <p class="muted">Scanne deine erste Karte oder hake sie im Katalog ab.</p>
        <p><a class="button" href="#/scan">Karte scannen</a></p>
        <p><a class="button secondary" href="#/catalog">Karten im Katalog hinzufügen</a></p>
      {:else}
        <p class="muted">Keine Karten für diesen Filter.</p>
      {/if}
    </div>
  {/each}
  <p class="hint">* Wert ist eine Schätzung nach Seltenheit, außer du hast einen eigenen Preis eingetragen.</p>
{/if}
