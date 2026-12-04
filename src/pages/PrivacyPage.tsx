import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Database, Image, Scale, ShieldAlert, ShieldCheck, Trash2, Users } from 'lucide-react';
import { usePageTitle } from '@/hooks/usePageTitle';

const SECTIONS = [
  { key: 'local', icon: Database },
  { key: 'images', icon: Image },
  { key: 'third', icon: Users },
  { key: 'price', icon: Scale },
  { key: 'estimate', icon: ShieldAlert },
  { key: 'delete', icon: Trash2 },
  { key: 'contact', icon: ShieldCheck },
] as const;

export function PrivacyPage() {
  const { t } = useTranslation();
  usePageTitle(t('privacy.title'));

  return (
    <div className="pb-nav mx-auto max-w-3xl px-4 pt-5 sm:px-6 sm:pt-8">
      <Link
        to="/einstellungen"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg text-sm font-bold text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('privacy.back')}
      </Link>

      <header className="mt-4">
        <h1 className="text-4xl sm:text-5xl">{t('privacy.title')}</h1>
        <p className="mt-3 text-base leading-relaxed text-muted">{t('privacy.intro')}</p>
      </header>

      <div className="mt-6 space-y-3">
        {SECTIONS.map(({ key, icon: Icon }) => (
          <section key={key} className="rounded-card border border-line bg-surface p-5">
            <h2 className="flex items-center gap-2.5 text-xl">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
              </span>
              {t(`privacy.${key}Title`)}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t(`privacy.${key}Body`)}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
