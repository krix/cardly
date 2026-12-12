/**
 * Finds the trading card in a photo and returns a perspective-corrected,
 * upright crop. Only this crop is used for recognition.
 *
 * Detection collects candidate outlines from several binarisations, snaps each
 * side onto the strongest nearby edge in the photo (so rounded corners and the
 * thickened edge mask do not pull the corners off), and scores candidates by
 * how much they look like a card: 63 x 88 mm proportions, right angles,
 * straight well-supported edges, and size.
 *
 * Works on any canvas-like source; `cv` is OpenCV.js (passed in for testability).
 */

// Match Attax cards are standard trading-card size, 63 x 88 mm.
export const CARD_W = 630;
export const CARD_H = 880;
export const CARD_RATIO = CARD_W / CARD_H; // 0.716
const DETECT_MAX = 900; // detection runs on a downscaled copy
/** Detections scoring below this are shown as "not sure" and the corner editor opens. */
export const CONFIDENT_SCORE = 0.45;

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

function polyArea(q) {
  let a = 0;
  for (let i = 0; i < q.length; i++) {
    const p = q[i], n = q[(i + 1) % q.length];
    a += p.x * n.y - n.x * p.y;
  }
  return Math.abs(a) / 2;
}

/** True if the quad (in order) is convex and not self-intersecting. */
export function isConvexQuad(q) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-9) return false;
    if (sign && Math.sign(cross) !== sign) return false;
    sign = Math.sign(cross);
  }
  return true;
}

/**
 * Short side / long side of a quad, averaged over opposite sides.
 * Perspective makes this an estimate, but a card seen from roughly above stays near 0.72.
 */
export function quadRatio(q) {
  const a = (dist(q[0], q[1]) + dist(q[2], q[3])) / 2;
  const b = (dist(q[1], q[2]) + dist(q[3], q[0])) / 2;
  return Math.min(a, b) / Math.max(a, b);
}

/** 1 for card proportions, falling off for squares and long strips. */
export function aspectScore(q) {
  const r = quadRatio(q);
  return Math.exp(-(((r - CARD_RATIO) / 0.11) ** 2));
}

/** 1 for right angles, 0 once any corner is off by 35° or more. */
function angleScore(q) {
  let worst = 0;
  for (let i = 0; i < 4; i++) {
    const p = q[(i + 3) % 4], c = q[i], n = q[(i + 1) % 4];
    const a1 = Math.atan2(p.y - c.y, p.x - c.x), a2 = Math.atan2(n.y - c.y, n.x - c.x);
    let d = Math.abs(a1 - a2);
    if (d > Math.PI) d = 2 * Math.PI - d;
    worst = Math.max(worst, Math.abs(d - Math.PI / 2));
  }
  return Math.max(0, 1 - worst / ((35 * Math.PI) / 180));
}

