import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useTranslation } from 'react-i18next';
import { Download, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';

const CHECK_INTERVAL_MS = 60 * 60 * 1_000;

export function PwaUpdater() {
  const { t } = useTranslation();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      window.setInterval(() => {
        if (document.visibilityState === 'visible') void registration.update();
      }, CHECK_INTERVAL_MS);
    },
  });

  useEffect(() => {
    if (!offlineReady) return;
    const timeout = window.setTimeout(() => setOfflineReady(false), 4_000);
    return () => window.clearTimeout(timeout);
  }, [offlineReady, setOfflineReady]);

  if (!needRefresh && !offlineReady) return null;

  return (
    <div
      className="fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3 rounded-card border border-line bg-surface p-4 shadow-soft">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Download className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          {needRefresh ? (
            <>
              <p className="text-sm font-bold">{t('pwa.updateTitle')}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">{t('pwa.updateBody')}</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => void updateServiceWorker(true)}>
                  {t('pwa.update')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
                  {t('pwa.later')}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm font-bold">{t('pwa.offlineReady')}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setNeedRefresh(false);
            setOfflineReady(false);
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          aria-label={t('common.close')}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
