import { NavLink, useLocation } from 'react-router-dom';
import { ChartNoAxesCombined, House, LayoutGrid, ScanLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';

const items = [
  { to: '/', labelKey: 'nav.home', icon: House, end: true },
  { to: '/sammlung', labelKey: 'nav.collection', icon: LayoutGrid, end: false },
  { to: '/scan', labelKey: 'nav.scan', icon: ScanLine, end: false },
  { to: '/verlauf', labelKey: 'nav.history', icon: ChartNoAxesCombined, end: false },
] as const;

export function BottomNav() {
  const { t } = useTranslation();
  const location = useLocation();

  return (
    <nav
      aria-label="Hauptnavigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-canvas/92 backdrop-blur-xl"
    >
      <div className="safe-bottom mx-auto grid max-w-lg grid-cols-4 items-end px-2 pt-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isScan = item.to === '/scan';
          const collectionDetail = item.to === '/sammlung' && location.pathname.startsWith('/karte/');
          const isActive =
            collectionDetail ||
            (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to));

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              aria-label={t(item.labelKey)}
              className={cn(
                'group flex min-h-14 flex-col items-center justify-end gap-1 rounded-xl px-1 pb-1.5 text-[0.68rem] font-bold transition-colors',
                isActive ? 'text-primary' : 'text-muted hover:text-ink',
              )}
            >
              {isScan ? (
                <span
                  className={cn(
                    'card-cut-sm -mt-5 mb-0.5 flex h-12 w-12 items-center justify-center shadow-soft transition-transform group-active:scale-95',
                    isActive
                      ? 'bg-primary text-on-primary ring-2 ring-primary/30 ring-offset-2 ring-offset-canvas'
                      : 'bg-surface-2 text-primary group-hover:bg-primary/15',
                  )}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" strokeWidth={2.2} />
                </span>
              ) : (
                <span
                  className={cn(
                    'mb-0.5 flex h-8 w-12 items-center justify-center rounded-full transition-colors',
                    isActive
                      ? 'bg-primary text-on-primary shadow-soft'
                      : 'bg-transparent group-hover:bg-surface-2',
                  )}
                >
                  <Icon className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" strokeWidth={2.2} />
                </span>
              )}
              <span>{t(item.labelKey)}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
