import { describe, it, expect, beforeAll } from 'vitest';
import { createRequire } from 'node:module';
import { findCardQuad, detectCard, orderCorners, warpCard, aspectScore, quadRatio, defaultCorners, isConvexQuad, CARD_W, CARD_H, CONFIDENT_SCORE } from '../src/lib/scan/crop.js';
import { makePhoto } from './helpers/synth-card.js';

let cv;
beforeAll(async () => {
  // Load via require so Vite does not transform the 10 MB file.
  const mod = createRequire(import.meta.url)('@techstark/opencv-js');
  cv = await new Promise((resolve) => {
    const done = () => { Object.defineProperty(mod, 'then', { value: undefined, configurable: true }); resolve(mod); };
    if (mod.Mat) done(); else mod.onRuntimeInitialized = done;
  });
}, 60000);

/** Dark background with a light, rotated card-shaped quad. */
function syntheticPhoto(corners, w = 1200, h = 900) {
  const img = new cv.Mat(h, w, cv.CV_8UC4, new cv.Scalar(40, 45, 50, 255));
  const pts = cv.matFromArray(4, 1, cv.CV_32SC2, corners.flatMap((p) => [p.x, p.y]));
  const vec = new cv.MatVector();
  vec.push_back(pts);
  cv.fillPoly(img, vec, new cv.Scalar(230, 220, 200, 255));
  pts.delete(); vec.delete();
  return img;
}

describe('orderCorners', () => {
  it('orders tl, tr, br, bl', () => {
    const o = orderCorners([{ x: 10, y: 100 }, { x: 100, y: 0 }, { x: 0, y: 0 }, { x: 110, y: 100 }]);
    expect(o).toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 110, y: 100 }, { x: 10, y: 100 }]);
  });
});

describe('findCardQuad', () => {
  it('finds a tilted card in a photo', () => {
    const corners = [{ x: 420, y: 120 }, { x: 830, y: 170 }, { x: 760, y: 780 }, { x: 350, y: 720 }];
    const img = syntheticPhoto(corners);
    const quad = findCardQuad(cv, img);
    expect(quad).not.toBeNull();
    quad.forEach((p, i) => {
      expect(Math.abs(p.x - corners[i].x)).toBeLessThan(15);
      expect(Math.abs(p.y - corners[i].y)).toBeLessThan(15);
    });
    const out = warpCard(cv, img, quad);
    expect([out.cols, out.rows]).toEqual([CARD_W, CARD_H]);
    img.delete(); out.delete();
  });

  for (const deg of [45, 85, 135, 172, -60]) {
    it(`crops a card rotated by ${deg}° (card fills the crop)`, () => {
      const cx = 600, cy = 450, w = 480, h = 670, r = (deg * Math.PI) / 180;
      const corners = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => ({
        x: Math.round(cx + (x * Math.cos(r) - y * Math.sin(r)) / 2),
        y: Math.round(cy + (x * Math.sin(r) + y * Math.cos(r)) / 2)
      }));
      const img = syntheticPhoto(corners);
      const quad = findCardQuad(cv, img);
      expect(quad).not.toBeNull();
      const out = warpCard(cv, img, quad);
      // Sample a 5x5 grid inside the crop: every point must be card, not background.
      for (let i = 1; i <= 5; i++) for (let j = 1; j <= 5; j++) {
        const px = out.ucharPtr(Math.round((out.rows * j) / 6), Math.round((out.cols * i) / 6));
        expect(px[0]).toBeGreaterThan(150);
      }
      img.delete(); out.delete();
    });
  }

  it('returns null when there is no card', () => {
    const img = new cv.Mat(600, 800, cv.CV_8UC4, new cv.Scalar(40, 45, 50, 255));
    expect(findCardQuad(cv, img)).toBeNull();
    img.delete();
  });
});

describe('findCardQuad on realistic photos', () => {
  // Half-size photos (750 x 1000) keep the test fast.
  const P = (a) => a.map(([x, y]) => ({ x: x / 2, y: y / 2 }));
  const scenes = {
    'tilted with perspective': P([[450, 450], [1050, 520], [1110, 1420], [360, 1380]]),
    'strong perspective': P([[520, 600], [980, 600], [1180, 1500], [320, 1500]]),
    'rotated': P([[620, 300], [1160, 612], [720, 1374], [180, 1062]]),
    'lying sideways': P([[200, 600], [1300, 640], [1280, 1430], [190, 1400]]),
    'small in the frame': P([[600, 800], [900, 820], [890, 1230], [590, 1220]]),
    'filling the frame': P([[120, 200], [1380, 240], [1400, 1850], [90, 1800]])
  };
  for (const [name, corners] of Object.entries(scenes)) {
    it(`finds the exact corners: ${name}`, () => {
      const img = makePhoto(cv, { corners, w: 750, h: 1000 });
      const hit = detectCard(cv, img);
      expect(hit).not.toBeNull();
      expect(hit.score).toBeGreaterThan(CONFIDENT_SCORE);
      const exp = orderCorners(corners);
      // Rounded corners and the printed frame must not pull the corners inwards.
      hit.corners.forEach((p, i) => expect(Math.hypot(p.x - exp[i].x, p.y - exp[i].y)).toBeLessThan(6));
      img.delete();
    }, 20000);
  }
});

describe('card shape helpers', () => {
  it('rates card proportions highest', () => {
    const rect = (w, h) => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
    expect(aspectScore(rect(630, 880))).toBeCloseTo(1, 5);
    expect(aspectScore(rect(880, 630))).toBeCloseTo(1, 5);
    expect(aspectScore(rect(500, 500))).toBeLessThan(0.2);
    expect(aspectScore(rect(300, 900))).toBeLessThan(0.1);
  });

  it('default outline is centred and card-shaped', () => {
    const q = defaultCorners(1000, 2000);
    expect(quadRatio(q)).toBeCloseTo(CARD_W / CARD_H, 5);
    expect((q[0].x + q[2].x) / 2).toBeCloseTo(500, 5);
    expect((q[0].y + q[2].y) / 2).toBeCloseTo(1000, 5);
  });

  it('detects self-intersecting quads', () => {
    expect(isConvexQuad([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }])).toBe(true);
    expect(isConvexQuad([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 10, y: 0 }, { x: 0, y: 10 }])).toBe(false);
  });
});
