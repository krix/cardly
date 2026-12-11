// Copies large browser libraries that must be loaded as classic scripts into public/vendor/.
// Runs automatically before `npm run dev` and `npm run build`.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const { version } = JSON.parse(readFileSync(new URL('node_modules/@techstark/opencv-js/package.json', root), 'utf8'));
mkdirSync(new URL('public/vendor/', root), { recursive: true });
copyFileSync(new URL('node_modules/@techstark/opencv-js/dist/opencv.js', root), new URL('public/vendor/opencv.js', root));
console.log(`OpenCV.js ${version} -> public/vendor/opencv.js`);
