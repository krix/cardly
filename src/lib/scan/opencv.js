/**
 * Lazy loader for OpenCV.js (~10 MB). Only loaded when the user scans a card,
 * then kept in the service worker's runtime cache for offline use.
 *
 * Loaded as a classic script (copied to public/vendor by scripts/copy-vendor.js):
 * the Emscripten module is a "thenable", and bundler interop around it ends in
 * an endless promise loop.
 */
let cvPromise;

function whenReady(cv, resolve) {
  const done = () => {
    // Hide `then`, otherwise resolving a promise with the module loops forever.
    Object.defineProperty(cv, 'then', { value: undefined, configurable: true, writable: true });
    resolve(cv);
  };
  if (cv.Mat) done();
  else cv.onRuntimeInitialized = done;
}

export function loadOpenCV() {
  cvPromise ??= new Promise((resolve, reject) => {
    if (globalThis.cv) return whenReady(globalThis.cv, resolve);
    const script = document.createElement('script');
    script.src = import.meta.env.BASE_URL + 'vendor/opencv.js';
    script.async = true;
    script.onload = () => (globalThis.cv ? whenReady(globalThis.cv, resolve) : reject(new Error('OpenCV.js nicht verfügbar.')));
    script.onerror = () => reject(new Error('Bildverarbeitung konnte nicht geladen werden (offline?).'));
    document.head.appendChild(script);
  });
  cvPromise.catch(() => (cvPromise = null));
  return cvPromise;
}
