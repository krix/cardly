/**
 * On-device text recognition with Tesseract.js (WebAssembly). The engine and
 * language data are downloaded on first use and then cached for offline use.
 */
let workerPromise;

export function getOcrWorker() {
  workerPromise ??= import('tesseract.js').then(({ createWorker }) => createWorker('deu'));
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

/** Returns { text, confidence } for a canvas. */
export async function readText(canvas) {
  const worker = await getOcrWorker();
  const { data } = await worker.recognize(canvas);
  return { text: data.text ?? '', confidence: data.confidence ?? 0 };
}
