<script>
  import Art from './Art.svelte';
  let { title, subtitle = '', art } = $props();
</script>

<header class="hero">
  <svg class="pitch" viewBox="0 0 360 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g fill="none" stroke="#e8f1ec" stroke-opacity="0.07" stroke-width="2">
      <line x1="250" y1="0" x2="250" y2="120"/>
      <circle cx="250" cy="60" r="38"/>
      <circle cx="250" cy="60" r="3" fill="#e8f1ec" fill-opacity="0.07"/>
    </g>
  </svg>
  <div class="text">
    <h1>{title}</h1>
    {#if subtitle}<p>{subtitle}</p>{/if}
  </div>
  <Art name={art} class="hero-art" />
</header>

<style>
  .hero {
    position: relative; overflow: hidden; display: flex; align-items: center; gap: 8px;
    min-height: 92px; margin: 4px 0 12px; padding: 10px 4px 10px 16px; border-radius: 16px;
    background:
      radial-gradient(120% 90% at 100% 0%, rgb(61 220 132 / 0.22), transparent 60%),
      repeating-linear-gradient(90deg, rgb(255 255 255 / 0.025) 0 28px, transparent 28px 56px),
      linear-gradient(160deg, #17402f, #0f261d);
    border: 1px solid rgb(61 220 132 / 0.14);
  }
  .pitch { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .text { position: relative; flex: 1; min-width: 0; }
  h1 { margin: 0; font-size: 1.5rem; line-height: 1.15; }
  p { margin: 4px 0 0; color: var(--muted); font-size: 0.85rem; }
  .hero :global(.hero-art) { position: relative; flex: none; width: 100px; height: 78px; filter: drop-shadow(0 6px 10px rgb(0 0 0 / 0.35)); }
</style>