/** Total-least-squares line through points: { x, y (a point), dx, dy (unit direction) }. */
function fitLine(pts) {
  const n = pts.length;
  let mx = 0, my = 0;
  for (const p of pts) { mx += p.x; my += p.y; }
  mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0;
  for (const p of pts) { const dx = p.x - mx, dy = p.y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  return { x: mx, y: my, dx: Math.cos(angle), dy: Math.sin(angle) };
}

const lineDist = (l, p) => Math.abs((p.x - l.x) * l.dy - (p.y - l.y) * l.dx);

function intersect(l1, l2) {
  const det = l1.dx * l2.dy - l1.dy * l2.dx;
  if (Math.abs(det) < 1e-6) return null;
  const t = ((l2.x - l1.x) * l2.dy - (l2.y - l1.y) * l2.dx) / det;
  return { x: l1.x + t * l1.dx, y: l1.y + t * l1.dy };
}

/**
 * Snaps each side of the quad onto the strongest edge within `reach` pixels
 * (measured along the side's normal) and intersects the fitted lines.
 * Returns { quad, support } where support (0..1) is the share of samples that
 * found a clear edge lying on the fitted line.
 */
function refineQuad(quad, grad, reach) {
  const { gx, gy, w, h } = grad;
  const lines = [];
  let supported = 0, total = 0;
  for (let k = 0; k < 4; k++) {
    const p = quad[k], q = quad[(k + 1) % 4];
    const len = dist(p, q);
    const ux = (q.x - p.x) / len, uy = (q.y - p.y) / len;
    const nx = -uy, ny = ux;
    const samples = 48;
    const found = [];
    let signSum = 0;
    for (let i = 0; i < samples; i++) {
      // Skip the ends: rounded card corners do not lie on the side's line.
      const t = 0.1 + (0.8 * i) / (samples - 1);
      const bx = p.x + ux * len * t, by = p.y + uy * len * t;
      // Gradient profile across the side. The normal points into the card
      // (corners are clockwise), so the profile starts outside.
      const prof = [];
      let best = 0;
      for (let s = -reach; s <= reach; s += 0.5) {
        const x = Math.round(bx + nx * s), y = Math.round(by + ny * s);
        const g = x < 1 || y < 1 || x >= w - 1 || y >= h - 1 ? 0 : gx[y * w + x] * nx + gy[y * w + x] * ny;
        prof.push({ s, g });
        best = Math.max(best, Math.abs(g));
      }
      if (best <= 60) continue;
      // Take the outermost strong edge, not the strongest: the print on the card
      // (frames, white borders) often has more contrast than the card's own edge.
      for (let j = 0; j < prof.length; j++) {
        const a = Math.abs(prof[j].g);
        if (a < 0.5 * best || a < Math.abs(prof[j + 1]?.g ?? 0)) continue;
        const sign = Math.sign(prof[j].g);
        found.push({ x: bx + nx * prof[j].s, y: by + ny * prof[j].s, sign });
        signSum += sign;
        break;
      }
    }
    total += samples;
    // The card edge has one contrast direction along the whole side (card lighter
    // or darker than the background); drop samples that latched onto the opposite.
    const sign = Math.sign(signSum) || 1;
    let pts = found.filter((f) => f.sign === sign);
    if (pts.length < samples * 0.25) { lines.push(null); continue; }
    let line = fitLine(pts);
    for (let iter = 0; iter < 2; iter++) {
      const res = pts.map((pt) => lineDist(line, pt)).sort((a, b) => a - b);
      const tol = Math.max(1.2, 2.5 * res[Math.floor(res.length / 2)]);
      const inl = pts.filter((pt) => lineDist(line, pt) <= tol);
      if (inl.length < samples * 0.25) break;
      pts = inl;
      line = fitLine(pts);
    }
    supported += pts.length;
    lines.push(line);
  }
  const out = quad.map((c, k) => {
    const a = lines[(k + 3) % 4], b = lines[k];
    const pt = a && b ? intersect(a, b) : null;
    // Ignore wild jumps (nearly parallel lines, wrong edge).
    return pt && dist(pt, c) < reach * 3 ? pt : c;
  });
  return { quad: out, support: supported / total };
}

/** Sobel gradients of the (blurred) grey image, as plain arrays for fast sampling. */
function gradients(cv, gray) {
  const dx = new cv.Mat(), dy = new cv.Mat();
  cv.Sobel(gray, dx, cv.CV_32F, 1, 0, 3);
  cv.Sobel(gray, dy, cv.CV_32F, 0, 1, 3);
  const grad = { gx: Float32Array.from(dx.data32F), gy: Float32Array.from(dy.data32F), w: gray.cols, h: gray.rows };
  dx.delete(); dy.delete();
  return grad;
}

function matToPoints(mat) {
  const pts = [];
  for (let i = 0; i < mat.rows; i++) pts.push({ x: mat.data32S[i * 2], y: mat.data32S[i * 2 + 1] });
  return pts;
}

/** Binary masks whose outer contours may outline the card. */
function* masks(cv, gray) {
  const kernel = cv.Mat.ones(5, 5, cv.CV_8U);
  const bin = new cv.Mat();
  try {
    for (const [lo, hi] of [[30, 90], [60, 180]]) {
      cv.Canny(gray, bin, lo, hi);
      cv.dilate(bin, bin, kernel, new cv.Point(-1, -1), 2);
      yield bin;
    }
    for (const inv of [false, true]) {
      cv.threshold(gray, bin, 0, 255, (inv ? cv.THRESH_BINARY_INV : cv.THRESH_BINARY) + cv.THRESH_OTSU);
      cv.morphologyEx(bin, bin, cv.MORPH_OPEN, kernel);
      cv.morphologyEx(bin, bin, cv.MORPH_CLOSE, kernel);
      yield bin;
    }
  } finally {
    bin.delete(); kernel.delete();
  }
}

/** Outer contours of a mask that could be the card, as rough quads. */
function roughQuads(cv, bin, minArea, maxArea) {
  const out = [];
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  const work = bin.clone();
  cv.findContours(work, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
  for (let i = 0; i < contours.size(); i++) {
    const c = contours.get(i);
    const area = cv.contourArea(c);
    if (area >= minArea && area <= maxArea) {
      const hull = new cv.Mat();
      cv.convexHull(c, hull);
      const peri = cv.arcLength(hull, true);
      let pts = null;
      for (const eps of [0.02, 0.035, 0.05]) {
        const approx = new cv.Mat();
        cv.approxPolyDP(hull, approx, eps * peri, true);
        if (approx.rows === 4) pts = matToPoints(approx);
        approx.delete();
        if (pts) break;
      }
      let loose = false;
      if (!pts) {
        // Rounded corners or a finger over an edge: start from the min-area
        // rectangle; edge snapping then restores the perspective.
        const rect = cv.minAreaRect(hull);
        pts = cv.RotatedRect.points(rect).map((p) => ({ x: p.x, y: p.y }));
        loose = true;
      }
      out.push({ pts: orderCorners(pts), area, loose });
      hull.delete();
    }
    c.delete();
  }
  contours.delete(); hierarchy.delete(); work.delete();
  return out;
}

/**
 * Finds the card. Returns { corners, score } in source coordinates (score 0..1),
 * or null when nothing card-like is in the photo.
 */
export function detectCard(cv, src) {
  const scale = Math.min(1, DETECT_MAX / Math.max(src.cols, src.rows));
  const small = new cv.Mat();
  cv.resize(src, small, new cv.Size(Math.round(src.cols * scale), Math.round(src.rows * scale)), 0, 0, cv.INTER_AREA);
  const gray = new cv.Mat();
  cv.cvtColor(small, gray, small.channels() === 4 ? cv.COLOR_RGBA2GRAY : cv.COLOR_RGB2GRAY);
  cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
  const frame = small.cols * small.rows;
  const grad = gradients(cv, gray);
  let best = null;
  const seen = [];
  for (const bin of masks(cv, gray)) {
    for (const cand of roughQuads(cv, bin, frame * 0.03, frame * 0.97)) {
      // The same outline often comes out of several masks; refine it once.
      if (seen.some((s) => s.every((p, i) => dist(p, cand.pts[i]) < 4))) continue;
      seen.push(cand.pts);
      let quad = cand.pts;
      const side = Math.min(dist(quad[0], quad[1]), dist(quad[1], quad[2]));
      let support = 0;
      for (const reach of cand.loose ? [Math.max(8, side * 0.08), 5] : [12, 4]) {
        ({ quad, support } = refineQuad(quad, grad, reach));
      }
      quad = orderCorners(quad);
      if (!isConvexQuad(quad)) continue;
      const area = polyArea(quad);
      if (area < frame * 0.03) continue;
      // Outline must fill the quad: a card is a solid shape, not an L or a blob.
      const fill = Math.min(1, cand.area / area);
      const fillScore = Math.max(0, (fill - 0.7) / 0.3);
      const score = aspectScore(quad) * angleScore(quad) * Math.min(1, support * 1.25) * fillScore
        * (0.6 + 0.4 * Math.sqrt(Math.min(1, area / (frame * 0.5))));
      if (!best || score > best.score) best = { quad, score };
    }
  }
  small.delete(); gray.delete();
  if (!best || best.score < 0.08) return null;
  return { corners: best.quad.map((p) => ({ x: p.x / scale, y: p.y / scale })), score: best.score };
}

/** Returns the 4 card corners in source coordinates, or null. */
export function findCardQuad(cv, src) {
  return detectCard(cv, src)?.corners ?? null;
}

/** A centred, card-shaped default outline (used when no card was found). */
export function defaultCorners(width, height) {
  const h = Math.min(height * 0.8, (width * 0.8) / CARD_RATIO);
  const w = h * CARD_RATIO;
  const x = (width - w) / 2, y = (height - h) / 2;
  return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
}

/** Warps the quad to an upright card image (portrait). Returns a cv.Mat (caller deletes). */
export function warpCard(cv, src, corners) {
  let [tl, tr, br, bl] = orderCorners(corners);
  // Landscape quad: card lies sideways, rotate corner order so the output is portrait.
  if (dist(tl, tr) + dist(bl, br) > dist(tl, bl) + dist(tr, br)) [tl, tr, br, bl] = [bl, tl, tr, br];
  const from = cv.matFromArray(4, 1, cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y]);
  const to = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, CARD_W, 0, CARD_W, CARD_H, 0, CARD_H]);
  const m = cv.getPerspectiveTransform(from, to);
  const out = new cv.Mat();
  cv.warpPerspective(src, out, m, new cv.Size(CARD_W, CARD_H), cv.INTER_CUBIC, cv.BORDER_REPLICATE);
  from.delete(); to.delete(); m.delete();
  return out;
}

