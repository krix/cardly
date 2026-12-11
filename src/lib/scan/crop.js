/**
 * Finds the trading card in a photo and returns a perspective-corrected,
 * upright crop. Only this crop is used for recognition.
 *
 * Works on any canvas-like source; `cv` is OpenCV.js (passed in for testability).
 */

// Match Attax cards are standard trading-card size, 63 x 88 mm.
export const CARD_W = 630;
export const CARD_H = 880;
const DETECT_MAX = 900; // detection runs on a downscaled copy

/**
 * Orders 4 points clockwise as top-left, top-right, bottom-right, bottom-left.
 * Sorting by angle around the centre also works for cards rotated by ~45°,
 * where sorting by x+y / y-x picks the same point twice.
 */
export function orderCorners(pts) {
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const sorted = [...pts].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  let start = 0;
  sorted.forEach((p, i) => { if (p.x + p.y < sorted[start].x + sorted[start].y) start = i; });
  return [...sorted.slice(start), ...sorted.slice(0, start)];
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function matToPoints(mat) {
  const pts = [];
  for (let i = 0; i < mat.rows; i++) pts.push({ x: mat.data32S[i * 2], y: mat.data32S[i * 2 + 1] });
  return pts;
}

/** Returns the 4 card corners in source coordinates, or null. */
export function findCardQuad(cv, src) {
  const scale = Math.min(1, DETECT_MAX / Math.max(src.cols, src.rows));
  const small = new cv.Mat();
  cv.resize(src, small, new cv.Size(Math.round(src.cols * scale), Math.round(src.rows * scale)), 0, 0, cv.INTER_AREA);
  const gray = new cv.Mat();
  cv.cvtColor(small, gray, cv.COLOR_RGBA2GRAY);
  cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
  const minArea = small.cols * small.rows * 0.12;
  const maxArea = small.cols * small.rows * 0.95; // the whole frame is not a card
  const kernel = cv.Mat.ones(5, 5, cv.CV_8U);
  let quad = null;

  // Two passes: edges (card on any background), then Otsu threshold (low-contrast edges).
  for (const pass of ['canny', 'otsu']) {
    const bin = new cv.Mat();
    if (pass === 'canny') {
      cv.Canny(gray, bin, 40, 120);
      cv.dilate(bin, bin, kernel, new cv.Point(-1, -1), 2);
    } else {
      cv.threshold(gray, bin, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
      cv.morphologyEx(bin, bin, cv.MORPH_CLOSE, kernel);
    }
    const contours = new cv.MatVector();
    const hierarchy = new cv.Mat();
    cv.findContours(bin, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    let best = null;
    for (let i = 0; i < contours.size(); i++) {
      const c = contours.get(i);
      const area = cv.contourArea(c);
      if (area < minArea || area > maxArea || (best && area <= best.area)) { c.delete(); continue; }
      const hull = new cv.Mat();
      cv.convexHull(c, hull);
      const approx = new cv.Mat();
      cv.approxPolyDP(hull, approx, 0.03 * cv.arcLength(hull, true), true);
      let pts = null;
      if (approx.rows === 4) {
        pts = matToPoints(approx);
      } else {
        // Rounded corners or a finger over an edge: fall back to the min-area rectangle.
        const rect = cv.minAreaRect(hull);
        const rectArea = rect.size.width * rect.size.height;
        if (area / rectArea > 0.85) pts = cv.RotatedRect.points(rect).map((p) => ({ x: p.x, y: p.y }));
      }
      if (pts) best = { area, pts };
      hull.delete(); approx.delete(); c.delete();
    }
    contours.delete(); hierarchy.delete(); bin.delete();
    if (best) { quad = best.pts; break; }
  }
  small.delete(); gray.delete(); kernel.delete();
  if (!quad) return null;
  return orderCorners(quad.map((p) => ({ x: p.x / scale, y: p.y / scale })));
}

/** Warps the quad to an upright card image (portrait). Returns a cv.Mat (caller deletes). */
export function warpCard(cv, src, corners) {
  let [tl, tr, br, bl] = corners;
  // Landscape quad: card lies sideways, rotate corner order so the output is portrait.
  if (dist(tl, tr) + dist(bl, br) > dist(tl, bl) + dist(tr, br)) [tl, tr, br, bl] = [bl, tl, tr, br];
  const from = cv.matFromArray(4, 1, cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y]);
  const to = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, CARD_W, 0, CARD_W, CARD_H, 0, CARD_H]);
  const m = cv.getPerspectiveTransform(from, to);
  const out = new cv.Mat();
  cv.warpPerspective(src, out, m, new cv.Size(CARD_W, CARD_H), cv.INTER_LINEAR, cv.BORDER_REPLICATE);
  from.delete(); to.delete(); m.delete();
  return out;
}

/**
 * Crops the card out of an image element/canvas/bitmap.
 * Returns { canvas, found, corners }. If no card is found, the centre of the photo is used.
 */
export function cropCard(cv, source) {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext('2d').drawImage(source, 0, 0);
  const src = cv.imread(canvas);
  let corners = findCardQuad(cv, src);
  const found = !!corners;
  if (!corners) {
    // Assume the card fills most of the frame, centred, in card proportions.
    const h = Math.min(src.rows * 0.9, (src.cols * 0.9 * CARD_H) / CARD_W);
    const w = (h * CARD_W) / CARD_H;
    const x = (src.cols - w) / 2, y = (src.rows - h) / 2;
    corners = [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  }
  const out = warpCard(cv, src, corners);
  const result = document.createElement('canvas');
  cv.imshow(result, out);
  src.delete(); out.delete();
  return { canvas: result, found, corners };
}
