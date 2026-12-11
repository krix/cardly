import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the app under /<repo>/. Override with BASE_PATH if needed.
const base = process.env.BASE_PATH ?? '/cardly/';

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev') },
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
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
        runtimeCaching: [
          {
            // Catalog JSON: use the network when online, fall back to cache offline.
            urlPattern: ({ url }) => url.pathname.includes('/catalog/') && url.pathname.endsWith('.json'),
            handler: 'NetworkFirst',
            options: { cacheName: 'cardly-catalog', networkTimeoutSeconds: 4 }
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
