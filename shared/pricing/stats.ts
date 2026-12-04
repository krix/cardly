import type { PriceStats } from '../schemas/price';

export function quantile(sortedValues: number[], percentile: number): number {
  if (sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0]!;

  const position = (sortedValues.length - 1) * percentile;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const weight = position - lower;
  const lowerValue = sortedValues[lower]!;
  const upperValue = sortedValues[upper]!;

  return lowerValue + (upperValue - lowerValue) * weight;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return quantile(sorted, 0.5);
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeOutlierBounds(values: number[]): { lower: number; upper: number } | null {
  if (values.length < 4) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  if (iqr > 0.0001) {
    return {
      lower: Math.max(0.01, q1 - 1.5 * iqr),
      upper: q3 + 1.5 * iqr,
    };
  }

  // Bei identischen Quartilen ist der IQR nutzlos. Dann greift die
  // median-absolute-deviation als robuster Ersatz.
  const med = quantile(sorted, 0.5);
  const deviations = sorted.map((value) => Math.abs(value - med)).sort((a, b) => a - b);
  const mad = quantile(deviations, 0.5);

  if (mad > 0.0001) {
    const scaled = mad * 1.4826;
    return {
      lower: Math.max(0.01, med - 3 * scaled),
      upper: med + 3 * scaled,
    };
  }

  return null;
}

export function filterOutliers(values: number[]): { kept: number[]; removed: number[] } {
  const clean = values.filter((value) => Number.isFinite(value) && value > 0);
  const bounds = computeOutlierBounds(clean);

  if (!bounds) {
    return { kept: clean, removed: [] };
  }

  const kept: number[] = [];
  const removed: number[] = [];
  for (const value of clean) {
    if (value >= bounds.lower && value <= bounds.upper) {
      kept.push(value);
    } else {
      removed.push(value);
    }
  }

  // Ein Ausreißerfilter darf niemals die komplette Stichprobe entfernen.
  if (kept.length === 0) {
    return { kept: clean, removed: [] };
  }

  return { kept, removed };
}

export function calculatePriceStats(values: number[]): PriceStats | null {
  const clean = values.filter((value) => Number.isFinite(value) && value > 0);
  if (clean.length === 0) return null;

  const { kept, removed } = filterOutliers(clean);
  const sorted = [...kept].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, value) => acc + value, 0);

  return {
    count: sorted.length,
    mean: roundMoney(sum / sorted.length),
    median: roundMoney(quantile(sorted, 0.5)),
    min: roundMoney(sorted[0]!),
    max: roundMoney(sorted[sorted.length - 1]!),
    p25: roundMoney(quantile(sorted, 0.25)),
    p75: roundMoney(quantile(sorted, 0.75)),
    filteredOut: removed.length,
  };
}

export function confidenceForStats(stats: PriceStats | null): 'high' | 'medium' | 'low' | 'none' {
  if (!stats || stats.count === 0) return 'none';
  if (stats.count < 5) return 'low';

  const spread = stats.mean > 0 ? (stats.p75 - stats.p25) / stats.mean : 1;
  if (stats.count >= 12 && spread <= 0.55) return 'high';
  return 'medium';
}
