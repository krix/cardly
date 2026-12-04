import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const iconsDir = resolve(root, 'public', 'icons');

const CARD = `
  <g transform="translate(0 0) rotate(-7 256 256)">
    <rect x="158" y="76" width="196" height="360" rx="34" fill="#f3f1e8"/>
    <rect x="196" y="112" width="78" height="20" rx="10" fill="#a97a24"/>
    <path d="M196 316 L232 280 L258 302 L310 232 L342 262"
          stroke="#0c5b44" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <circle cx="318" cy="168" r="17" fill="#47cfa6"/>
  </g>
`;

function iconSvg({ size, maskable }) {
  const scale = maskable ? 0.78 : 1;
  const offset = (512 - 512 * scale) / 2;
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${maskable ? 0 : 116}" fill="#0c231a"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})">
    ${CARD}
  </g>
</svg>`;
}

async function render(svg, size, target) {
  await sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toFile(target);
}

await mkdir(iconsDir, { recursive: true });

await render(iconSvg({ size: 192, maskable: false }), 192, resolve(iconsDir, 'icon-192.png'));
await render(iconSvg({ size: 512, maskable: false }), 512, resolve(iconsDir, 'icon-512.png'));
await render(iconSvg({ size: 512, maskable: true }), 512, resolve(iconsDir, 'icon-maskable-512.png'));
await render(iconSvg({ size: 180, maskable: false }), 180, resolve(root, 'public', 'apple-touch-icon.png'));

const favicon = await sharp(Buffer.from(iconSvg({ size: 32, maskable: false })))
  .resize(32, 32)
  .png()
  .toBuffer();
await sharp(favicon).toFile(resolve(root, 'public', 'favicon-32.png'));

console.log('Cardly icons generated.');
