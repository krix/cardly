import { WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useOnline } from '@/hooks/useOnline';

export function OfflineBanner() {
  const online = useOnline();
  const { t } = useTranslation();

  if (online) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-signal/25 bg-signal/10 px-4 py-2 text-sm font-bold text-signal"
    >
      <WifiOff className="h-4 w-4" aria-hidden="true" />
      {t('common.offline')} – {t('common.offlineHint')}
    </div>
  );
}
