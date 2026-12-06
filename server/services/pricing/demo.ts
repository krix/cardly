import { createHash } from 'node:crypto';
import type { CardIdentity } from '@shared/schemas/card';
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

function hashString(value: string): number {
  const bytes = createHash('sha256').update(value).digest();
  return bytes.readUInt32BE(0);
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

function groupingLabel(sample: PriceSample): string {
  if (sample.grading !== 'Raw') return sample.grading;
  return 'Raw';
}

export function buildDemoPriceReport(
  card: CardIdentity,
  windowDays: PriceWindow,
  warning?: string,
): PriceReport {
  const cardKey = buildCardKey(card);
  const query = buildSearchQuery(card);
  const seed = hashString(cardKey);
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
    const conditionVariance = gradingPool[index % gradingPool.length] === 'Raw' ? 0.65 + roll * 0.65 : 1.15 + roll * 0.85;
    const soldAt = new Date(now - Math.floor(random() * windowDays * 86_400_000)).toISOString();
    const grading = gradingPool[index % gradingPool.length]!;
    allSamples.push({
      id: `demo-${cardKey}-${index}-${day}`,
      title: `${card.player} ${card.season} ${card.set} #${card.cardNumber} ${card.variant} ${grading}`,
      price: roundMoney(base * conditionVariance),
      soldAt,
      condition: grading === 'Raw' ? 'Gebraucht' : 'Graded',
      grading,
      url: buildEbaySearchUrl(query),
    });
  }

  // Zwei bewusst unrealistische Angebote zeigen, dass der IQR-Filter greift.
  allSamples.push({
    id: `demo-${cardKey}-outlier-high-${day}`,
    title: `${card.player} Lot aus 12 Karten – Demodaten`,
    price: roundMoney(base * 9.5),
    soldAt: new Date(now - 12 * 86_400_000).toISOString(),
    condition: 'Lot',
    grading: 'Raw',
    url: buildEbaySearchUrl(query),
  });
  allSamples.push({
    id: `demo-${cardKey}-outlier-low-${day}`,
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
    const label = groupingLabel(sample);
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
    warning:
      warning ??
      `Demo-Daten für ${conditionLabel(card)}. Aktiviere eBay Marketplace Insights für echte Verkaufsdaten.`,
    disclaimer:
      'Demo-Preise sind synthetisch und keine Marktauskunft. Echte Werte hängen von Zustand, Grading, Variante, Sprache und Nachfrage ab.',
  };
}
