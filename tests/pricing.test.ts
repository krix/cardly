import { describe, expect, it } from 'vitest';
import {
  calculatePriceStats,
  computeOutlierBounds,
  confidenceForStats,
  filterOutliers,
  median,
  quantile,
  roundMoney,
} from '@shared/pricing/stats';

describe('quantile / median', () => {
  it('returns 0 for an empty sample', () => {
    expect(quantile([], 0.5)).toBe(0);
    expect(median([])).toBe(0);
  });

  it('returns the single value regardless of percentile', () => {
    expect(quantile([12], 0.1)).toBe(12);
    expect(quantile([12], 0.9)).toBe(12);
  });

  it('computes the median for an odd sample', () => {
    expect(median([9, 1, 5])).toBe(5);
  });

  it('interpolates the median for an even sample', () => {
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });

  it('computes quartiles with linear interpolation', () => {
    const sorted = [1, 2, 3, 4, 5];
    expect(quantile(sorted, 0.25)).toBe(2);
    expect(quantile(sorted, 0.75)).toBe(4);
  });

  it('does not mutate the input array', () => {
    const values = [5, 1, 3];
    median(values);
    expect(values).toEqual([5, 1, 3]);
  });
});

describe('roundMoney', () => {
  it('rounds to two decimals', () => {
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(2.344)).toBe(2.34);
    expect(roundMoney(2.345)).toBe(2.35);
  });
});

describe('outlier filtering', () => {
  it('does not filter samples smaller than four', () => {
    expect(computeOutlierBounds([10, 20, 30])).toBeNull();
    expect(filterOutliers([10, 20, 1_000])).toEqual({ kept: [10, 20, 1_000], removed: [] });
  });

  it('removes high outliers using the IQR rule', () => {
    const { kept, removed } = filterOutliers([10, 12, 11, 13, 12, 500]);
    expect(removed).toEqual([500]);
    expect(kept).toEqual([10, 12, 11, 13, 12]);
  });

  it('removes low outliers using the IQR rule', () => {
    const { kept, removed } = filterOutliers([0.5, 100, 104, 98, 102, 101]);
    expect(removed).toEqual([0.5]);
    expect(kept).toHaveLength(5);
  });

  it('does not guess bounds when both IQR and MAD are zero', () => {
    // Fast alle Werte identisch: weder IQR noch MAD liefern ein belastbares
    // Signal. Der Filter darf dann nichts entfernen.
    expect(computeOutlierBounds([20, 20, 20, 20, 20, 200])).toBeNull();
    const result = filterOutliers([20, 20, 20, 20, 20, 200]);
    expect(result.kept).toHaveLength(6);
    expect(result.removed).toHaveLength(0);
  });

  it('never removes the entire sample', () => {
    const result = filterOutliers([5, 5, 5, 5]);
    expect(result.kept).toHaveLength(4);
    expect(result.removed).toHaveLength(0);
  });

  it('ignores non-finite and non-positive values', () => {
    const result = filterOutliers([10, Number.NaN, 0, -4, 12, 11, 13]);
    expect(result.kept).toEqual([10, 12, 11, 13]);
    expect(result.removed).toEqual([]);
  });
});

describe('calculatePriceStats', () => {
  it('returns null when no usable value exists', () => {
    expect(calculatePriceStats([])).toBeNull();
    expect(calculatePriceStats([0, -1, Number.NaN])).toBeNull();
  });

  it('summarises a clean sample', () => {
    const stats = calculatePriceStats([10, 20, 30, 40]);
    expect(stats).not.toBeNull();
    expect(stats).toMatchObject({
      count: 4,
      mean: 25,
      median: 25,
      min: 10,
      max: 40,
      p25: 17.5,
      p75: 32.5,
      filteredOut: 0,
    });
  });

  it('reports how many samples the outlier filter removed', () => {
    const stats = calculatePriceStats([100, 102, 98, 101, 99, 4_000]);
    expect(stats).not.toBeNull();
    expect(stats!.filteredOut).toBe(1);
    expect(stats!.max).toBe(102);
    expect(stats!.median).toBe(100);
  });

  it('rounds all monetary fields to cents', () => {
    const stats = calculatePriceStats([1, 2, 2]);
    expect(stats).not.toBeNull();
    expect(stats!.mean).toBe(1.67);
    expect(stats!.median).toBe(2);
  });
});

describe('confidenceForStats', () => {
  it('returns none without stats', () => {
    expect(confidenceForStats(null)).toBe('none');
    expect(confidenceForStats(calculatePriceStats([]))).toBe('none');
  });

  it('returns low below five sales', () => {
    expect(confidenceForStats(calculatePriceStats([10, 11, 12, 13]))).toBe('low');
  });

  it('returns high for many consistent sales', () => {
    const values = Array.from({ length: 14 }, (_, index) => 100 + (index % 3));
    expect(confidenceForStats(calculatePriceStats(values))).toBe('high');
  });

  it('returns medium when the spread is wide', () => {
    const values = [10, 10, 10, 10, 10, 100, 100, 100, 100, 100];
    expect(confidenceForStats(calculatePriceStats(values))).toBe('medium');
  });
});
