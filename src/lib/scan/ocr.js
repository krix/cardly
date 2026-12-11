/**
 * On-device text recognition with Tesseract.js (WebAssembly). The engine and
 * language data are downloaded on first use and then cached for offline use.
 */
let workerPromise;

export function getOcrWorker() {
  workerPromise ??= import('tesseract.js').then(async ({ createWorker }) => {
    const worker = await createWorker('deu');
    // Cards have scattered text (name, club, number, labels), not paragraphs.
    await worker.setParameters({ tessedit_pageseg_mode: '11' });
    return worker;
  });
  workerPromise.catch(() => (workerPromise = null));
  return workerPromise;
}

/** Rotates a canvas by 180° (cards photographed upside down). */
export function rotate180(canvas) {
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d');
  ctx.translate(out.width, out.height);
  ctx.rotate(Math.PI);
  ctx.drawImage(canvas, 0, 0);
  return out;
}

/** Upscaled, greyscale, contrast-boosted copy: small print (card number) reads better. */
function prepare(canvas, scale = 1.5) {
  const out = document.createElement('canvas');
  out.width = Math.round(canvas.width * scale);
  out.height = Math.round(canvas.height * scale);
  const ctx = out.getContext('2d');
  ctx.filter = 'grayscale(1) contrast(1.4)';
  ctx.drawImage(canvas, 0, 0, out.width, out.height);
  return out;
}

/**
 * How much the result looks like real text: confident words of 3+ letters.
 * Upside-down text gives few and unsure words, so this tells the orientation.
 */
export function textQuality(words) {
  let q = 0;
  for (const w of words) {
    const letters = (w.text.match(/\p{L}/gu) ?? []).length;
    if (letters >= 3 && w.confidence >= 60) q += letters * (w.confidence / 100);
  }
  return q;
}

function wordsOf(data) {
  const words = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) words.push(...(l.words ?? []));
  return words;
}

/** Returns { text, confidence, quality } for a canvas. */
export async function readText(canvas) {
  const worker = await getOcrWorker();
  const { data } = await worker.recognize(prepare(canvas), {}, { text: true, blocks: true });
  return { text: data.text ?? '', confidence: data.confidence ?? 0, quality: textQuality(wordsOf(data)) };
}
