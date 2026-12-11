import { describe, it, expect, beforeAll } from 'vitest';
import { createRequire } from 'node:module';
import { findCardQuad, orderCorners, warpCard, CARD_W, CARD_H } from '../src/lib/scan/crop.js';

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
