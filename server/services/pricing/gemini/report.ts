import type { CardIdentity } from '@shared/schemas/card';
import type {
  ConditionBucket,
  PriceConfidence,
  PriceReport,
  PriceSample,
  PriceSource,
  PriceWindow,
} from '@shared/schemas/price';
import {
  buildCardKey,
  buildGeminiSearchUrl,
  buildSearchQuery,
} from '@shared/pricing/normalize';
import {
  calculatePriceStats,
  confidenceForStats,
  median,
  roundMoney,
} from '@shared/pricing/stats';
import { AppError } from '@server/http/errors';
import { config } from '@server/config';
import { canonicalizeUrl, matchSource, type GroundingEvidence } from './grounding';
import type { GeminiPriceResponse, GeminiSale } from './schema';

const CONFIDENCE_RANK: Record<PriceConfidence, number> = {
  none: 0,
  unknown: 0,
  low: 1,
  medium: 2,
  high: 3,
};

function parseSaleDate(value: string | null): Date | null {
  if (!value || !value.trim()) return null;
  const raw = value.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T12:00:00Z` : raw;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function gradingFromCondition(condition: string): string {
  const upper = condition.toUpperCase();
  if (/\bPSA\s*10\b/.test(upper)) return 'PSA 10';
  if (/\bPSA\s*9\b/.test(upper)) return 'PSA 9';
  if (/\bBGS\s*9[.,]5\b/.test(upper)) return 'BGS 9.5';
  if (/\bSGC\s*10\b/.test(upper)) return 'SGC 10';
  if (/\b(RAW|UNGRADED)\b/.test(upper)) return 'Raw';
  if (/\b(GRADED|SLAB)\b/.test(upper)) return 'Graded';
  return 'Unbekannt';
}

interface GradingLabel {
  grader: string;
  grade: string;
}

function extractGrading(label: string): GradingLabel | null {
  const match = label
    .toUpperCase()
    .match(/\b(PSA|BGS|SGC|CGC|TAG|CSG)\s*([0-9]{1,2}(?:[.,]5)?)\b/);
  if (!match) return null;
  return { grader: match[1]!, grade: match[2]!.replace(',', '.') };
}

/**
 * Gegradete und ungradete Karten sind unterschiedliche Märkte. Diese Prüfung
 * ergänzt den Prompt und verwirft klar widersprüchliche Verkäufe.
 */
export function isComparableGrading(cardGrading: string, saleCondition: string): boolean {
  const cardGrade = extractGrading(cardGrading);
  const saleGrade = extractGrading(saleCondition);

  if (cardGrade) {
    return (
      saleGrade !== null &&
      saleGrade.grader === cardGrade.grader &&
      saleGrade.grade === cardGrade.grade
    );
  }

  if (/\b(RAW|UNGRADED)\b/i.test(cardGrading)) {
    return saleGrade === null;
  }

  return true;
}

function combineConfidence(
  modelValue: PriceConfidence,
  computed: ReturnType<typeof confidenceForStats>,
): PriceConfidence {
  const normalized = computed === 'none' ? 'unknown' : computed;
  return CONFIDENCE_RANK[modelValue] < CONFIDENCE_RANK[normalized] ? modelValue : normalized;
}

interface AcceptedSale {
  sale: GeminiSale;
  date: Date;
  sample: PriceSample;
  canonical: string;
}

export interface BuildGeminiReportInput {
  card: CardIdentity;
  windowDays: PriceWindow;
  parsed: GeminiPriceResponse;
  evidence: GroundingEvidence;
  now?: Date;
}

/**
 * Nachbearbeitung der Modellantwort: Quellen abgleichen, ungültige Verkäufe
 * verwerfen, Ausreißer filtern und alle Kennzahlen neu berechnen.
 */
export function buildGeminiPriceReport({
  card,
  windowDays,
  parsed,
  evidence,
  now = new Date(),
}: BuildGeminiReportInput): PriceReport {
  const nowMs = now.getTime();
  const cutoff = nowMs - windowDays * 86_400_000;
  const accepted: AcceptedSale[] = [];

  let removedNoEvidence = 0;
  let removedInvalidDate = 0;
  let removedGradingMismatch = 0;
  let removedDuplicate = 0;
  const seenCanonicals = new Set<string>();

  for (const sale of parsed.sales) {
    if (!Number.isFinite(sale.price) || sale.price <= 0) continue;

    if (!isComparableGrading(card.grading, sale.condition)) {
      removedGradingMismatch += 1;
      continue;
    }

    const date = parseSaleDate(sale.date);
    if (!date || date.getTime() < cutoff || date.getTime() > nowMs + 2 * 86_400_000) {
      removedInvalidDate += 1;
      continue;
    }

    const url = sale.url?.trim();
    const source = url ? matchSource(url, evidence.sources) : null;
    if (!url || !source) {
      removedNoEvidence += 1;
      continue;
    }

    const canonical = source.canonical;
    if (seenCanonicals.has(canonical)) {
      removedDuplicate += 1;
      continue;
    }
    seenCanonicals.add(canonical);

    accepted.push({
      sale,
      date,
      canonical,
      sample: {
        id: `${canonical}#${date.toISOString().slice(0, 10)}`,
        title: `${card.player} · ${sale.condition}`,
        price: roundMoney(sale.price),
        soldAt: date.toISOString(),
        condition: sale.condition,
        grading: gradingFromCondition(sale.condition),
        url,
      },
    });
  }

  const prices = accepted.map((entry) => entry.sample.price);
  const salesCount = prices.length;
  const minimumSales = config.GEMINI_PRICING_MIN_SALES;
  const hasEnoughSales = salesCount >= minimumSales;
  const stats = hasEnoughSales ? calculatePriceStats(prices) : null;

  const confidence: PriceConfidence =
    salesCount === 0
      ? 'unknown'
      : hasEnoughSales && stats
        ? combineConfidence(parsed.confidence, confidenceForStats(stats))
        : 'low';

  const groups = new Map<string, number[]>();
  for (const entry of accepted) {
    const label = entry.sale.condition.trim();
    groups.set(label, [...(groups.get(label) ?? []), entry.sample.price]);
  }

  const byCondition: ConditionBucket[] = [...groups.entries()]
    .map(([label, values]) => ({
      label,
      count: values.length,
      median: roundMoney(median(values)),
    }))
    .sort((a, b) => b.count - a.count);

  const soldCanonicals = new Set(accepted.map((entry) => entry.canonical));
  const sampleByCanonical = new Map(accepted.map((entry) => [entry.canonical, entry]));

  const sources: PriceSource[] = evidence.sources.slice(0, 15).map((source) => {
    const entry = sampleByCanonical.get(source.canonical);
    return {
      url: source.url,
      kind: soldCanonicals.has(source.canonical) ? 'sold' : 'reference',
      ...(source.title ? { title: source.title } : {}),
      ...(entry
        ? {
            date: entry.date.toISOString().slice(0, 10),
            condition: entry.sale.condition,
          }
        : {}),
    };
  });

  if (soldCanonicals.size > 0 && sources.length === 0) {
    throw new AppError(
      502,
      'PRICE_PROVIDER_ERROR',
      'Gemini lieferte Verkäufe ohne nachvollziehbare Quellen.',
    );
  }

  const warnings: string[] = [];
  if (parsed.notes.trim()) warnings.push(parsed.notes.trim());
  if (removedNoEvidence > 0) {
    warnings.push(`${removedNoEvidence} Verkauf/Verkäufe ohne belegbare Quelle verworfen.`);
  }
  if (removedInvalidDate > 0) {
    warnings.push(`${removedInvalidDate} Verkauf/Verkäufe ohne gültiges Datum im Zeitraum verworfen.`);
  }
  if (removedGradingMismatch > 0) {
    warnings.push(
      `${removedGradingMismatch} Verkauf/Verkäufe mit abweichendem Grading verworfen.`,
    );
  }
  if (removedDuplicate > 0) {
    warnings.push(`${removedDuplicate} doppelt genannte Quell-URL(s) zusammengefasst.`);
  }
  if (!hasEnoughSales) {
    warnings.push(
      `Zu wenige belegte Verkäufe (${salesCount} von mindestens ${minimumSales}). Es wird kein Preis geschätzt.`,
    );
  }

  const askingPriceHint =
    parsed.askingPriceHint !== null && Number.isFinite(parsed.askingPriceHint) && parsed.askingPriceHint > 0
      ? roundMoney(parsed.askingPriceHint)
      : null;

  const query = buildSearchQuery(card);

  return {
    cardKey: buildCardKey(card),
    provider: {
      id: 'gemini',
      name: 'Gemini + Google Suche',
      attributionUrl: buildGeminiSearchUrl(query),
      termsUrl: 'https://ai.google.dev/gemini-api/terms',
    },
    currency: 'EUR',
    windowDays,
    stats,
    byCondition,
    samples: accepted
      .map((entry) => entry.sample)
      .sort((a, b) => Date.parse(b.soldAt) - Date.parse(a.soldAt))
      .slice(0, 18),
    sources,
    confidence,
    salesCount,
    periodDays: windowDays,
    askingPriceHint,
    aiEstimated: true,
    fetchedAt: now.toISOString(),
    isDemo: false,
    cached: false,
    stale: false,
    ...(warnings.length > 0 ? { warning: warnings.join(' ') } : {}),
    disclaimer:
      'KI-gestützte Schätzung, keine Garantie. Werte können abweichen. ' +
      `Nur belegte Verkaufsquellen der letzten ${windowDays} Tage; Angebotspreise zählen nicht in die Statistik.`,
  };
}
