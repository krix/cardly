const TRACKING_PARAMS = new Set([
  'gclid',
  'fbclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'mkcid',
  'mkrid',
  'campid',
  'customid',
  'toolid',
  'siteid',
  'adgroupid',
  'adid',
  '_trkparms',
  '_trksid',
  'hash',
  'epid',
]);

function isTrackingParam(name: string): boolean {
  const key = name.toLowerCase();
  return key.startsWith('utm_') || TRACKING_PARAMS.has(key);
}

/**
 * Normalisiert eine URL für den Quellenabgleich: Host klein, `www.` weg,
 * Fragment und Tracking-Parameter entfernt, übrige Parameter sortiert.
 */
export function canonicalizeUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  url.hash = '';
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, '');

  const kept = [...url.searchParams.entries()]
    .filter(([name]) => !isTrackingParam(name))
    .sort(([a, av], [b, bv]) => (a === b ? av.localeCompare(bv) : a.localeCompare(b)));

  url.search = new URLSearchParams(kept).toString();

  if (url.pathname !== '/') {
    url.pathname = url.pathname.replace(/\/+$/, '');
  }

  return url.toString();
}

export interface GroundingSource {
  url: string;
  canonical: string;
  title?: string;
}

export interface GroundingEvidence {
  sources: GroundingSource[];
  queries: string[];
}

function addSource(
  map: Map<string, GroundingSource>,
  candidate: unknown,
  title?: unknown,
): void {
  if (typeof candidate !== 'string' || !candidate.trim()) return;
  const canonical = canonicalizeUrl(candidate);
  if (!canonical || map.has(canonical)) return;
  map.set(canonical, {
    url: candidate.trim(),
    canonical,
    ...(typeof title === 'string' && title.trim() ? { title: title.trim() } : {}),
  });
}

/**
 * Liest Quellen aus beiden Gemini-Antwortformen:
 * - Generate-Content: `groundingMetadata.groundingChunks[].web.uri`
 * - Interactions/Annotations: `url_citation`-Einträge
 */
export function extractGrounding(metadata: unknown): GroundingEvidence {
  const sources = new Map<string, GroundingSource>();
  const queries = new Set<string>();

  function visit(value: unknown, depth: number): void {
    if (depth > 6 || value === null || typeof value !== 'object') return;

    if (Array.isArray(value)) {
      for (const entry of value) visit(entry, depth + 1);
      return;
    }

    const record = value as Record<string, unknown>;

    if (Array.isArray(record.webSearchQueries)) {
      for (const query of record.webSearchQueries) {
        if (typeof query === 'string' && query.trim()) queries.add(query.trim());
      }
    }

    if (Array.isArray(record.groundingChunks)) {
      for (const chunk of record.groundingChunks) {
        if (chunk && typeof chunk === 'object') {
          const entry = chunk as Record<string, unknown>;
          const web = entry.web as Record<string, unknown> | undefined;
          if (web) addSource(sources, web.uri, web.title);
          const retrieved = entry.retrievedContext as Record<string, unknown> | undefined;
          if (retrieved) addSource(sources, retrieved.uri, retrieved.title);
        }
      }
    }

    if (record.url_citation && typeof record.url_citation === 'object') {
      const citation = record.url_citation as Record<string, unknown>;
      addSource(sources, citation.url ?? citation.uri, citation.title);
    }

    if (record.type === 'url_citation') {
      addSource(sources, record.url ?? record.uri, record.title);
    }

    if (Array.isArray(record.annotations)) {
      for (const annotation of record.annotations) visit(annotation, depth + 1);
    }

    for (const nested of Object.values(record)) {
      if (nested && typeof nested === 'object') visit(nested, depth + 1);
    }
  }

  visit(metadata, 0);

  return { sources: [...sources.values()], queries: [...queries] };
}

/**
 * Prüft, ob eine vom Modell genannte Verkaufs-URL tatsächlich in den
 * Grounding-Quellen vorkommt. Verglichen wird die kanonisierte Form (ohne
 * Tracking-Parameter, Fragment und `www.`), damit dieselbe Seite zuverlässig
 * erkannt wird – aber keine andere Ressource desselben Hosts.
 */
export function matchSource(url: string, sources: GroundingSource[]): GroundingSource | null {
  const canonical = canonicalizeUrl(url);
  if (!canonical) return null;
  return sources.find((source) => source.canonical === canonical) ?? null;
}
