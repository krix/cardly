import { loadOpenCV } from './opencv.js';
import { cropCard } from './crop.js';
import { readText, rotate180 } from './ocr.js';
import { rankCandidates, isConfident } from './match.js';

const MAX_INPUT = 2000; // px, long side; phone photos are much larger than needed

/** Decodes a photo file, honours EXIF orientation, downscales. */
export async function loadPhoto(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_INPUT / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  return canvas;
}

export async function cropPhoto(photo) {
  const cv = await loadOpenCV();
  return cropCard(cv, photo);
}

/**
 * Reads the crop and ranks catalog cards. Tries the crop upside down too
 * if the upright reading gives no confident match.
 * @param onStep optional progress callback(text)
 */
export async function recognize(crop, cards, onStep = () => {}) {
  onStep('Lese Text auf der Karte …');
  let best = null;
  for (const [i, canvas] of [crop, null].entries()) {
    const c = canvas ?? rotate180(crop);
    const { text } = await readText(c);
    const ranked = rankCandidates(text, cards);
    const top = ranked[0]?.score ?? 0;
    if (!best || top > (best.ranked[0]?.score ?? 0)) best = { text, ranked, rotated: i === 1, canvas: c };
    if (isConfident(ranked)) break;
    if (i === 0) onStep('Versuche die Karte gedreht …');
  }
  return { ...best, confident: isConfident(best.ranked) };
}
