<script>
  /**
   * Lets the user drag the four card corners on the photo. The automatic
   * detection is only a suggestion. Built for touch: a corner can be grabbed
   * next to its handle and moves relative to the finger (the finger never hides
   * the corner), and a magnifier shows the spot under the finger.
   */
  import { onDestroy } from 'svelte';

  /** @type {{ photo: HTMLCanvasElement, corners: {x:number,y:number}[], autoCorners?: {x:number,y:number}[] | null, found?: boolean, warp?: (corners: {x:number,y:number}[]) => HTMLCanvasElement, alwaysShow?: boolean, onalwaysshow?: (v: boolean) => void, onconfirm: (corners: {x:number,y:number}[]) => void, oncancel: () => void }} */
  let { photo, corners: initial, autoCorners = null, found = true, warp = null, alwaysShow = true, onalwaysshow = null, onconfirm, oncancel } = $props();

  const W = photo.width, H = photo.height;
  let pts = $state(initial.map((p) => ({ ...p })));
  let active = $state(-1);
  let box = $state(null); // overlay element
  let displayW = $state(1);
  let photoUrl = $state(photo.toDataURL('image/jpeg', 0.9));
  let previewUrl = $state(null);
  let loupe = $state(null);
  let loupeLeft = $state(true);
  let drag = null;

  const LOUPE = 128; // px on screen
  const ZOOM = 3; // relative to how the photo is shown

  // Screen px → photo px.
  const k = $derived(W / displayW);
  const outline = $derived(pts.map((p) => `${p.x},${p.y}`).join(' '));

  $effect(() => {
    if (!box) return;
    const ro = new ResizeObserver(() => (displayW = box.clientWidth || 1));
    ro.observe(box);
    return () => ro.disconnect();
  });

  function toPhoto(e) {
    const r = box.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function onDown(e) {
    const p = toPhoto(e);
    // Nearest corner within ~70 screen px, so the finger can stay off the corner.
    let best = -1, bestD = 70 * k;
    pts.forEach((c, i) => {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bestD) { best = i; bestD = d; }
    });
    if (best < 0) return;
    e.preventDefault();
    box.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, i: best, dx: pts[best].x - p.x, dy: pts[best].y - p.y };
    active = best;
    updateLoupe();
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    const p = toPhoto(e);
    pts[drag.i] = {
      x: Math.max(0, Math.min(W, p.x + drag.dx)),
      y: Math.max(0, Math.min(H, p.y + drag.dy))
    };
    updateLoupe();
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    active = -1;
    updatePreview();
  }

  // Magnifier: draws the photo around the active corner with the outline on top.
  function updateLoupe() {
    if (!loupe || active < 0) return;
    const c = pts[active];
    // Keep the magnifier on the side away from the corner.
    loupeLeft = c.x > W / 2;
    const ctx = loupe.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    if (loupe.width !== LOUPE * dpr) { loupe.width = loupe.height = LOUPE * dpr; }
    const span = (LOUPE * k) / ZOOM; // photo px shown across the loupe
    const s = (LOUPE * dpr) / span;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, loupe.width, loupe.height);
    ctx.setTransform(s, 0, 0, s, -(c.x - span / 2) * s, -(c.y - span / 2) * s);
    ctx.drawImage(photo, 0, 0);
    ctx.lineWidth = (1.5 * dpr) / s;
    ctx.strokeStyle = '#3ddc84';
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const m = loupe.width / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = dpr;
    ctx.beginPath();
    ctx.moveTo(m - 10 * dpr, m); ctx.lineTo(m + 10 * dpr, m);
    ctx.moveTo(m, m - 10 * dpr); ctx.lineTo(m, m + 10 * dpr);
    ctx.stroke();
  }

  function updatePreview() {
    if (!warp) return;
    try {
      const c = warp(pts);
      previewUrl = c.toDataURL('image/jpeg', 0.8);
    } catch (err) {
      console.error(err);
    }
  }

  function useAuto() {
    if (!autoCorners) return;
    pts = autoCorners.map((p) => ({ ...p }));
    updatePreview();
  }

  function useWhole() {
    const m = Math.min(W, H) * 0.02;
    pts = [{ x: m, y: m }, { x: W - m, y: m }, { x: W - m, y: H - m }, { x: m, y: H - m }];
    updatePreview();
  }

  updatePreview();
  onDestroy(() => { photoUrl = null; });
</script>

<section class="panel corner-editor">
  <h2>Ecken der Karte festlegen</h2>
  {#if !found}
    <p class="hint warn">Die Karte wurde nicht sicher gefunden. Zieh die Punkte auf die vier Ecken.</p>
  {:else}
    <p class="hint">Passt der grüne Rahmen? Sonst die Punkte auf die Ecken ziehen, gern auch neben dem Punkt anfassen.</p>
  {/if}

  <div class="ce-stage" style:aspect-ratio="{W} / {H}" style:--ratio={W / H}>
    <img src={photoUrl} alt="Foto der Karte" draggable="false" />
    <svg
      bind:this={box}
      viewBox="0 0 {W} {H}"
      role="application"
      aria-label="Kartenecken verschieben"
      onpointerdown={onDown}
      onpointermove={onMove}
      onpointerup={onUp}
      onpointercancel={onUp}
    >
      <path class="ce-shade" fill-rule="evenodd" d="M0 0H{W}V{H}H0Z M{outline.replaceAll(' ', ' L')}Z" />
      <polygon class="ce-outline" points={outline} style:stroke-width={2 * k} />
      {#each pts as p, i}
        <circle class="ce-grip" cx={p.x} cy={p.y} r={22 * k} />
        <circle class="ce-handle" class:active={active === i} cx={p.x} cy={p.y} r={(active === i ? 5 : 9) * k} style:stroke-width={2.5 * k} />
      {/each}
    </svg>
    <canvas class="ce-loupe" class:left={loupeLeft} class:hidden={active < 0} bind:this={loupe} style:width="{LOUPE}px" style:height="{LOUPE}px"></canvas>
  </div>

  <div class="ce-bottom">
    {#if previewUrl}
      <img class="ce-preview" src={previewUrl} alt="Vorschau des Zuschnitts" />
    {/if}
    <div class="ce-actions">
      <button class="button" onclick={() => onconfirm(pts.map((p) => ({ ...p })))}>Zuschnitt übernehmen</button>
      <div class="ce-row">
        {#if autoCorners}<button class="button secondary" onclick={useAuto}>Automatisch</button>{/if}
        <button class="button secondary" onclick={useWhole}>Ganzes Foto</button>
      </div>
      <button class="linklike" onclick={oncancel}>Abbrechen</button>
    </div>
  </div>
  {#if onalwaysshow}
    <label class="ce-check">
      <input type="checkbox" checked={alwaysShow} onchange={(e) => onalwaysshow(e.currentTarget.checked)} />
      Ecken vor jedem Erkennen zeigen
    </label>
  {/if}
</section>
