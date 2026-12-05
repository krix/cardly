import { copyFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// GitHub Pages has no SPA fallback. Serving a copy of index.html as 404.html
// lets React Router handle deep links such as /cardly/karte/<id>.
const indexPath = resolve('dist', 'index.html');
const fallbackPath = resolve('dist', '404.html');

if (!existsSync(indexPath)) {
  console.error('dist/index.html fehlt. Bitte zuerst den Build ausführen.');
  process.exit(1);
}

copyFileSync(indexPath, fallbackPath);
console.info('SPA-Fallback geschrieben: dist/404.html');
