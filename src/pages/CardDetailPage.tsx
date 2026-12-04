import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  CalendarClock,
  Camera,
  FlaskConical,
  Layers,
  LoaderCircle,
  Tag,
  TriangleAlert,
  Trash2,
} from 'lucide-react';
import type { PriceWindow } from '@shared/schemas/price';
import { deleteCard, db, getSnapshotsForCard, savePriceSnapshot } from '@/lib/db';
import { fetchPrice } from '@/lib/api';
import { ApiError } from '@/lib/errors';
import { buildCardSeries } from '@/lib/history';
import { formatCurrency, formatDate, formatRelative } from '@/lib/format';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import { CardThumb } from '@/components/CardThumb';
import { PriceChart } from '@/components/chart/PriceChart';
import { PriceReportView } from '@/components/pricing/PriceReportView';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { PriceSkeleton, Skeleton } from '@/components/ui/Skeleton';

interface PriceErrorState {
  priceError?: string;
}

export function CardDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as PriceErrorState;

  const card = useLiveQuery(() => db.cards.get(id), [id]);
  const snapshots = useLiveQuery(() => getSnapshotsForCard(id), [id]);

  usePageTitle(card?.identity.player ?? t('card.notFound'));

  const [windowDays, setWindowDays] = useState<PriceWindow>(90);
  const [fetching, setFetching] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(state.priceError ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const imageUrl = useObjectUrl(card?.imageBlob);
  const series = useMemo(() => (snapshots ? buildCardSeries(snapshots) : []), [snapshots]);

  const latestReport = useMemo(() => {
    if (!snapshots || snapshots.length === 0) return null;
    return snapshots[snapshots.length - 1]!.report;
  }, [snapshots]);

  const reportForWindow = useMemo(() => {
    if (!snapshots) return null;
    const matching = [...snapshots].reverse().find((snapshot) => snapshot.report.windowDays === windowDays);
    return matching?.report ?? null;
  }, [snapshots, windowDays]);

  const handleFetch = async () => {
    if (!card) return;
    setFetching(true);
    setPriceError(null);
    try {
      const report = await fetchPrice(card.identity, windowDays);
      await savePriceSnapshot(card.id, report);
    } catch (caught) {
      setPriceError(caught instanceof ApiError ? caught.code : 'UNKNOWN');
    } finally {
      setFetching(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteCard(id);
      navigate('/sammlung', { replace: true });
    } finally {
      setDeleting(false);
    }
  };

  if (card === undefined) {
    return (
      <div className="mx-auto max-w-4xl px-4 pb-nav pt-6 sm:px-6">
        <Skeleton className="h-8 w-40" />
        <div className="mt-5 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <Skeleton className="aspect-[5/7] w-full rounded-card" />
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <PriceSkeleton />
          </div>
        </div>
      </div>
    );
  }

  if (card === null) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-2xl items-center px-4">
        <EmptyState
          className="w-full"
          icon={<Layers className="h-7 w-7" aria-hidden="true" />}
          title={t('card.notFound')}
          body={t('card.notFoundBody')}
          action={
            <Link
              to="/sammlung"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-bold text-on-primary"
            >
              {t('card.back')}
            </Link>
          }
        />
      </div>
    );
  }

  const identity = card.identity;
  const price = card.lastPrice;

  const detailRows: Array<[string, string]> = [
    [t('card.player'), identity.player],
    [t('card.club'), identity.club],
    [t('card.manufacturer'), identity.manufacturer],
    [t('card.set'), identity.set],
    [t('card.season'), identity.season],
    [t('card.cardNumber'), identity.cardNumber],
    [t('card.variant'), t(`variant.${identity.variant}`)],
    [t('card.language'), identity.language],
    [t('card.condition'), `${identity.conditionEstimate.toFixed(1)} / 10`],
    [t('card.grading'), identity.grading],
  ];

  return (
    <div className="pb-nav">
      <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-7">
        <Link
          to="/sammlung"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg text-sm font-bold text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('card.back')}
        </Link>

        {priceError ? (
          <div className="mt-4 flex gap-3 rounded-2xl border border-signal/30 bg-signal/10 p-4 text-sm leading-relaxed text-ink">
            <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-signal" aria-hidden="true" />
            <div>
              <p className="font-bold">{t('card.priceError')}</p>
              <p className="mt-1 text-muted">{t(`errors.${priceError}`)}</p>
            </div>
          </div>
        ) : null}

        <div className="mt-4 grid gap-6 lg:grid-cols-[0.78fr_1.22fr] lg:items-start">
          <aside className="space-y-3 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
              <div className="relative aspect-[5/7] overflow-hidden bg-surface-2">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={t('card.imageAlt', { player: identity.player })}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <CardThumb
                    alt={t('card.imageAlt', { player: identity.player })}
                    player={identity.player}
                    className="h-full w-full"
                  />
                )}
                <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                  <Badge tone="ink" className="backdrop-blur-md">
                    {t(`variant.${identity.variant}`)}
                  </Badge>
                  {identity.grading !== 'Raw' ? (
                    <Badge tone="gold" className="backdrop-blur-md">
                      {identity.grading}
                    </Badge>
                  ) : null}
                </div>
              </div>

              <div className="space-y-2 p-4">
                <h1 className="text-2xl leading-tight sm:text-3xl">{identity.player}</h1>
                <p className="text-sm text-muted">
                  {identity.set} · {identity.season}
                </p>
                <div className="flex items-center justify-between gap-2 border-t border-dashed border-line pt-3">
                  <span className="text-[0.7rem] text-muted">{t('card.saved')}</span>
                  <span className="text-[0.7rem] font-bold text-muted">
                    {formatRelative(card.updatedAt)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/scan"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 text-sm font-bold text-ink transition-colors hover:bg-surface-2"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                {t('card.scanAgain')}
              </Link>
              <Button variant="secondary" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t('card.delete')}
              </Button>
            </div>
          </aside>

          <section className="space-y-5">
            <div className="rounded-card border border-line bg-surface p-5 shadow-soft">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-muted">{t('card.latest')}</p>
                  <p className="tabular mt-1 font-display text-[clamp(2.6rem,9vw,4.2rem)] font-extrabold leading-none tracking-[-0.055em]">
                    {price ? formatCurrency(price.median, price.currency) : t('card.noPriceTitle')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {price?.isDemo ? (
                    <Badge tone="gold">
                      <FlaskConical className="h-3 w-3" aria-hidden="true" />
                      {t('price.demoTitle')}
                    </Badge>
                  ) : null}
                  {price ? (
                    <Badge tone="neutral">{t('units.sales', { count: price.count })}</Badge>
                  ) : null}
                </div>
              </div>

              {price ? (
                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatDate(price.fetchedAt)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    {price.providerName}
                  </span>
                </p>
              ) : (
                <p className="mt-3 text-sm leading-relaxed text-muted">{t('card.noPriceBody')}</p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex rounded-xl border border-line bg-canvas p-0.5"
                  role="group"
                  aria-label={t('price.window')}
                >
                  {([30, 90] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setWindowDays(value)}
                      aria-pressed={windowDays === value}
                      className={
                        windowDays === value
                          ? 'min-h-9 rounded-lg bg-primary px-3 text-xs font-bold text-on-primary'
                          : 'min-h-9 rounded-lg px-3 text-xs font-bold text-muted transition-colors hover:text-ink'
                      }
                    >
                      {t(value === 30 ? 'price.days30' : 'price.days90')}
                    </button>
                  ))}
                </div>
                <Button size="sm" variant="secondary" onClick={() => void handleFetch()} loading={fetching}>
                  {fetching ? t('price.loading') : t('price.retry')}
                </Button>
              </div>
            </div>

            <section className="rounded-card border border-line bg-surface p-5">
              <h2 className="text-xl">{t('price.chart')}</h2>
              <p className="mt-1 text-sm text-muted">{t('price.chartValue')}</p>
              <div className="mt-4">
                {snapshots === undefined ? (
                  <Skeleton className="h-48 w-full" />
                ) : (
                  <PriceChart points={series} currency={price?.currency ?? 'EUR'} />
                )}
              </div>
            </section>

            {fetching ? (
              <PriceSkeleton />
            ) : reportForWindow ? (
              <PriceReportView
                report={reportForWindow}
                onRetry={() => void handleFetch()}
                retrying={fetching}
              />
            ) : latestReport ? (
              <PriceReportView
                report={latestReport}
                onRetry={() => void handleFetch()}
                retrying={fetching}
              />
            ) : (
              <div className="rounded-card border border-dashed border-line bg-surface/60 p-6 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                  <LoaderCircle className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-2xl">{t('card.noPriceTitle')}</h2>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
                  {t('card.noPriceBody')}
                </p>
                <Button className="mt-5" onClick={() => void handleFetch()} loading={fetching}>
                  {t('confirm.submit')}
                </Button>
              </div>
            )}

            <section className="rounded-card border border-line bg-surface p-5">
              <h2 className="text-xl">{t('card.details')}</h2>
              <dl className="mt-3 divide-y divide-line/70">
                {detailRows.map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                    <dt className="shrink-0 text-muted">{label}</dt>
                    <dd className="text-right font-bold">{value || t('common.unknown')}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 rounded-xl border border-line bg-canvas/55 p-3 text-xs leading-relaxed text-muted">
                {t('price.disclaimer')}
              </p>
            </section>
          </section>
        </div>
      </div>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={t('card.deleteTitle')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={() => void handleDelete()} loading={deleting}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {t('common.delete')}
            </Button>
          </>
        }
      >
        {t('card.deleteBody')}
      </Dialog>
    </div>
  );
}
