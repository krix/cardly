import { lazy, Suspense } from 'react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Header } from '@/components/Header';
import { BottomNav } from '@/components/BottomNav';
import { OfflineBanner } from '@/components/OfflineBanner';
import { PwaUpdater } from '@/components/PwaUpdater';
import { ScrollToTop } from '@/components/ScrollToTop';
import { Skeleton } from '@/components/ui/Skeleton';

const HomePage = lazy(() => import('@/pages/HomePage').then((module) => ({ default: module.HomePage })));
const ScanPage = lazy(() => import('@/pages/ScanPage').then((module) => ({ default: module.ScanPage })));
const ConfirmPage = lazy(() =>
  import('@/pages/ConfirmPage').then((module) => ({ default: module.ConfirmPage })),
);
const CollectionPage = lazy(() =>
  import('@/pages/CollectionPage').then((module) => ({ default: module.CollectionPage })),
);
const CardDetailPage = lazy(() =>
  import('@/pages/CardDetailPage').then((module) => ({ default: module.CardDetailPage })),
);
const HistoryPage = lazy(() =>
  import('@/pages/HistoryPage').then((module) => ({ default: module.HistoryPage })),
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((module) => ({ default: module.SettingsPage })),
);
const PrivacyPage = lazy(() =>
  import('@/pages/PrivacyPage').then((module) => ({ default: module.PrivacyPage })),
);
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
);

function PageFallback() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8" role="status" aria-label={t('common.loading')}>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="mt-4 h-4 w-64" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="aspect-[5/7] w-full rounded-card" />
        ))}
      </div>
    </div>
  );
}

function AppShell() {
  const { t } = useTranslation();

  return (
    <div className="min-h-dvh">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-xl bg-primary px-4 py-3 font-bold text-on-primary focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        {t('a11y.skipToContent')}
      </a>
      <ScrollToTop />
      <Header />
      <OfflineBanner />
      <main id="main-content">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <BottomNav />
      <PwaUpdater />
    </div>
  );
}

export function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/scan" element={<ScanPage />} />
        <Route path="/bestaetigen" element={<ConfirmPage />} />
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/sammlung" element={<CollectionPage />} />
          <Route path="/karte/:id" element={<CardDetailPage />} />
          <Route path="/verlauf" element={<HistoryPage />} />
          <Route path="/einstellungen" element={<SettingsPage />} />
          <Route path="/datenschutz" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
