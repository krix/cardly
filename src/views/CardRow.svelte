<script>
  import { changeCount } from '../lib/db.js';
  import { estimateValue, formatEuro } from '../lib/value.js';

  let { card, rarities, item, showButtons = false } = $props();
  const count = $derived(item?.count ?? 0);
  const value = $derived(estimateValue(card, rarities, item));
</script>

<div class="card-row" class:missing={count === 0}>
  <a class="card-main" href={'#/card/' + encodeURIComponent(card.id)}>
    <span class="num">{card.number}</span>
    <span class="info">
      <span class="name">{card.name}</span>
      {#if showButtons}
        <span class="meta"><span class="value-inline">{formatEuro(value.value)}{value.source === 'rarity' ? '*' : ''}</span>{card.club || card.type ? ' · ' : ''}{card.club ?? ''}{card.club && card.type ? ' · ' : ''}{card.type ?? ''}</span>
      {:else}
        <span class="meta">{card.club ?? ''}{card.club && card.type ? ' · ' : ''}{card.type ?? ''}</span>
      {/if}
    </span>
    {#if !showButtons}<span class="value" title={value.source === 'manual' ? 'Eigener Preis' : 'Schätzung nach Seltenheit'}>
      {formatEuro(value.value)}{value.source === 'rarity' ? '*' : ''}
    </span>{/if}
  </a>
  {#if showButtons}
    <span class="counter">
      <button aria-label="Eine weniger" disabled={count === 0} onclick={() => changeCount(card.id, card.setId, -1)}>−</button>
      <span class="count">{count}</span>
      <button aria-label="Eine mehr" onclick={() => changeCount(card.id, card.setId, 1)}>+</button>
    </span>
  {:else if count > 1}
    <span class="badge">×{count}</span>
  {/if}
</div>
