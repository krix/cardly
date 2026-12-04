import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownWideNarrow,
  Download,
  LayoutGrid,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { db } from '@/lib/db';
import { exportCollectionCsv } from '@/lib/csv';
import { formatCurrency } from '@/lib/format';
import { usePageTitle } from '@/hooks/usePageTitle';
import { CollectionCard } from '@/components/collection/CollectionCard';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses, Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { inputClasses, Select } from '@/components/ui/Field';
import { CardSkeleton } from '@/components/ui/Skeleton';

type SortMode = 'newest' | 'value' | 'player';

export function CollectionPage() {
  const { t } = useTranslation();
  usePageTitle(t('collection.title'));

  const cards = useLiveQuery(() => db.cards.orderBy('createdAt').reverse().toArray(), []);
  const [query, setQuery] = useState('');
  const [manufacturer, setManufacturer] = useState('all');
  const [sort, setSort] = useState<SortMode>('newest');

  const manufacturers = useMemo(() => {
    if (!cards) return [];
    return [...new Set(cards.map((card) => card.identity.manufacturer.trim()).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b, 'de'),
    );
  }, [cards]);

  const filtered = useMemo(() => {
    if (!cards) return [];
    const needle = query.trim().toLowerCase();
    const result = cards.filter((card) => {
      if (manufacturer !== 'all' && card.identity.manufacturer !== manufacturer) return false;
      if (!needle) return true;
      return [card.identity.player, card.identity.set, card.identity.club, card.identity.season]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });

    return result.sort((a, b) => {
      if (sort === 'value') {
        return (b.lastPrice?.median ?? -1) - (a.lastPrice?.median ?? -1);
      }
      if (sort === 'player') {
        return a.identity.player.localeCompare(b.identity.player, 'de');
      }
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [cards, manufacturer, query, sort]);

  const totalValue = useMemo(
    () => (cards ?? []).reduce((sum, card) => sum + (card.lastPrice?.median ?? 0), 0),
    [cards],
  );

  const hasFilters = query.trim().length > 0 || manufacturer !== 'all';

  return (
    <div className="pb-nav mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl sm:text-5xl">{t('collection.title')}</h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">{t('collection.subtitle')}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={!cards || cards.length === 0}
          onClick={() => cards && exportCollectionCsv(cards)}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {t('collection.export')}
        </Button>
      </header>

      <section className="mt-5 grid grid-cols-2 overflow-hidden rounded-card border border-line bg-surface">
        <div className="border-r border-dashed border-line p-4 sm:p-5">
          <p className="text-[0.68rem] font-bold text-muted">{t('collection.total')}</p>
          <p className="tabular mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-4xl">
            {totalValue > 0 ? formatCurrency(totalValue) : t('collection.valueUnknown')}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[0.68rem] font-bold text-muted">{t('collection.count')}</p>
          <p className="tabular mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-4xl">
            {cards?.length ?? '–'}
          </p>
        </div>
      </section>

      <div className="mt-5 space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('collection.search')}
            aria-label={t('collection.search')}
            className={`${inputClasses} pl-10`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="filter-manufacturer">
            {t('collection.filterManufacturer')}
          </label>
          <div className="relative min-w-40 flex-1 sm:max-w-56">
            <SlidersHorizontal
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Select
              id="filter-manufacturer"
              value={manufacturer}
              onChange={(event) => setManufacturer(event.target.value)}
              className="pl-9"
            >
              <option value="all">{t('collection.allManufacturers')}</option>
              {manufacturers.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </Select>
          </div>

          <label className="sr-only" htmlFor="sort-mode">
            {t('collection.sort')}
          </label>
          <div className="relative min-w-40 flex-1 sm:max-w-56">
            <ArrowDownWideNarrow
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Select
              id="sort-mode"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortMode)}
              className="pl-9"
            >
              <option value="newest">{t('collection.sortNewest')}</option>
              <option value="value">{t('collection.sortValue')}</option>
              <option value="player">{t('collection.sortPlayer')}</option>
            </Select>
          </div>

          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery('');
                setManufacturer('all');
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              {t('collection.removeFilters')}
            </Button>
          ) : null}
        </div>

        {cards && cards.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <Badge tone="neutral">{t('units.cards', { count: filtered.length })}</Badge>
            <span>{t('collection.exportHint')}</span>
          </div>
        ) : null}
      </div>

      <section className="mt-4">
        {cards === undefined ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <CardSkeleton key={index} />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <EmptyState
            icon={<LayoutGrid className="h-7 w-7" aria-hidden="true" />}
            title={t('collection.emptyTitle')}
            body={t('collection.emptyBody')}
            action={
              <Link to="/scan" className={buttonClasses('primary', 'lg')}>
                {t('collection.emptyCta')}
              </Link>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="h-7 w-7" aria-hidden="true" />}
            title={t('collection.noResults')}
            body={t('collection.noResultsBody')}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setManufacturer('all');
                }}
              >
                {t('collection.removeFilters')}
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((card, index) => (
              <CollectionCard key={card.id} card={card} eager={index < 4} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
