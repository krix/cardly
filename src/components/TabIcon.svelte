<script>
  let { name } = $props();
</script>

<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
  {#if name === 'collection'}
    <rect x="3" y="5" width="11" height="15" rx="2" transform="rotate(-8 8.5 12.5)"/>
    <rect x="10" y="4" width="11" height="15" rx="2" transform="rotate(8 15.5 11.5)" fill="currentColor" fill-opacity="0.18"/>
  {:else if name === 'catalog'}
    <path d="M4 5.5a2 2 0 0 1 2-2h5v17H6a2 2 0 0 1-2-2z"/>
    <path d="M13 3.5h5a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-5z"/>
    <path d="M7 8h1.5M7 12h1.5M16 8h1.5M16 12h1.5"/>
  {:else if name === 'scan'}
    <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/>
    <rect x="9" y="7.5" width="6" height="9" rx="1" fill="currentColor" fill-opacity="0.18"/>
    <path d="M6.5 12h11"/>
  {:else}
    <circle cx="12" cy="12" r="8.5"/>
    <path d="M12 7.5l4.3 3.1-1.6 5h-5.4l-1.6-5z" fill="currentColor" fill-opacity="0.25"/>
    <path d="M12 7.5V3.5M16.3 10.6l3.9-1.3M14.7 15.6l2.4 3.3M9.3 15.6l-2.4 3.3M7.7 10.6L3.8 9.3"/>
  {/if}
</svg>

<style>
  .icon { width: 26px; height: 26px; display: block; }
</style>
