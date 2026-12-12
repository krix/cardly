// Realistic-ish synthetic card photo for tests: rounded corners, printed frame, wood-like background, soft shadow, noise, perspective.
export function makePhoto(cv, opt) {
  const { w = 1500, h = 2000, corners, bg = [120, 90, 60], card = [235, 230, 220], seed = 1, shadow = true, bgTexture = true, innerFrame = true } = opt;
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const img = new cv.Mat(h, w, cv.CV_8UC4, new cv.Scalar(...bg, 255));
  if (bgTexture) for (let i = 0; i < 120; i++) {
    const y = Math.floor(rnd() * h), c = bg.map((v) => Math.max(0, Math.min(255, v + (rnd() - 0.5) * 50)));
    cv.line(img, new cv.Point(0, y), new cv.Point(w, y + (rnd() - 0.5) * 80), new cv.Scalar(...c, 255), 1 + Math.floor(rnd() * 6));
  }
  // card drawn flat at 630x880 with rounded corners, then perspective-warped
  const CW = 630, CH = 880, r = 30;
  const flat = new cv.Mat(CH, CW, cv.CV_8UC4, new cv.Scalar(0, 0, 0, 0));
  const fill = new cv.Scalar(...card, 255);
  cv.rectangle(flat, new cv.Point(r, 0), new cv.Point(CW - r, CH), fill, -1);
  cv.rectangle(flat, new cv.Point(0, r), new cv.Point(CW, CH - r), fill, -1);
  for (const [x, y] of [[r, r], [CW - r, r], [CW - r, CH - r], [r, CH - r]]) cv.circle(flat, new cv.Point(x, y), r, fill, -1);
  if (innerFrame) {
    cv.rectangle(flat, new cv.Point(28, 28), new cv.Point(CW - 28, CH - 28), new cv.Scalar(20, 40, 120, 255), -1);
    cv.rectangle(flat, new cv.Point(50, 120), new cv.Point(CW - 50, 600), new cv.Scalar(200, 60, 40, 255), -1);
    cv.rectangle(flat, new cv.Point(40, 700), new cv.Point(CW - 40, 820), new cv.Scalar(240, 240, 240, 255), -1);
  }
  const from = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, CW, 0, CW, CH, 0, CH]);
  const to = cv.matFromArray(4, 1, cv.CV_32FC2, corners.flatMap((p) => [p.x, p.y]));
  const m = cv.getPerspectiveTransform(from, to);
  const warped = new cv.Mat();
  cv.warpPerspective(flat, warped, m, new cv.Size(w, h), cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar(0, 0, 0, 0));
  if (shadow) {
    const sh = new cv.Mat(); const M = cv.matFromArray(2, 3, cv.CV_64F, [1, 0, 8, 0, 1, 10]);
    cv.warpAffine(warped, sh, M, new cv.Size(w, h));
    cv.GaussianBlur(sh, sh, new cv.Size(31, 31), 0);
    for (let i = 0; i < w * h; i++) { const f = 1 - 0.45 * sh.data[i * 4 + 3] / 255; for (let c = 0; c < 3; c++) img.data[i * 4 + c] *= f; }
    sh.delete(); M.delete();
  }
  for (let i = 0; i < w * h; i++) if (warped.data[i * 4 + 3] > 0) {
    const a = warped.data[i * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) img.data[i * 4 + c] = warped.data[i * 4 + c] * a + img.data[i * 4 + c] * (1 - a);
  }
  // sensor noise
  for (let i = 0; i < w * h * 4; i++) if ((i & 3) !== 3) img.data[i] = Math.max(0, Math.min(255, img.data[i] + (rnd() - 0.5) * 16));
  flat.delete(); warped.delete(); from.delete(); to.delete(); m.delete();
  return img;
}
