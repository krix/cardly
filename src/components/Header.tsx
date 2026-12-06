import { Link, NavLink } from 'react-router-dom';
import { Moon, Settings, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandMark } from './BrandMark';
import { Button } from './ui/Button';
import { cn } from '@/lib/cn';
import { useTheme } from '@/hooks/useTheme';

export function Header() {
  const { t } = useTranslation();
  const { isDark, setMode } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-line/80">
      {/*
        Der Statusleisten-Streifen bleibt deckend. Sonst scheint der Blur der
        Kopfzeile auf dem iPhone hinter Dynamic Island/Statusleiste durch.
      */}
      <div className="h-[env(safe-area-inset-top)] bg-canvas" aria-hidden="true" />
      <div className="bg-canvas/88 backdrop-blur-xl">
        <div className="mx-auto flex h-[4.25rem] max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="group flex items-center gap-2.5 rounded-xl" aria-label={t('app.name')}>
            <BrandMark className="h-9 w-9 text-primary transition-transform duration-200 group-hover:-rotate-6" />
            <span className="font-display text-[1.45rem] font-extrabold tracking-[-0.045em]">
              Cardly
            </span>
          </Link>

          <nav aria-label={t('nav.settings')} className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMode(isDark ? 'light' : 'dark')}
              aria-label={isDark ? t('theme.light') : t('theme.dark')}
              title={isDark ? t('theme.light') : t('theme.dark')}
            >
              {isDark ? (
                <Sun className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
              ) : (
                <Moon className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
              )}
            </Button>
            <NavLink
              to="/einstellungen"
              className={({ isActive }) =>
                cn(
                  'inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors',
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-ink hover:bg-surface-2',
                )
              }
              aria-label={t('nav.settings')}
              title={t('nav.settings')}
            >
              <Settings className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
            </NavLink>
          </nav>
        </div>
      </div>
    </header>
  );
}
