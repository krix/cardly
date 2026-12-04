import type { PriceReport } from '@shared/schemas/price';
import { config } from '@server/config';

interface CacheEntry {
  report: PriceReport;
  storedAt: number;
  expiresAt: number;
  staleUntil: number;
}

interface CacheHit {
  report: PriceReport;
  stale: boolean;
}

export class PriceCache {
  private readonly entries = new Map<string, CacheEntry>();
  private readonly maxEntries = 500;

  get(key: string): CacheHit | null {
    const entry = this.entries.get(key);
    if (!entry) return null;

    const now = Date.now();
    if (now > entry.staleUntil) {
      this.entries.delete(key);
      return null;
    }

    return {
      report: {
        ...entry.report,
        cached: true,
        stale: now > entry.expiresAt,
      },
      stale: now > entry.expiresAt,
    };
  }

  set(key: string, report: PriceReport, ttlSeconds = config.PRICE_CACHE_TTL_SECONDS): void {
    if (this.entries.size >= this.maxEntries) {
      const oldest = [...this.entries.entries()].sort((a, b) => a[1].storedAt - b[1].storedAt)[0];
      if (oldest) this.entries.delete(oldest[0]);
    }

    const storedAt = Date.now();
    this.entries.set(key, {
      report: { ...report, cached: false, stale: false },
      storedAt,
      expiresAt: storedAt + ttlSeconds * 1_000,
      staleUntil: storedAt + (ttlSeconds + config.PRICE_CACHE_STALE_SECONDS) * 1_000,
    });
  }

  clear(): void {
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }
}

export const priceCache = new PriceCache();
