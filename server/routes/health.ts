import { Router } from 'express';
import { config } from '@server/config';
import { priceCache } from '@server/services/pricing/cache';
import { pricingStatus } from '@server/services/pricing';
import { visionStatus } from '@server/services/vision';

export const healthRouter = Router();

healthRouter.get('/', (_request, response) => {
  response.json({
    ok: true,
    app: 'cardly',
    time: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    vision: visionStatus,
    pricing: pricingStatus,
    cache: {
      entries: priceCache.size,
      ttlSeconds: config.PRICE_CACHE_TTL_SECONDS,
    },
  });
});