/** Finds the card corners in a canvas. Returns { corners, found, score }. */
export function locateCard(cv, canvas) {
  const src = cv.imread(canvas);
  try {
    const hit = detectCard(cv, src);
    if (hit) return { corners: hit.corners, score: hit.score, found: hit.score >= CONFIDENT_SCORE };
    return { corners: defaultCorners(src.cols, src.rows), score: 0, found: false };
  } finally {
    src.delete();
  }
}

/** Cuts the card at the given corners out of a canvas; returns a new canvas. */
export function warpToCanvas(cv, canvas, corners) {
  const src = cv.imread(canvas);
  const out = warpCard(cv, src, corners);
  const result = document.createElement('canvas');
  cv.imshow(result, out);
  src.delete(); out.delete();
  return result;
}

function toCanvas(source) {
  if (source instanceof HTMLCanvasElement) return source;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext('2d').drawImage(source, 0, 0);
  return canvas;
}

/**
 * Crops the card out of an image element/canvas/bitmap.
 * Returns { canvas, found, corners, score }. Pass `corners` to skip detection
 * (corners set by hand).
 */
export function cropCard(cv, source, corners = null) {
  const canvas = toCanvas(source);
  const loc = corners ? { corners, found: true, score: 1 } : locateCard(cv, canvas);
  return { ...loc, canvas: warpToCanvas(cv, canvas, loc.corners) };
}
