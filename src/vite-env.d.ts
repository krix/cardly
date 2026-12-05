/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Optional absolute API origin, e.g. https://cardly-api.example.com. Empty = same origin. */
  readonly VITE_API_BASE_URL?: string;
  /** "true" runs recognition and pricing fully in the browser with clearly labelled demo data. */
  readonly VITE_STATIC_DEMO?: string;
}
