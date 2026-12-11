<script>
  // Original, hand-made SVG illustrations (no club logos, players or brand artwork).
  // Inline so they work offline and cost no extra requests.
  let { name, class: cls = '' } = $props();
  const uid = Math.random().toString(36).slice(2, 8);
</script>

{#if name === 'collection'}
  <!-- Fanned stack of cards with a ball -->
  <svg class={cls} viewBox="0 0 140 110" aria-hidden="true">
    <defs>
      <linearGradient id="cg1{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4ef09a"/><stop offset="1" stop-color="#1f9d5a"/></linearGradient>
      <linearGradient id="cg2{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#d99a1e"/></linearGradient>
    </defs>
    <g transform="translate(70 58)">
      <g transform="rotate(-18)"><rect x="-24" y="-42" width="48" height="67" rx="6" fill="#20443a" stroke="#3a6e5d" stroke-width="1.5"/></g>
      <g transform="rotate(14) translate(6 0)">
        <rect x="-24" y="-42" width="48" height="67" rx="6" fill="url(#cg2{uid})"/>
        <rect x="-19" y="-37" width="38" height="44" rx="4" fill="#7a4d0a" opacity="0.35"/>
        <path d="M0 -26 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" fill="#fff7d6"/>
        <rect x="-16" y="12" width="32" height="5" rx="2.5" fill="#7a4d0a" opacity="0.5"/>
      </g>
      <g transform="rotate(-3) translate(-6 -2)">
        <rect x="-24" y="-42" width="48" height="67" rx="6" fill="url(#cg1{uid})"/>
        <rect x="-19" y="-37" width="38" height="44" rx="4" fill="#0b3322" opacity="0.55"/>
        <circle cx="0" cy="-20" r="8" fill="#e8f1ec" opacity="0.9"/>
        <path d="M-13 7 q13 -18 26 0z" fill="#e8f1ec" opacity="0.9"/>
        <rect x="-16" y="12" width="32" height="5" rx="2.5" fill="#062014" opacity="0.6"/>
      </g>
    </g>
    <g transform="translate(112 86)">
      <circle r="15" fill="#f4f7f5"/>
      <path d="M0 -6 l5.7 4.1 -2.2 6.7 h-7 l-2.2 -6.7z" fill="#0b1512"/>
      <path d="M0 -6 v-9 M5.7 -1.9 l8.6 -2.8 M3.5 4.8 l5.3 7.3 M-3.5 4.8 l-5.3 7.3 M-5.7 -1.9 l-8.6 -2.8" stroke="#0b1512" stroke-width="1.6"/>
      <circle r="15" fill="none" stroke="#c9d6cf" stroke-width="1"/>
    </g>
  </svg>
{:else if name === 'catalog'}
  <!-- Open binder page with card pockets -->
  <svg class={cls} viewBox="0 0 140 110" aria-hidden="true">
    <g transform="translate(14 14) rotate(-4 56 42)">
      <rect x="0" y="0" width="112" height="84" rx="8" fill="#183a2f" stroke="#2f5e4e" stroke-width="1.5"/>
      <rect x="54" y="0" width="4" height="84" fill="#0b1512" opacity="0.5"/>
      {#each [0, 1] as col}
        {#each [0, 1] as row}
          <rect x={8 + col * 26} y={8 + row * 36} width="20" height="30" rx="3" fill={row === 0 && col === 1 ? '#3ddc84' : '#24503f'} />
        {/each}
      {/each}
      {#each [0, 1] as col}
        {#each [0, 1] as row}
          <rect x={64 + col * 26} y={8 + row * 36} width="20" height="30" rx="3" fill={row === 1 && col === 0 ? '#f5c542' : '#24503f'} />
        {/each}
      {/each}
      <rect x="34" y="8" width="20" height="30" rx="3" fill="none" stroke="#e8f1ec" stroke-opacity="0.4"/>
    </g>
    <g transform="translate(116 22)" fill="#f5c542">
      <path d="M0 -8 l2.4 5.6 6 .6 -4.6 4 1.4 6 -5.2 -3.2 -5.2 3.2 1.4 -6 -4.6 -4 6 -.6z"/>
    </g>
  </svg>
{:else if name === 'scan'}
  <!-- Phone framing a card with crop corners -->
  <svg class={cls} viewBox="0 0 140 110" aria-hidden="true">
    <g transform="translate(70 55) rotate(8)">
      <rect x="-30" y="-50" width="60" height="100" rx="10" fill="#0f2a21" stroke="#3a6e5d" stroke-width="2"/>
      <rect x="-10" y="-46" width="20" height="4" rx="2" fill="#3a6e5d"/>
      <g transform="rotate(-6)">
        <rect x="-17" y="-25" width="34" height="47" rx="4" fill="#3ddc84"/>
        <rect x="-13" y="-21" width="26" height="28" rx="3" fill="#0b3322" opacity="0.55"/>
        <circle cx="0" cy="-11" r="5" fill="#e8f1ec" opacity="0.9"/>
        <path d="M-8 6 q8 -11 16 0z" fill="#e8f1ec" opacity="0.9"/>
        <rect x="-11" y="12" width="22" height="4" rx="2" fill="#062014" opacity="0.6"/>
      </g>
      <g stroke="#f5c542" stroke-width="3" fill="none" stroke-linecap="round">
        <path d="M-24 -26 v-8 h8 M24 -26 v-8 h-8 M-24 26 v8 h8 M24 26 v8 h-8"/>
      </g>
      <line x1="-22" x2="22" y1="0" y2="0" stroke="#f5c542" stroke-width="1.5" opacity="0.8" class="scanline"/>
    </g>
  </svg>
{:else if name === 'settings'}
  <!-- Whistle and stopwatch-ish gear -->
  <svg class={cls} viewBox="0 0 140 110" aria-hidden="true">
    <g transform="translate(60 58)">
      <g fill="#3ddc84">
        {#each Array(8) as _, i}
          <rect x="-6" y="-38" width="12" height="14" rx="3" transform={`rotate(${i * 45})`} />
        {/each}
      </g>
      <circle r="28" fill="#3ddc84"/>
      <circle r="17" fill="#183a2f"/>
      <path d="M0 -8 l7.6 5.5 -2.9 8.9 h-9.4 l-2.9 -8.9z" fill="#e8f1ec"/>
    </g>
    <g transform="translate(104 34) rotate(-20)">
      <path d="M-14 -6 h22 a10 10 0 1 1 -8 16 h-6 a8 8 0 0 1 -8 -8z" fill="#f5c542"/>
      <circle cx="10" cy="4" r="4" fill="#7a4d0a" opacity="0.5"/>
      <rect x="-20" y="-6" width="8" height="6" rx="2" fill="#d99a1e"/>
    </g>
  </svg>
{:else if name === 'empty'}
  <!-- Empty card slot with a ball rolling in -->
  <svg class={cls} viewBox="0 0 200 140" aria-hidden="true">
    <ellipse cx="100" cy="124" rx="78" ry="8" fill="#000" opacity="0.25"/>
    <path d="M22 120 h156" stroke="#3a6e5d" stroke-width="2" stroke-linecap="round"/>
    <rect x="56" y="18" width="62" height="88" rx="8" fill="none" stroke="#3a6e5d" stroke-width="2.5" stroke-dasharray="7 6"/>
    <rect x="84" y="28" width="62" height="88" rx="8" fill="#183a2f" stroke="#2f5e4e" stroke-width="2" transform="rotate(10 115 72)"/>
    <text x="87" y="72" font-size="28" font-weight="700" fill="#3ddc84" text-anchor="middle" font-family="system-ui, sans-serif">+</text>
    <g transform="translate(160 104)">
      <circle r="16" fill="#f4f7f5"/>
      <path d="M0 -6.5 l6.2 4.5 -2.4 7.3 h-7.6 l-2.4 -7.3z" fill="#0b1512"/>
      <path d="M0 -6.5 v-9.5 M6.2 -2 l9.2 -3 M3.8 5.3 l5.7 7.8 M-3.8 5.3 l-5.7 7.8 M-6.2 -2 l-9.2 -3" stroke="#0b1512" stroke-width="1.7"/>
    </g>
    <path d="M128 120 q8 -2 16 -1" stroke="#8fa89c" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.5"/>
  </svg>
{:else if name === 'cardback'}
  <!-- Generic card back used when there is no picture -->
  <svg class={cls} viewBox="0 0 63 88" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="cb{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e4a3a"/><stop offset="1" stop-color="#0f2a21"/></linearGradient>
      <pattern id="cbp{uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" fill="#3ddc84" opacity="0.06"/></pattern>
    </defs>
    <rect width="63" height="88" fill="url(#cb{uid})"/>
    <rect width="63" height="88" fill="url(#cbp{uid})"/>
    <rect x="4" y="4" width="55" height="80" rx="4" fill="none" stroke="#3ddc84" stroke-opacity="0.35" stroke-width="1"/>
    <circle cx="31.5" cy="44" r="13" fill="none" stroke="#3ddc84" stroke-opacity="0.35" stroke-width="1"/>
    <line x1="4" x2="59" y1="44" y2="44" stroke="#3ddc84" stroke-opacity="0.35" stroke-width="1"/>
    <g transform="translate(31.5 44)">
      <circle r="7" fill="#e8f1ec" opacity="0.85"/>
      <path d="M0 -2.8 l2.7 1.9 -1 3.2 h-3.4 l-1 -3.2z" fill="#0f2a21"/>
    </g>
  </svg>
{/if}

<style>
  svg { display: block; }
  .scanline { animation: scan 2.4s ease-in-out infinite; }
  @keyframes scan { 0%, 100% { transform: translateY(-20px); } 50% { transform: translateY(20px); } }
  @media (prefers-reduced-motion: reduce) { .scanline { animation: none; } }
</style>
