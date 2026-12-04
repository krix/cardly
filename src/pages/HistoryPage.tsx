import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { ArrowDownRight, ArrowUpRight, ChartNoAxesCombined, Minus, ScanLine } from 'lucide-react';
import { db } from '@/lib/db';
import { buildCollectionSeries, seriesChange } from '@/lib/history';
import { formatCurrency, formatDate, formatRelative } from '@/lib/format';
import { usePageTitle } from '@/hooks/usePageTitle';
import { PriceChart } from '@/components/chart/PriceChart';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';

export function HistoryPage() {
  const { t } = useTranslation();
  usePageTitle(t('history.title'));

  const cards = useLiveQuery(() => db.cards.toArray(), []);
  const snapshots = useLiveQuery(() => db.snapshots.orderBy('createdAt').reverse().toArray(), []);

  const cardById = useMemo(() => new Map((cards ?? []).map((card) => [card.id, card])), [cards]);
  const series = useMemo(
    () => (cards && snapshots ? buildCollectionSeries(cards, snapshots) : []),
    [cards, snapshots],
  );
  const change = seriesChange(series);
  const currentValue = series.length > 0 ? series[series.length - 1]!.value : 0;
  const recent = (snapshots ?? []).slice(0, 12);

  const loading = cards === undefined || snapshots === undefined;
  const isEmpty = !loading && (cards?.length ?? 0) === 0;

  const changeTone = change.absolute > 0 ? 'mint' : change.absolute < 0 ? 'signal' : 'neutral';
  const ChangeIcon = change.absolute > 0 ? ArrowUpRight : change.absolute < 0 ? ArrowDownRight : Minus;

  return (
    <div className="pb-nav mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-8">
      <header>
        <h1 className="text-4xl sm:text-5xl">{t('history.title')}</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">{t('history.subtitle')}</p>
      </header>

      {isEmpty ? (
        <div className="mt-6">
          <EmptyState
            icon={<ChartNoAxesCombined className="h-7 w-7" aria-hidden="true" />}
            title={t('history.emptyTitle')}
            body={t('history.emptyBody')}
            action={
              <Link to="/scan" className={buttonClasses('primary', 'lg')}>
                <ScanLine className="h-5 w-5" aria-hidden="true" />
                {t('history.emptyCta')}
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          <section className="grid gap-3 sm:grid-cols-[1.4fr_0.6fr]">
            <div className="rounded-card border border-line bg-surface p-5 shadow-soft">
              <p className="text-sm font-bold text-muted">{t('history.total')}</p>
              <p className="tabular mt-1 font-display text-[clamp(2.4rem,8vw,4rem)] font-extrabold leading-none tracking-[-0.055em]">
                {loading ? '–' : currentValue > 0 ? formatCurrency(currentValue) : t('collection.valueUnknown')}
              </p>
              {series.length > 0 ? (
                <p className="mt-2 text-xs text-muted">
                  {t('history.since', { date: formatDate(series[0]!.date) })}
                </p>
              ) : null}
            </div>

            <div className="rounded-card border border-line bg-surface p-5">
              <p className="text-sm font-bold text-muted">{t('history.change')}</p>
              {change.percent === null && change.absolute === 0 ? (
                <p className="mt-2 text-lg font-bold text-muted">{t('history.noChange')}</p>
              ) : (
                <>
                  <p className="tabular mt-1 font-display text-3xl font-extrabold tracking-tight">
                    {change.absolute > 0 ? '+' : ''}
                    {formatCurrency(change.absolute)}
                  </p>
                  {change.percent !== null ? (
                    <Badge tone={changeTone} className="mt-2">
                      <ChangeIcon className="h-3 w-3" aria-hidden="true" />
                      {change.percent > 0 ? '+' : ''}
                      {change.percent.toFixed(1)} %
                    </Badge>
                  ) : null}
                </>
              )}
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="text-xl">{t('history.chart')}</h2>
            <div className="mt-4">
              {loading ? (
                <Skeleton className="h-52 w-full" />
              ) : (
                <PriceChart points={series} />
              )}
            </div>
          </section>

          <section>
            <h2 className="text-2xl">{t('history.recent')}</h2>
            {loading ? (
              <div className="mt-3 space-y-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-16 w-full rounded-2xl" />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <p className="mt-3 rounded-card border border-dashed border-line bg-surface/60 p-5 text-sm text-muted">
                {t('history.noSnapshots')}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                {recent.map((snapshot) => {
                  const card = cardById.get(snapshot.cardId);
                  if (!card) return null;
                  const report = snapshot.report;
                  return (
                    <li key={snapshot.id}>
                      <Link
                        to={`/karte/${card.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{card.identity.player}</p>
                          <p className="truncate text-xs text-muted">
                            {card.identity.set} · {formatRelative(snapshot.createdAt)}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="tabular text-sm font-extrabold">
                            {report.stats
                              ? formatCurrency(report.stats.median, report.currency)
                              : t('collection.valueUnknown')}
                          </p>
                          <p className="text-[0.68rem] text-muted">
                            {t('history.snapshotInfo', { count: report.stats?.count ?? 0 })}
                          </p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
