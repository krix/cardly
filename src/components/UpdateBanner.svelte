<script>
  import { pwaUpdate, applyUpdate } from '../lib/pwa-update.svelte.js';

  let updating = $state(false);

  function update() {
    updating = true;
    applyUpdate();
    // Fallback in case the page is not reloaded automatically.
    setTimeout(() => location.reload(), 4000);
  }
</script>

{#if pwaUpdate.available}
  <div class="update-banner" role="status">
    <span>Neue Version verfügbar</span>
    <button class="primary" onclick={update} disabled={updating}>
      {updating ? 'Wird geladen…' : 'Aktualisieren'}
    </button>
  </div>
{/if}

<style>
  .update-banner {
    position: fixed;
    left: calc(var(--sa-left) + 12px);
    right: calc(var(--sa-right) + 12px);
    bottom: calc(var(--tabbar-h) + var(--sa-bottom) + 10px);
    max-width: 696px;
    margin: 0 auto;
    z-index: 50;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px 10px 16px;
    background: var(--surface-2);
    color: var(--text);
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
  }
  button {
    background: var(--accent);
    color: var(--accent-ink);
    border: 0;
    border-radius: 8px;
    min-height: 44px;
    padding: 10px 16px;
    font: inherit;
    font-weight: 600;
    white-space: nowrap;
  }
</style>
