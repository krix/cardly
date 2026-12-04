import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Camera,
  Check,
  FlaskConical,
  LoaderCircle,
  ScanLine,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import type { CardIdentity } from '@shared/schemas/card';
import { buildCardKey } from '@shared/pricing/normalize';
import { clearDraft, loadDraft } from '@/lib/draft';
import { dataUrlToBlob } from '@/lib/image';
import { findCardByKey, savePriceSnapshot, saveScannedCard } from '@/lib/db';
import { fetchPrice } from '@/lib/api';
import { ApiError } from '@/lib/errors';
import { usePageTitle } from '@/hooks/usePageTitle';
import { CardForm } from '@/components/identify/CardForm';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { cn } from '@/lib/cn';

export function ConfirmPage() {
  const { t } = useTranslation();
  usePageTitle(t('confirm.title'));

  const navigate = useNavigate();
  const [draft] = useState(() => loadDraft());
  const [identity, setIdentity] = useState<CardIdentity | null>(draft?.vision.card ?? null);
  const [errors, setErrors] = useState<Partial<Record<keyof CardIdentity, string>>>({});
  const [existingId, setExistingId] = useState<string | undefined>();
  const [mergeExisting, setMergeExisting] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMode, setSaveMode] = useState<'price' | 'only'>('price');
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!identity) return;
    let active = true;
    const cardKey = buildCardKey(identity);
    void findCardByKey(cardKey).then((card) => {
      if (active) setExistingId(card?.id);
    });
    return () => {
      active = false;
    };
  }, [identity]);

  if (!draft || !identity) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-2xl items-center px-4">
        <EmptyState
          className="w-full"
          icon={<ScanLine className="h-7 w-7" aria-hidden="true" />}
          title={t('confirm.noDraftTitle')}
          body={t('confirm.noDraftBody')}
          action={
            <Link
              to="/scan"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-bold text-on-primary"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              {t('scan.title')}
            </Link>
          }
        />
      </div>
    );
  }

  const validate = (): boolean => {
    const next: Partial<Record<keyof CardIdentity, string>> = {};
    if (!identity.player.trim()) next.player = t('confirm.required');
    if (!identity.manufacturer.trim()) next.manufacturer = t('confirm.required');
    if (!identity.set.trim()) next.set = t('confirm.required');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persistAndGo = async (withPrice: boolean) => {
    setSaveMode(withPrice ? 'price' : 'only');
    setSaving(true);
    setSubmitError(null);

    try {
      const imageBlob = await dataUrlToBlob(draft.imageDataUrl);
      const card = await saveScannedCard({
        identity,
        imageBlob,
        imageWidth: draft.imageWidth,
        imageHeight: draft.imageHeight,
        existingId: mergeExisting ? existingId : undefined,
      });

      clearDraft();

      if (!withPrice) {
        navigate(`/karte/${card.id}`, { replace: true });
        return;
      }

      try {
        const report = await fetchPrice(card.identity, 90);
        await savePriceSnapshot(card.id, report);
        navigate(`/karte/${card.id}`, { replace: true });
      } catch (caught) {
        const code = caught instanceof ApiError ? caught.code : 'UNKNOWN';
        navigate(`/karte/${card.id}`, {
          replace: true,
          state: { priceError: code },
        });
      }
    } catch (caught) {
      setSaving(false);
      setSubmitError(caught instanceof Error ? caught.message : t('errors.UNKNOWN'));
    }
  };

  const onSubmit = () => {
    if (!validate()) return;
    void persistAndGo(true);
  };

  return (
    <div className="min-h-dvh">
      <header className="safe-top sticky top-0 z-30 border-b border-line/80 bg-canvas/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[4.25rem] max-w-4xl items-center gap-3 px-4 sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              clearDraft();
              navigate('/scan', { replace: true });
            }}
            aria-label={t('confirm.backToScan')}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl leading-tight">{t('confirm.title')}</h1>
            <p className="truncate text-[0.72rem] text-muted">{t('confirm.subtitle')}</p>
          </div>
          <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
            {[0, 1, 2].map((step) => (
              <span
                key={step}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  step === 0 ? 'w-6 bg-primary/35' : step === 1 ? 'w-9 bg-primary' : 'w-6 bg-line',
                )}
              />
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pb-10 pt-5 sm:px-6 sm:pt-7">
        <div className="grid gap-6 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
          <aside className="lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
              <div className="relative aspect-[5/7] overflow-hidden bg-surface-2">
                <img
                  src={draft.imageDataUrl}
                  alt={t('confirm.photoAlt')}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(transparent,rgba(3,12,8,0.78))] p-4 pt-14">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="ink" className="border-white/20 bg-black/35 text-white backdrop-blur">
                      {identity.variant}
                    </Badge>
                    <Badge tone="ink" className="border-white/20 bg-black/35 text-white backdrop-blur">
                      {identity.grading}
                    </Badge>
                    {draft.vision.provider === 'demo' ? (
                      <Badge tone="gold" className="bg-[#f4cf80]/20 text-[#ffe6ad] backdrop-blur">
                        <FlaskConical className="h-3 w-3" aria-hidden="true" />
                        {t('scan.demoBadge')}
                      </Badge>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="space-y-2 p-4">
                <p className="text-sm font-bold">{identity.player || t('common.unknown')}</p>
                <p className="text-xs text-muted">
                  {identity.set} · {identity.season}
                </p>
                <div className="flex items-center gap-2 border-t border-dashed border-line pt-3 text-[0.7rem] text-muted">
                  <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  {t('card.photoNotice')}
                </div>
              </div>
            </div>

            <Button
              variant="secondary"
              fullWidth
              className="mt-3"
              onClick={() => {
                clearDraft();
                navigate('/scan', { replace: true });
              }}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              {t('confirm.backToScan')}
            </Button>
          </aside>

          <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
            <div className="mb-5 space-y-3">
              {draft.vision.provider === 'demo' ? (
                <div className="flex gap-3 rounded-2xl border border-gold/35 bg-gold/10 p-3.5 text-sm leading-relaxed">
                  <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  <span>{t('confirm.demoWarning')}</span>
                </div>
              ) : null}

              {draft.vision.quality.blurWarning || draft.blurWarning ? (
                <div className="flex gap-2 rounded-xl border border-gold/30 bg-gold/10 p-3 text-sm">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  {t('confirm.qualityBlur')}
                </div>
              ) : draft.vision.quality.glareWarning ? (
                <div className="flex gap-2 rounded-xl border border-gold/30 bg-gold/10 p-3 text-sm">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  {t('confirm.qualityGlare')}
                </div>
              ) : null}

              {draft.vision.confidence < 0.7 ? (
                <p className="text-xs leading-relaxed text-muted">{t('confirm.recognitionWarning')}</p>
              ) : null}

              {submitError ? (
                <p className="rounded-xl border border-signal/30 bg-signal/10 p-3 text-sm text-signal" role="alert">
                  {submitError}
                </p>
              ) : null}
            </div>

            <CardForm
              value={identity}
              onChange={(next) => {
                setIdentity(next);
                setErrors({});
              }}
              fieldConfidence={draft.vision.fieldConfidence}
              errors={errors}
              onSubmit={onSubmit}
              onSaveWithoutPrice={() => {
                if (!validate()) return;
                void persistAndGo(false);
              }}
              saving={saving}
              existing={Boolean(existingId)}
              mergeExisting={mergeExisting}
              onSetMergeExisting={setMergeExisting}
            />
          </section>
        </div>
      </main>

      {saving ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 px-5 backdrop-blur-md"
          role="status"
          aria-live="polite"
        >
          <div className="w-full max-w-sm rounded-card border border-line bg-surface p-6 text-center shadow-soft">
            <LoaderCircle className="mx-auto h-10 w-10 animate-spin text-primary" aria-hidden="true" />
            <h2 className="mt-4 text-2xl">
              {saveMode === 'price' ? t('confirm.saving') : t('confirm.saveOnly')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {saveMode === 'price' ? t('confirm.savingHint') : t('common.loading')}
            </p>
            {saveMode === 'price' ? (
              <div className="mt-5 flex items-center justify-center gap-2 text-xs font-bold text-muted">
                <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                Median · Spanne · Quelle
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
