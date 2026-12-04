import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FlaskConical } from 'lucide-react';
import type { StoredCard } from '@/lib/db';
import { CardThumb } from '@/components/CardThumb';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/format';

export function CollectionCard({ card, eager = false }: { card: StoredCard; eager?: boolean }) {
  const { t } = useTranslation();
  const price = card.lastPrice;

  return (
    <Link
      to={`/karte/${card.id}`}
      className="group block overflow-hidden rounded-card border border-line bg-surface shadow-[0_2px_0_rgba(16,33,26,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-soft focus-visible:-translate-y-0.5"
    >
      <div className="relative">
        <CardThumb
          blob={card.imageBlob}
          alt={t('card.imageAlt', { player: card.identity.player })}
          player={card.identity.player}
          eager={eager}
          className="aspect-[5/7] w-full"
        />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          <Badge tone="ink" className="backdrop-blur-md">
            {card.identity.variant}
          </Badge>
          {price?.isDemo ? (
            <Badge tone="gold" className="backdrop-blur-md">
              <FlaskConical className="h-3 w-3" aria-hidden="true" />
              {t('collection.demo')}
            </Badge>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5 p-3">
        <h3 className="line-clamp-2 text-[1.02rem] leading-tight tracking-[-0.025em]">
          {card.identity.player}
        </h3>
        <p className="line-clamp-1 text-xs text-muted">
          {card.identity.set} · {card.identity.season}
        </p>
        <div className="flex items-end justify-between gap-2 pt-1.5">
          <span className="tabular font-display text-xl font-extrabold tracking-tight">
            {price ? formatCurrency(price.median, price.currency) : t('collection.valueUnknown')}
          </span>
          <span className="pb-0.5 text-[0.68rem] font-bold text-muted">
            {price ? `${price.count}×` : ''}
          </span>
        </div>
      </div>
    </Link>
  );
}
