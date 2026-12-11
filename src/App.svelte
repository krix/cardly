<script>
  import { route } from './lib/router.svelte.js';
  import Collection from './views/Collection.svelte';
  import Catalog from './views/Catalog.svelte';
  import CardDetail from './views/CardDetail.svelte';
  import Scan from './views/Scan.svelte';
  import Settings from './views/Settings.svelte';
  import UpdateBanner from './components/UpdateBanner.svelte';

  const tabs = [
    { name: 'collection', label: 'Sammlung', icon: '▦' },
    { name: 'catalog', label: 'Katalog', icon: '☰' },
    { name: 'scan', label: 'Scannen', icon: '◉' },
    { name: 'settings', label: 'Mehr', icon: '⚙' }
  ];
</script>

<div class="statusbar-bg" aria-hidden="true"></div>

<main>
  {#if route.name === 'catalog'}
    <Catalog setId={route.params[0]} />
  {:else if route.name === 'card'}
    <CardDetail id={route.params[0]} />
  {:else if route.name === 'scan'}
    <Scan />
  {:else if route.name === 'settings'}
    <Settings />
  {:else}
    <Collection />
  {/if}
</main>

<UpdateBanner />

<nav class="tabbar">
  {#each tabs as tab}
    <a href={'#/' + tab.name} class:active={route.name === tab.name || (tab.name === 'collection' && route.name === 'card')}>
      <span class="icon" aria-hidden="true">{tab.icon}</span>
      <span>{tab.label}</span>
    </a>
  {/each}
</nav>
