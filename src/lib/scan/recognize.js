import { loadOpenCV } from './opencv.js';
import { cropCard, locateCard, warpToCanvas } from './crop.js';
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

export async function cropPhoto(photo, corners = null) {
  const cv = await loadOpenCV();
  return cropCard(cv, photo, corners);
}

/** Finds the card corners in the photo: { corners, found, score }. */
export async function locatePhoto(photo) {
  return locateCard(await loadOpenCV(), photo);
}

/** Cuts the card at the given corners (OpenCV must be loaded, e.g. by locatePhoto). */
export async function cropAt(photo, corners) {
  return warpToCanvas(await loadOpenCV(), photo, corners);
}

/**
 * Picks the better of two readings (upright vs. turned 180°): a catalog match
 * wins; without one, the reading that looks more like real text wins.
 */
export function betterReading(a, b) {
  const sa = a.ranked[0]?.score ?? 0;
  const sb = b.ranked[0]?.score ?? 0;
  if (Math.abs(sa - sb) >= 1) return sa > sb ? a : b;
  return b.quality > a.quality ? b : a;
}

/**
 * Reads the crop in both orientations (the crop can't know which way is up
 * when the card lay sideways or upside down) and ranks catalog cards.
 * @param onStep optional progress callback(text)
 */
export async function recognize(crop, cards, onStep = () => {}) {
  onStep('Lese Text auf der Karte …');
  const read = async (canvas, rotated) => {
    const { text, quality } = await readText(canvas);
    return { text, quality, ranked: rankCandidates(text, cards), rotated, canvas };
  };
  let best = await read(crop, false);
  if (!isConfident(best.ranked)) {
    onStep('Prüfe, ob die Karte auf dem Kopf steht …');
    best = betterReading(best, await read(rotate180(crop), true));
  }
  return { ...best, confident: isConfident(best.ranked) };
}
