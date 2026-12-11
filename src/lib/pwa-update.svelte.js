// Service worker registration and update handling.
//
// The installed PWA keeps serving the cached version until a new service worker
// takes over. Browsers (iOS in particular) check for a new service worker only
// rarely, so we check ourselves: on start, whenever the app comes back to the
// foreground, when the device goes online again, and every 30 minutes.
// When a new version is ready, `pwaUpdate.available` becomes true and the
// banner offers "Aktualisieren", which activates it and reloads the page.
import { registerSW } from 'virtual:pwa-register';

const CHECK_INTERVAL_MS = 30 * 60 * 1000;
const MIN_GAP_MS = 60 * 1000;

export const pwaUpdate = $state({ available: false, checking: false, lastCheck: null });

let registration;
let updateSW = async () => {};
let lastCheckAt = 0;

export async function checkForUpdate({ force = false } = {}) {
  if (!registration || pwaUpdate.checking) return pwaUpdate.available;
  if (!force && Date.now() - lastCheckAt < MIN_GAP_MS) return pwaUpdate.available;
  if (!navigator.onLine) return pwaUpdate.available;
  lastCheckAt = Date.now();
  pwaUpdate.checking = true;
  try {
    // Fetches sw.js bypassing the HTTP cache; installs the new worker if it changed.
    await registration.update();
  } catch {
    // Offline or server unreachable: try again later.
  } finally {
    pwaUpdate.checking = false;
    pwaUpdate.lastCheck = new Date();
  }
  // A newly found worker needs a moment to install before onNeedRefresh fires.
  return pwaUpdate.available || !!registration.installing || !!registration.waiting;
}

export function applyUpdate() {
  // Activates the waiting service worker (skipWaiting) and reloads the page once it controls it.
  return updateSW(true);
}

export function initPwaUpdates() {
  if (!('serviceWorker' in navigator)) return;
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      pwaUpdate.available = true;
    },
    onRegisteredSW(url, reg) {
      if (!reg) return;
      registration = reg;
      if (reg.waiting) pwaUpdate.available = true;
      checkForUpdate({ force: true });
      setInterval(() => checkForUpdate(), CHECK_INTERVAL_MS);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate();
      });
      window.addEventListener('online', () => checkForUpdate());
    },
    onRegisterError(err) {
      console.warn('Service worker registration failed', err);
    }
  });
}
