import type { CardIdentity, VisionResult } from '@shared/schemas/card';
import type {
  ConditionBucket,
  PriceReport,
  PriceSample,
  PriceWindow,
} from '@shared/schemas/price';
import {
  buildCardKey,
  buildEbaySearchUrl,
  buildSearchQuery,
  conditionLabel,
} from '@shared/pricing/normalize';
import {
  calculatePriceStats,
  computeOutlierBounds,
  confidenceForStats,
  median,
  roundMoney,
} from '@shared/pricing/stats';

/**
 * Demo-Erkennung und Demo-Preise für rein statisches Hosting (z. B. GitHub
 * Pages). Es werden keine Fotos hochgeladen und keine externen APIs
 * aufgerufen. Alle Werte sind synthetisch und in der UI klar markiert.
 */

const DEMO_CARDS: Array<CardIdentity & { notes: string[] }> = [
  {
    player: 'Jude Bellingham',
    club: 'Real Madrid',
    manufacturer: 'Topps',
    set: 'Chrome UEFA Club Competitions',
    season: '2024/25',
    cardNumber: '1',
    variant: 'Base',
    language: 'Deutsch',
    conditionEstimate: 8,
    grading: 'Raw',
    notes: ['Statische Demo-Erkennung', 'Bitte alle Felder vor der Preisabfrage prüfen'],
  },
  {
    player: 'Lamine Yamal',
    club: 'FC Barcelona',
    manufacturer: 'Panini',
    set: 'Prizm La Liga',
    season: '2024/25',
    cardNumber: '189',
    variant: 'Refractor',
    language: 'Englisch',
    conditionEstimate: 9,
    grading: 'Raw',
    notes: ['Statische Demo-Erkennung', 'Refractor-Annahme basierend auf Glanz'],
  },
  {
    player: 'Jamal Musiala',
    club: 'Bayern München',
    manufacturer: 'Topps',
    set: 'Match Attax',
    season: '2023/24',
    cardNumber: '212',
    variant: 'Base',
    language: 'Deutsch',
    conditionEstimate: 7,
    grading: 'Raw',
    notes: ['Statische Demo-Erkennung', 'Leichte Kantenabnutzung angenommen'],
  },
  {
    player: 'Erling Haaland',
    club: 'Manchester City',
    manufacturer: 'Panini',
    set: 'Select Premier League',
    season: '2023/24',
    cardNumber: '45',
    variant: 'Parallel',
    language: 'Englisch',
    conditionEstimate: 9,
    grading: 'PSA 10',
    notes: ['Statische Demo-Erkennung', 'Slab/Grading erkannt'],
  },
];

