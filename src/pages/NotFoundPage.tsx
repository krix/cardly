import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Compass } from 'lucide-react';
import { usePageTitle } from '@/hooks/usePageTitle';
import { buttonClasses } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

export function NotFoundPage() {
  const { t } = useTranslation();
  usePageTitle(t('notFound.title'));

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl items-center px-4 pb-nav">
      <EmptyState
        className="w-full"
        icon={<Compass className="h-7 w-7" aria-hidden="true" />}
        title={t('notFound.title')}
        body={t('notFound.body')}
        action={
          <Link to="/" className={buttonClasses('primary', 'lg')}>
            {t('notFound.cta')}
          </Link>
        }
      />
    </div>
  );
}
