import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { Camera, ChevronRight, FlaskConical, Info, Layers, ScanLine, Sparkles } from 'lucide-react';
import { db } from '@/lib/db';
import { formatCurrency, formatDate } from '@/lib/format';
import { usePageTitle } from '@/hooks/usePageTitle';
import { CollectionCard } from '@/components/collection/CollectionCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { buttonClasses } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export function HomePage() {
  const { t } = useTranslation();
  usePageTitle(t('app.name'));

  const cards = useLiveQuery(() => db.cards.orderBy('updatedAt').reverse().toArray(), []);
  const totalValue = cards?.reduce((sum, card) => sum + (card.lastPrice?.median ?? 0), 0) ?? 0;
  const lastUpdated = cards?.find((card) => card.lastPrice)?.lastPrice?.fetchedAt;
  const recent = cards?.slice(0, 6) ?? [];

  return (
    <div className="pb-nav mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-8">
      <section className="foil relative overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-soft sm:p-10">
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            backgroundImage:
              'linear-gradient(115deg, transparent 0 43%, var(--app-glow) 43.2%, transparent 43.4%), linear-gradient(65deg, transparent 0 67%, color-mix(in srgb, var(--app-gold) 18%, transparent) 67.2%, transparent 67.4%)',
          }}
          aria-hidden="true"
        />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.18fr_0.82fr]">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {t('home.kicker')}
            </p>
            <h1 className="mt-4 max-w-2xl text-[clamp(2.6rem,9vw,5.4rem)] leading-[0.92]">
              {t('home.title')}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              {t('home.subtitle')}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/scan" className={buttonClasses('primary', 'lg', false, 'min-w-56')}>
                <Camera className="h-5 w-5" aria-hidden="true" />
                {t('home.scanCta')}
              </Link>
              <span className="inline-flex items-center gap-2 text-sm text-muted">
                <span className="flex gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  <span className="h-1.5 w-1.5 rounded-full bg-primary/60" />
                  <span className="h-1.5 w-1.5 rounded-full bg-primary/30" />
                </span>
                {t('home.scanHint')}
              </span>
            </div>
          </div>

          <div className="relative mx-auto hidden w-full max-w-[19rem] lg:block" aria-hidden="true">
            <div className="absolute inset-x-8 top-8 h-full rotate-6 rounded-[1.1rem] border border-line bg-surface-2" />
            <div className="absolute inset-x-4 top-4 h-full rotate-3 rounded-[1.1rem] border border-line bg-surface" />
            <div className="card-cut relative rounded-[1.1rem] border border-line bg-[linear-gradient(155deg,var(--app-surface),color-mix(in_srgb,var(--app-mint)_24%,var(--app-surface)))] p-4 shadow-soft">
              <div className="flex items-start justify-between text-[0.55rem] font-extrabold tracking-[0.12em] text-muted">
                <span>CARDLY / SCOUT</span>
                <span>2024–25</span>
              </div>
              <div className="scan-corners relative mt-3 aspect-[5/7] overflow-hidden rounded-lg border border-ink/10 bg-surface/65">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_32%,var(--app-mint),transparent_34%),linear-gradient(160deg,transparent_35%,color-mix(in_srgb,var(--app-primary)_16%,transparent))]" />
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <p className="font-display text-3xl font-extrabold leading-none tracking-[-0.06em]">10</p>
                  <p className="mt-1 text-[0.55rem] font-bold text-muted">RAW / TOP LOADER</p>
                </div>
                <div className="absolute left-3 top-3 rounded-full border border-ink/10 bg-canvas/70 px-2 py-0.5 text-[0.48rem] font-extrabold tracking-[0.08em]">
                  MINT
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <div className="space-y-1">
                  <div className="h-1.5 w-24 rounded-full bg-ink/20" />
                  <div className="h-1.5 w-16 rounded-full bg-ink/10" />
                </div>
                <Badge tone="mint">ID</Badge>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-5 rotate-[-4deg] rounded-xl border border-primary/20 bg-primary px-3.5 py-2 text-on-primary shadow-soft">
              <p className="text-[0.5rem] font-extrabold tracking-[0.1em] opacity-70">MEDIAN</p>
              <p className="tabular font-display text-xl font-extrabold leading-none">€ 24,90</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-5 grid grid-cols-3 overflow-hidden rounded-card border border-line bg-surface">
        <div className="border-r border-dashed border-line p-4 sm:p-5">
          <p className="text-[0.68rem] font-bold text-muted">{t('home.totalLabel')}</p>
          <p className="tabular mt-1 font-display text-xl font-extrabold tracking-tight sm:text-3xl">
            {totalValue > 0 ? formatCurrency(totalValue) : t('home.noValue')}
          </p>
        </div>
        <div className="border-r border-dashed border-line p-4 sm:p-5">
          <p className="text-[0.68rem] font-bold text-muted">{t('home.cardsLabel')}</p>
          <p className="tabular mt-1 font-display text-xl font-extrabold tracking-tight sm:text-3xl">
            {cards?.length ?? '–'}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[0.68rem] font-bold text-muted">{t('home.lastUpdate')}</p>
          <p className="mt-1 text-sm font-bold sm:text-base">
            {lastUpdated ? formatDate(lastUpdated) : '–'}
          </p>
        </div>
      </section>

      <section className="mt-9">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="text-2xl sm:text-3xl">{t('home.recent')}</h2>
          {recent.length > 0 ? (
            <Link
              to="/sammlung"
              className="inline-flex min-h-10 items-center gap-1 rounded-lg text-sm font-bold text-primary hover:underline"
            >
              {t('home.viewAll')}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>

        {cards === undefined ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="aspect-[5/7] w-full rounded-card" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        ) : recent.length === 0 ? (
          <EmptyState
            icon={<Layers className="h-7 w-7" aria-hidden="true" />}
            title={t('home.emptyTitle')}
            body={t('home.emptyBody')}
            action={
              <Link to="/scan" className={buttonClasses('primary', 'lg')}>
                <ScanLine className="h-5 w-5" aria-hidden="true" />
                {t('home.emptyCta')}
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {recent.map((card, index) => (
              <CollectionCard key={card.id} card={card} eager={index < 2} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl sm:text-3xl">{t('home.howTitle')}</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ['01', t('home.step1Title'), t('home.step1Body'), <Camera key="camera" className="h-5 w-5" />],
            ['02', t('home.step2Title'), t('home.step2Body'), <FlaskConical key="check" className="h-5 w-5" />],
            ['03', t('home.step3Title'), t('home.step3Body'), <Sparkles key="value" className="h-5 w-5" />],
          ].map(([number, title, body, icon]) => (
            <div key={String(title)} className="rounded-card border border-line bg-surface p-5">
              <div className="flex items-center justify-between">
                <span className="font-display text-2xl font-extrabold text-primary/45">{number}</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  {icon}
                </span>
              </div>
              <h3 className="mt-4 text-xl">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <aside className="mt-8 flex gap-3 rounded-card border border-line bg-surface-2/65 p-4 text-sm leading-relaxed text-muted">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <p>{t('home.disclaimer')}</p>
          <p className="mt-1.5 text-xs">{t('home.demoNote')}</p>
        </div>
      </aside>
    </div>
  );
}
