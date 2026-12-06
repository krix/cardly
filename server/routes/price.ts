import { Router } from 'express';
import { priceQuerySchema } from '@shared/schemas/price';
import { config } from '@server/config';
import { AppError } from '@server/http/errors';
import { getPriceReport } from '@server/services/pricing';

export const priceRouter = Router();

priceRouter.post('/', async (request, response) => {
  const parsed = priceQuerySchema.safeParse(request.body);

  if (!parsed.success) {
    throw new AppError(400, 'PRICE_INVALID', 'Die Kartendaten für die Preisabfrage sind ungültig.', {
      fields: parsed.error.issues.map((issue) => issue.path.join('.')),
    });
  }

  const startedAt = Date.now();
  const report = await getPriceReport(parsed.data.card, parsed.data.windowDays);

  console.info(
    `[price] provider=${report.provider.id} mode=${config.pricingMode} ` +
      `sales=${report.salesCount} sources=${report.sources.length} demo=${report.isDemo} ` +
      `duration=${Date.now() - startedAt}ms`,
  );

  response.setHeader('Cache-Control', 'no-store');
  response.json({ report });
});
