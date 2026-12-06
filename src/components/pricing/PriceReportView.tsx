import { ExternalLink, FlaskConical, Info, ScanLine, ShieldCheck, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { PriceReport, PriceSource } from '@shared/schemas/price';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@/lib/cn';

function confidenceTone(confidence: PriceReport['confidence']) {
  if (confidence === 'high') return 'mint' as const;
  if (confidence === 'medium') return 'gold' as const;
  if (confidence === 'low') return 'signal' as const;
  return 'neutral' as const;
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function PriceReportView({
  report,
  onRetry,
  retrying = false,
}: {
  report: PriceReport;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const { t } = useTranslation();
  const stats = report.stats;
  const periodDays = report.periodDays ?? report.windowDays;
  const salesCount = report.salesCount || stats?.count || 0;

  if (!stats) {
    return (
      <div className="space-y-4">
        {report.aiEstimated ? <AiNotice /> : null}

        {report.warning ? (
          <div className="rounded-2xl border border-gold/30 bg-gold/10 p-4 text-sm text-ink">
            {report.warning}
          </div>
        ) : null}
        <div className="rounded-card border border-line bg-surface p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={confidenceTone(report.confidence)}>
              {t('price.confidence')}: {t(`confidence.${report.confidence}`)}
            </Badge>
            <Badge tone="neutral">{t('units.days', { count: periodDays })}</Badge>
            {report.cached ? <Badge tone="neutral">{t('price.cached')}</Badge> : null}
            {report.stale ? <Badge tone="signal">{t('price.stale')}</Badge> : null}
          </div>
          <h3 className="mt-4 text-2xl">{t('price.tooFewTitle')}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t('price.tooFewBody')}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {onRetry ? (
              <Button variant="secondary" onClick={onRetry} loading={retrying}>
                {t('price.retry')}
              </Button>
            ) : null}
            <Link
              to="/scan"
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink transition-colors hover:bg-surface-2"
            >
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              {t('price.adjustCard')}
            </Link>
            <a
              href={report.provider.attributionUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink transition-colors hover:bg-surface-2"
            >
              {t('price.sourceLink')}
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        <SourcesList sources={report.sources} />
        <SourceNote report={report} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {report.isDemo ? (
        <div className="flex gap-3 rounded-2xl border border-gold/35 bg-gold/10 p-4 text-sm leading-relaxed text-ink">
          <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
          <div>
            <p className="font-bold">{t('price.demoTitle')}</p>
            <p className="mt-1 text-muted">{t('price.demoBody')}</p>
          </div>
        </div>
      ) : null}

      {report.aiEstimated ? <AiNotice /> : null}

      <section className="foil card-cut relative overflow-hidden rounded-card border border-line bg-surface p-5 shadow-soft sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-muted">{t('price.median')}</p>
            <p className="tabular mt-1 font-display text-[clamp(2.9rem,10vw,5rem)] font-extrabold leading-none tracking-[-0.055em]">
              {formatCurrency(stats.median, report.currency)}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Badge tone={confidenceTone(report.confidence)}>
              {t('price.confidence')}: {t(`confidence.${report.confidence}`)}
            </Badge>
            <Badge tone="neutral">{t('units.days', { count: periodDays })}</Badge>
            {report.cached ? <Badge tone="neutral">{t('price.cached')}</Badge> : null}
            {report.stale ? <Badge tone="signal">{t('price.stale')}</Badge> : null}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label={t('price.mean')} value={formatCurrency(stats.mean, report.currency)} />
          <Stat
            label={t('price.range')}
            value={`${formatCurrency(stats.min, report.currency)} – ${formatCurrency(stats.max, report.currency)}`}
            wide
          />
          <Stat label={t('price.sales')} value={String(salesCount)} />
          <Stat label={t('price.filtered')} value={String(stats.filteredOut)} />
        </div>

        {report.askingPriceHint ? (
          <p className="mt-4 rounded-xl border border-line bg-canvas/55 p-3 text-xs leading-relaxed text-muted">
            <span className="font-bold text-ink">{t('price.askingHint')}: </span>
            {formatCurrency(report.askingPriceHint, report.currency)}
          </p>
        ) : null}

        <p className="mt-5 text-xs leading-relaxed text-muted">
          {formatDate(report.fetchedAt)} · {report.provider.name} ·{' '}
          {t('price.evidencedSales', { count: salesCount })}
        </p>
      </section>

      {report.warning ? (
        <div className="flex gap-2 rounded-2xl border border-gold/30 bg-gold/10 p-3.5 text-sm text-ink">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
          <span>{report.warning}</span>
        </div>
      ) : null}

      {report.confidence === 'low' || report.confidence === 'unknown' ? (
        <div className="rounded-2xl border border-gold/30 bg-gold/10 p-4 text-sm leading-relaxed text-ink">
          <p className="font-bold">{t('price.lowConfidenceTitle')}</p>
          <p className="mt-1 text-muted">{t('price.lowConfidenceBody')}</p>
          <Link
            to="/scan"
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink transition-colors hover:bg-surface-2"
          >
            <ScanLine className="h-4 w-4" aria-hidden="true" />
            {t('price.adjustCard')}
          </Link>
        </div>
      ) : null}

      {report.byCondition.length > 0 ? (
        <section className="rounded-card border border-line bg-surface p-5">
          <h3 className="text-xl">{t('price.conditionTitle')}</h3>
          <div className="mt-4 space-y-2">
            {report.byCondition.map((bucket) => {
              const max = Math.max(...report.byCondition.map((entry) => entry.median), 1);
              return (
                <div key={bucket.label} className="grid grid-cols-[minmax(5.5rem,1fr)_2fr_auto] items-center gap-3 text-sm">
                  <span className="font-bold">{bucket.label}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(4, (bucket.median / max) * 100)}%` }}
                    />
                  </div>
                  <span className="tabular text-right font-bold">
                    {formatCurrency(bucket.median, report.currency)}
                    <span className="ml-1 text-xs font-normal text-muted">({bucket.count})</span>
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <SourcesList sources={report.sources} />

      <section className="rounded-card border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xl">{t('price.samplesTitle')}</h3>
          <a
            href={report.provider.attributionUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline"
          >
            {t('price.sourceLink')}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        {report.samples.length === 0 ? (
          <p className="mt-4 text-sm text-muted">{t('price.noSamples')}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line/70">
            {report.samples.slice(0, 10).map((sample) => (
              <li key={sample.id} className="py-3">
                <a
                  href={sample.url ?? report.provider.attributionUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex items-start justify-between gap-3 rounded-lg"
                >
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-sm font-bold leading-snug group-hover:text-primary">
                      {sample.title}
                    </span>
                    <span className="mt-1 block text-xs text-muted">
                      {formatDate(sample.soldAt)} · {sample.condition || sample.grading}
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-right text-sm font-extrabold">
                    {formatCurrency(sample.price, report.currency)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SourceNote report={report} onRetry={onRetry} retrying={retrying} />
    </div>
  );
}

function AiNotice() {
  const { t } = useTranslation();
  return (
    <div className="flex gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm leading-relaxed text-ink">
      <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <div>
        <p className="font-bold">{t('price.aiTitle')}</p>
        <p className="mt-1 text-muted">{t('price.aiBody')}</p>
      </div>
    </div>
  );
}

function SourcesList({ sources }: { sources?: PriceSource[] }) {
  const { t } = useTranslation();
  if (!sources || sources.length === 0) return null;

  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <h3 className="text-xl">{t('price.sourcesTitle')}</h3>
      <p className="mt-1 text-sm text-muted">{t('price.sourcesBody')}</p>
      <ul className="mt-3 divide-y divide-line/70">
        {sources.map((source) => (
          <li key={`${source.url}-${source.kind}`} className="py-3">
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="group flex items-start justify-between gap-3"
            >
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm font-bold leading-snug group-hover:text-primary">
                  {source.title ?? hostname(source.url)}
                </span>
                <span className="mt-1 block text-xs text-muted">
                  {source.kind === 'sold' ? t('price.sourceSold') : t('price.sourceReference')}
                  {source.date ? ` · ${formatDate(source.date)}` : ''}
                  {source.condition ? ` · ${source.condition}` : ''}
                </span>
              </span>
              <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Stat({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={cn('rounded-xl border border-line bg-canvas/55 p-3', wide && 'col-span-2')}>
      <dt className="text-[0.72rem] font-bold text-muted">{label}</dt>
      <dd className="tabular mt-0.5 text-sm font-extrabold leading-snug">{value}</dd>
    </div>
  );
}

function SourceNote({
  report,
  onRetry,
  retrying = false,
}: {
  report: PriceReport;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <h3 className="text-lg">{t('price.sourceTitle')}</h3>
          <p className="mt-1 text-sm text-muted">{t('price.sourceTransparency')}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="font-bold">{report.provider.name}</span>
            <a
              href={report.provider.attributionUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
            >
              {t('price.sourceLink')}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            {report.provider.termsUrl ? (
              <a
                href={report.provider.termsUrl}
                target="_blank"
                rel="noreferrer"
                className="text-muted hover:text-ink hover:underline"
              >
                {t('price.termsLink')}
              </a>
            ) : null}
          </div>
        </div>
      </div>

      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry} loading={retrying} className="mt-4">
          {t('price.retry')}
        </Button>
      ) : null}

      <div className="mt-4 rounded-xl border border-line bg-canvas/55 p-3">
        <p className="text-xs font-bold text-ink">{t('price.disclaimerTitle')}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{report.disclaimer || t('price.disclaimer')}</p>
      </div>
    </section>
  );
}
