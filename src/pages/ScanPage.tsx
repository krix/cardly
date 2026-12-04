import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Camera,
  Check,
  Images,
  LoaderCircle,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  SwitchCamera,
  TriangleAlert,
  X,
} from 'lucide-react';
import { ApiError, errorTranslationKey } from '@/lib/errors';
import { identifyCard } from '@/lib/api';
import { captureVideoFrame, prepareImage } from '@/lib/image';
import { saveDraft } from '@/lib/draft';
import { useCamera } from '@/hooks/useCamera';
import { usePageTitle } from '@/hooks/usePageTitle';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

type Phase = 'camera' | 'processing' | 'error';

interface ScanError {
  code: string;
  message?: string;
}

function usePreviewUrl() {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const currentRef = useRef<string | null>(null);

  const replace = (next: string | null) => {
    if (currentRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(currentRef.current);
    }
    currentRef.current = next;
    setPreviewUrl(next);
  };

  useEffect(
    () => () => {
      if (currentRef.current?.startsWith('blob:')) URL.revokeObjectURL(currentRef.current);
    },
    [],
  );

  return [previewUrl, replace] as const;
}

export function ScanPage() {
  const { t } = useTranslation();
  usePageTitle(t('scan.title'));

  const navigate = useNavigate();
  const camera = useCamera(true);
  const [phase, setPhase] = useState<Phase>('camera');
  const [processingStep, setProcessingStep] = useState(0);
  const [error, setError] = useState<ScanError | null>(null);
  const [previewUrl, setPreviewUrl] = usePreviewUrl();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (phase !== 'processing') {
      setProcessingStep(0);
      return;
    }
    const first = window.setTimeout(() => setProcessingStep(1), 900);
    const second = window.setTimeout(() => setProcessingStep(2), 2_200);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
    };
  }, [phase]);

  const analyze = async (blob: Blob) => {
    setPhase('processing');
    setError(null);

    try {
      const prepared = await prepareImage(blob);
      if (!mountedRef.current) return;
      setPreviewUrl(prepared.dataUrl);

      const vision = await identifyCard(prepared.blob);
      if (!mountedRef.current) return;

      if (!vision.isCard || !vision.card) {
        setPhase('error');
        setError({ code: 'NO_CARD', message: vision.message });
        return;
      }

      saveDraft({
        imageDataUrl: prepared.dataUrl,
        imageWidth: prepared.width,
        imageHeight: prepared.height,
        vision,
        blurWarning: prepared.blurWarning,
        createdAt: new Date().toISOString(),
      });

      navigate('/bestaetigen', { replace: true });
    } catch (caught) {
      if (!mountedRef.current) return;
      const apiError = caught instanceof ApiError ? caught : null;
      setPhase('error');
      setError({
        code: apiError?.code ?? 'UNKNOWN',
        message: apiError?.message ?? (caught instanceof Error ? caught.message : undefined),
      });
    }
  };

  const capture = async () => {
    if (!camera.videoRef.current || camera.status !== 'ready') return;
    try {
      const blob = await captureVideoFrame(camera.videoRef.current);
      const rawUrl = URL.createObjectURL(blob);
      setPreviewUrl(rawUrl);
      setPhase('processing');
      await analyze(blob);
    } catch (caught) {
      setPhase('error');
      setError({
        code: 'UNKNOWN',
        message: caught instanceof Error ? caught.message : undefined,
      });
    }
  };

  const onFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhase('error');
      setError({ code: 'IMAGE_TYPE' });
      return;
    }
    const rawUrl = URL.createObjectURL(file);
    setPreviewUrl(rawUrl);
    setPhase('processing');
    await analyze(file);
  };

  const retry = () => {
    if (previewUrl) {
      setPhase('processing');
      void (async () => {
        try {
          const response = await fetch(previewUrl);
          await analyze(await response.blob());
        } catch {
          setPhase('error');
          setError({ code: 'IMAGE_INVALID' });
        }
      })();
      return;
    }
    setPhase('camera');
    setError(null);
    void camera.start();
  };

  const reset = () => {
    setPhase('camera');
    setError(null);
    setPreviewUrl(null);
    void camera.start();
  };

  const errorIsNoCard = error?.code === 'NO_CARD';
  const errorIsPermission =
    camera.errorCode === 'PERMISSION_DENIED' ||
    camera.errorCode === 'NO_CAMERA' ||
    camera.errorCode === 'BUSY';
  const errorIsSecure =
    camera.errorCode === 'INSECURE' || camera.errorCode === 'UNSUPPORTED';

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#06110c] text-white">
      <div className="safe-top relative z-20 flex items-center justify-between px-4 py-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/16"
          aria-label={t('scan.close')}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="text-center">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-white/55">
            Cardly
          </p>
          <h1 className="text-lg leading-tight">{t('scan.title')}</h1>
        </div>
        <button
          type="button"
          onClick={camera.flip}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/16"
          aria-label={t('scan.flip')}
        >
          <SwitchCamera className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="absolute inset-0">
        {previewUrl ? (
          <img src={previewUrl} alt="" className="h-full w-full object-cover opacity-70" />
        ) : null}
        <video
          ref={camera.videoRef}
          playsInline
          muted
          autoPlay
          className={cn(
            'h-full w-full object-cover transition-opacity duration-300',
            previewUrl ? 'opacity-0' : 'opacity-100',
          )}
          aria-label={t('scan.title')}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,12,8,0.78),transparent_24%,transparent_54%,rgba(3,12,8,0.94))]" />
      </div>

      {phase === 'camera' && camera.status === 'ready' ? (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-[7.5rem] flex justify-center px-5">
            <div className="w-full max-w-[22rem] text-center">
              <p className="text-sm font-bold text-white/80">{t('scan.subtitle')}</p>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-5">
            <div className="scan-corners relative aspect-[5/7] w-[78vw] max-w-[21rem] rounded-xl border border-white/20 bg-white/[0.045]">
              <div className="absolute inset-x-4 top-1/2 h-px -translate-y-1/2 bg-white/15" />
              <div className="absolute left-1/2 top-4 bottom-4 w-px -translate-x-1/2 bg-white/10" />
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 z-20 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto mb-5 flex max-w-md flex-wrap justify-center gap-2">
              {[t('scan.tip1'), t('scan.tip2'), t('scan.tip3')].map((tip) => (
                <span
                  key={tip}
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/25 px-2.5 py-1 text-[0.68rem] font-bold text-white/75 backdrop-blur"
                >
                  <Check className="h-3 w-3 text-[#8befc7]" aria-hidden="true" />
                  {tip}
                </span>
              ))}
            </div>

            <div className="mx-auto grid max-w-md grid-cols-3 items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-14 flex-col items-center justify-center gap-1 rounded-2xl bg-white/10 text-white/85 backdrop-blur transition hover:bg-white/16"
                aria-label={t('scan.gallery')}
              >
                <Images className="h-5 w-5" aria-hidden="true" />
                <span className="text-[0.62rem] font-bold">{t('scan.gallery')}</span>
              </button>

              <button
                type="button"
                onClick={() => void capture()}
                className="mx-auto flex h-[4.8rem] w-[4.8rem] items-center justify-center rounded-full border-4 border-white bg-white/12 shadow-[0_0_0_1px_rgba(0,0,0,0.35)] backdrop-blur transition active:scale-95"
                aria-label={t('scan.shutter')}
              >
                <span className="flex h-[3.7rem] w-[3.7rem] items-center justify-center rounded-full bg-[#f6f2e7] text-[#0b2319]">
                  <Camera className="h-7 w-7" aria-hidden="true" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => void camera.start()}
                className="flex h-14 flex-col items-center justify-center gap-1 rounded-2xl bg-white/10 text-white/85 backdrop-blur transition hover:bg-white/16"
                aria-label={t('scan.retry')}
              >
                <RefreshCw className="h-5 w-5" aria-hidden="true" />
                <span className="text-[0.62rem] font-bold">{t('scan.retry')}</span>
              </button>
            </div>

            <p className="mx-auto mt-4 max-w-sm text-center text-[0.66rem] leading-relaxed text-white/50">
              {t('scan.cameraHint')}
            </p>
          </div>
        </>
      ) : null}

      {phase === 'camera' && camera.status !== 'ready' ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center px-5 pb-24">
          <div className="w-full max-w-md rounded-card border border-white/15 bg-[#102019]/95 p-6 shadow-soft backdrop-blur-xl">
            {camera.status === 'starting' ? (
              <div className="flex flex-col items-center py-8 text-center">
                <LoaderCircle className="h-9 w-9 animate-spin text-[#8befc7]" aria-hidden="true" />
                <p className="mt-4 font-bold">{t('scan.starting')}</p>
              </div>
            ) : (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ffb59f]/15 text-[#ffb59f]">
                  <TriangleAlert className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-2xl text-white">
                  {errorIsSecure ? t('scan.insecureTitle') : t('scan.permissionTitle')}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-white/65">
                  {errorIsSecure ? t('scan.insecureBody') : t('scan.permissionBody')}
                </p>
                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  {!errorIsPermission && !errorIsSecure ? null : (
                    <Button
                      variant="primary"
                      onClick={() => void camera.start()}
                      className="bg-[#8befc7] text-[#082018] hover:brightness-105"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      {t('scan.retry')}
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    onClick={() => fileInputRef.current?.click()}
                    className="border-white/20 bg-white/10 text-white hover:bg-white/16"
                  >
                    <Images className="h-4 w-4" aria-hidden="true" />
                    {t('scan.gallery')}
                  </Button>
                  {!errorIsPermission && !errorIsSecure ? (
                    <Button
                      variant="ghost"
                      onClick={() => void camera.start()}
                      className="text-white/75 hover:bg-white/10"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      {t('scan.retry')}
                    </Button>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {phase === 'processing' ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#04100b]/68 px-5 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-card border border-white/15 bg-[#102019]/96 p-6 shadow-soft">
            <div className="flex items-center gap-3">
              <LoaderCircle className="h-7 w-7 animate-spin text-[#8befc7]" aria-hidden="true" />
              <div>
                <h2 className="text-xl text-white">{t('scan.processingTitle')}</h2>
                <p className="text-xs text-white/50">{t('scan.processingHint')}</p>
              </div>
            </div>
            <ol className="mt-5 space-y-3">
              {[t('scan.processing1'), t('scan.processing2'), t('scan.processing3')].map(
                (step, index) => {
                  const active = index <= processingStep;
                  return (
                    <li
                      key={step}
                      className={cn(
                        'flex items-center gap-3 text-sm transition-opacity',
                        active ? 'text-white/90' : 'text-white/35',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full border text-[0.6rem] font-bold',
                          active
                            ? 'border-[#8befc7]/50 bg-[#8befc7]/15 text-[#8befc7]'
                            : 'border-white/15',
                        )}
                      >
                        {index < processingStep ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          index + 1
                        )}
                      </span>
                      {step}
                    </li>
                  );
                },
              )}
            </ol>
            <div className="mt-5 flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-[0.7rem] leading-relaxed text-white/55">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8befc7]" aria-hidden="true" />
              {t('scan.trustNote')}
            </div>
          </div>
        </div>
      ) : null}

      {phase === 'error' ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#04100b]/78 px-5 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-card border border-white/15 bg-[#102019]/97 p-6 shadow-soft">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ffb59f]/15 text-[#ffb59f]">
              <TriangleAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-2xl text-white">
              {errorIsNoCard ? t('scan.cardNotFoundTitle') : t('scan.processingTitle')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/65">
              {errorIsNoCard
                ? t('scan.cardNotFoundBody')
                : error
                  ? t(errorTranslationKey(error))
                  : t('errors.UNKNOWN')}
            </p>
            {error?.message && !errorIsNoCard ? (
              <p className="mt-2 break-words text-xs text-white/40">{error.message}</p>
            ) : null}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                onClick={() => void retry()}
                className="bg-[#8befc7] text-[#082018] hover:brightness-105"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {t('scan.retry')}
              </Button>
              <Button
                variant="secondary"
                onClick={reset}
                className="border-white/20 bg-white/10 text-white hover:bg-white/16"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                {t('scan.newPhoto')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => fileInputRef.current?.click()}
                className="text-white/75 hover:bg-white/10"
              >
                <Images className="h-4 w-4" aria-hidden="true" />
                {t('scan.gallery')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {phase === 'camera' ? (
        <div className="pointer-events-none absolute bottom-28 left-1/2 z-10 -translate-x-1/2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[0.62rem] font-bold text-white/45 backdrop-blur">
            <ScanLine className="h-3 w-3" aria-hidden="true" />
            5 : 7
          </span>
        </div>
      ) : null}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => void onFile(event)}
      />
    </div>
  );
}