function fnv1a(value: string): number {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function variantMultiplier(card: CardIdentity): number {
  switch (card.variant) {
    case 'Auto':
      return 7.5;
    case 'Refractor':
      return 2.4;
    case 'Relic':
      return 2.1;
    case 'Parallel':
      return 1.7;
    case 'Insert':
      return 1.35;
    default:
      return 1;
  }
}

export async function buildStaticDemoVision(blob: Blob): Promise<VisionResult> {
  const bytes = new Uint8Array(await blob.slice(0, 4_096).arrayBuffer());
  let hash = 2_166_136_261;
  for (const byte of bytes) {
    hash ^= byte;
    hash = Math.imul(hash, 16_777_619);
  }

  const index = (hash >>> 0) % DEMO_CARDS.length;
  const { notes, ...card } = DEMO_CARDS[index]!;

  return {
    isCard: true,
    quality: {
      blurWarning: blob.size < 25_000,
      glareWarning: false,
      notes,
    },
    card,
    confidence: 0.54,
    fieldConfidence: {
      player: 0.72,
      club: 0.68,
      manufacturer: 0.8,
      set: 0.58,
      season: 0.62,
      cardNumber: 0.51,
      variant: 0.55,
      language: 0.7,
      conditionEstimate: 0.35,
      grading: 0.44,
    },
    provider: 'demo',
    model: 'cardly-static-demo',
  };
}

export function buildStaticDemoPriceReport(
  card: CardIdentity,
  windowDays: PriceWindow,
): PriceReport {
  const cardKey = buildCardKey(card);
  const query = buildSearchQuery(card);
  const seed = fnv1a(cardKey);
  const day = Math.floor(Date.now() / 86_400_000);
  const random = mulberry32(seed ^ day);
  const trend = 1 + Math.sin(day / 9 + (seed % 31)) * 0.055;
  const base = (3.5 + (seed % 11_000) / 100) * variantMultiplier(card) * trend;

  const gradingPool = ['Raw', 'Raw', 'Raw', 'PSA 10', 'PSA 9', 'BGS 9.5'];
  const count = 18 + (seed % 22);
  const now = Date.now();
  const allSamples: PriceSample[] = [];

  for (let index = 0; index < count; index += 1) {
    const roll = random();
    const conditionVariance =
      gradingPool[index % gradingPool.length] === 'Raw' ? 0.65 + roll * 0.65 : 1.15 + roll * 0.85;
    const soldAt = new Date(now - Math.floor(random() * windowDays * 86_400_000)).toISOString();
    const grading = gradingPool[index % gradingPool.length]!;
    allSamples.push({
      id: `static-demo-${cardKey}-${index}-${day}`,
      title: `${card.player} ${card.season} ${card.set} #${card.cardNumber} ${card.variant} ${grading}`,
      price: roundMoney(base * conditionVariance),
      soldAt,
      condition: grading === 'Raw' ? 'Gebraucht' : 'Graded',
      grading,
      url: buildEbaySearchUrl(query),
    });
  }

  allSamples.push({
    id: `static-demo-${cardKey}-outlier-high-${day}`,
    title: `${card.player} Lot aus 12 Karten – Demodaten`,
    price: roundMoney(base * 9.5),
    soldAt: new Date(now - 12 * 86_400_000).toISOString(),
    condition: 'Lot',
    grading: 'Raw',
    url: buildEbaySearchUrl(query),
  });
  allSamples.push({
    id: `static-demo-${cardKey}-outlier-low-${day}`,
    title: `${card.player} Beschädigte Karte – Demodaten`,
    price: roundMoney(Math.max(0.49, base * 0.08)),
    soldAt: new Date(now - 31 * 86_400_000).toISOString(),
    condition: 'Defekt',
    grading: 'Raw',
    url: buildEbaySearchUrl(query),
  });

  const bounds = computeOutlierBounds(allSamples.map((sample) => sample.price));
  const samples = bounds
    ? allSamples.filter((sample) => sample.price >= bounds.lower && sample.price <= bounds.upper)
    : allSamples;
  const stats = calculatePriceStats(samples.map((sample) => sample.price));

  const groups = new Map<string, number[]>();
  for (const sample of samples) {
    const label = sample.grading !== 'Raw' ? sample.grading : 'Raw';
    groups.set(label, [...(groups.get(label) ?? []), sample.price]);
  }

  const byCondition: ConditionBucket[] = [...groups.entries()]
    .map(([label, prices]) => ({
      label,
      count: prices.length,
      median: roundMoney(median(prices)),
    }))
    .sort((a, b) => b.count - a.count);

  return {
    cardKey,
    provider: {
      id: 'demo',
      name: 'Demo-Marktplätze',
      attributionUrl: buildEbaySearchUrl(query),
      termsUrl: 'https://www.ebay.de/help/policies/member-behaviour-policies/listing-policies?id=4240',
    },
    currency: 'EUR',
    windowDays,
    stats,
    byCondition,
    samples: [...samples]
      .sort((a, b) => Date.parse(b.soldAt) - Date.parse(a.soldAt))
      .slice(0, 18),
    sources: [],
    salesCount: allSamples.length,
    periodDays: windowDays,
    askingPriceHint: null,
    aiEstimated: false,
    confidence: confidenceForStats(stats),
    fetchedAt: new Date().toISOString(),
    isDemo: true,
    cached: false,
    stale: false,
    warning: `Demo-Daten für ${conditionLabel(card)}. Diese statische Vorschau ruft keine echte Preisquelle auf.`,
    disclaimer:
      'Demo-Preise sind synthetisch und keine Marktauskunft. Echte Werte hängen von Zustand, Grading, Variante, Sprache und Nachfrage ab.',
  };
}
