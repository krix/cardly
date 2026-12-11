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

  it('returns null when there is no card', () => {
    const img = new cv.Mat(600, 800, cv.CV_8UC4, new cv.Scalar(40, 45, 50, 255));
    expect(findCardQuad(cv, img)).toBeNull();
    img.delete();
  });
});
