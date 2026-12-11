import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the app under /<repo>/. Override with BASE_PATH if needed.
const base = process.env.BASE_PATH ?? '/cardly/';

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
    // Shown in Settings so it is easy to see which build is running.
    __APP_BUILD__: JSON.stringify(
      `${new Date().toISOString().slice(0, 16).replace('T', ' ')}${process.env.GITHUB_SHA ? ' · ' + process.env.GITHUB_SHA.slice(0, 7) : ''}`
    )
  },
  plugins: [
    svelte(),
    VitePWA({
      // 'prompt': a new version waits until the user taps "Aktualisieren" in the
      // update banner (src/lib/pwa-update.svelte.js), so a running scan is never
      // interrupted by an automatic reload.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Cardly – Match Attax Sammlung',
        short_name: 'Cardly',
        description: 'Topps Match Attax Karten scannen, sammeln und bewerten.',
        lang: 'de',
        theme_color: '#0f3d2e',
        background_color: '#0b1512',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // OpenCV.js (~10 MB) is not precached; it is loaded on the first scan and cached below.
        globIgnores: ['**/vendor/**'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Catalog JSON: use the network when online, fall back to cache offline.
            urlPattern: ({ url }) => url.pathname.includes('/catalog/') && url.pathname.endsWith('.json'),
            handler: 'NetworkFirst',
            options: { cacheName: 'cardly-catalog', networkTimeoutSeconds: 4 }
          },
          {
            // Large scan libraries (OpenCV.js chunk), loaded on demand.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.includes('/vendor/'),
            handler: 'CacheFirst',
            options: { cacheName: 'cardly-scan-libs', expiration: { maxEntries: 4 } }
          },
          {
            // Tesseract.js worker, WebAssembly core and language data from jsDelivr.
            urlPattern: ({ url }) => url.origin === 'https://cdn.jsdelivr.net' && /tesseract/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'cardly-ocr', expiration: { maxEntries: 20 }, cacheableResponse: { statuses: [0, 200] } }
          },
          {
            // Catalog reference images: cache first, they rarely change.
            urlPattern: ({ url }) => url.pathname.includes('/catalog/') && /\.(png|jpe?g|webp)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'cardly-catalog-images', expiration: { maxEntries: 2000 } }
          }
        ]
      }
    })
  ],
  test: {
    environment: 'node',
    setupFiles: ['fake-indexeddb/auto']
  }
});
