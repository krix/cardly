import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Check,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FlaskConical,
  Globe2,
  Info,
  KeyRound,
  MonitorSmartphone,
  Moon,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { db, deleteAllData } from '@/lib/db';
import { exportCollectionCsv } from '@/lib/csv';
import { fetchHealth, type HealthResponse } from '@/lib/api';
import {
  getLocalPriceSource,
  getLocalPricingModel,
  saveLocalPricingModel,
  setLocalPriceSource,
  type LocalPriceSource,
} from '@/lib/localPricing';
import {
  clearLocalGeminiKey,
  getLocalGeminiKey,
  getLocalGeminiModel,
  maskApiKey,
  saveLocalGeminiKey,
} from '@/lib/localVision';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useTheme, type ThemeMode } from '@/hooks/useTheme';
import { setAppLanguage, SUPPORTED_LANGUAGES, type AppLanguage } from '@/i18n';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input } from '@/components/ui/Field';
import { cn } from '@/lib/cn';

const THEMES: Array<{ id: ThemeMode; icon: typeof Sun; labelKey: string }> = [
  { id: 'system', icon: MonitorSmartphone, labelKey: 'theme.system' },
  { id: 'light', icon: Sun, labelKey: 'theme.light' },
  { id: 'dark', icon: Moon, labelKey: 'theme.dark' },
];

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  usePageTitle(t('settings.title'));

  const { mode, setMode } = useTheme();
  const install = useInstallPrompt();
  const cards = useLiveQuery(() => db.cards.toArray(), []);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState(false);

  const [geminiKey, setGeminiKey] = useState(() => getLocalGeminiKey() ?? '');
  const [geminiModel, setGeminiModel] = useState(() => getLocalGeminiModel());
  const [priceSource, setPriceSource] = useState<LocalPriceSource>(() => getLocalPriceSource());
  const [pricingModel, setPricingModel] = useState(() => getLocalPricingModel());
  const [showKey, setShowKey] = useState(false);
  const [hasStoredKey, setHasStoredKey] = useState(() => Boolean(getLocalGeminiKey()));
  const [keyStatus, setKeyStatus] = useState<'idle' | 'saved' | 'removed'>('idle');
  const [keyError, setKeyError] = useState<string | null>(null);
  const [updateStatus, setUpdateStatus] = useState<
    'idle' | 'checking' | 'current' | 'available' | 'unavailable' | 'error'
  >('idle');

  const loadHealth = async () => {
    setLoadingHealth(true);
    setHealthError(false);
    try {
      setHealth(await fetchHealth());
    } catch {
      setHealthError(true);
      setHealth(null);
    } finally {
      setLoadingHealth(false);
    }
  };

  useEffect(() => {
    void loadHealth();
  }, []);

  const activeLanguage: AppLanguage = i18n.language.startsWith('en') ? 'en' : 'de';

  const handleClear = async () => {
    setClearing(true);
    try {
      await deleteAllData();
      setCleared(true);
      setConfirmClear(false);
      window.setTimeout(() => setCleared(false), 4_000);
    } finally {
      setClearing(false);
    }
  };

  const handleSaveKey = () => {
    setKeyError(null);
    try {
      saveLocalGeminiKey(geminiKey, geminiModel);
      const trimmedKey = geminiKey.trim();
      setGeminiKey(trimmedKey);
      setGeminiModel(geminiModel.trim() || getLocalGeminiModel());
      setHasStoredKey(true);
      setKeyStatus('saved');
      void loadHealth();
    } catch {
      setKeyStatus('idle');
      setKeyError(t('settings.keyRequired'));
    }
  };

  const handleRemoveKey = () => {
    clearLocalGeminiKey();
    setGeminiKey('');
    setGeminiModel(getLocalGeminiModel());
    setHasStoredKey(false);
    setShowKey(false);
    setKeyError(null);
    setKeyStatus('removed');
    void loadHealth();
  };

  const handlePriceSourceChange = (source: LocalPriceSource) => {
    setLocalPriceSource(source);
    setPriceSource(source);
    void loadHealth();
  };

  const handlePricingModelChange = (value: string) => {
    setPricingModel(value);
    saveLocalPricingModel(value);
  };

  const handleCheckForUpdate = async () => {
    if (!('serviceWorker' in navigator)) {
      setUpdateStatus('unavailable');
      return;
    }

    setUpdateStatus('checking');
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        setUpdateStatus('unavailable');
        return;
      }

      await registration.update();
      setUpdateStatus(registration.waiting || registration.installing ? 'available' : 'current');
    } catch {
      setUpdateStatus('error');
    }
  };

  return (
    <div className="pb-nav mx-auto max-w-3xl px-4 pt-5 sm:px-6 sm:pt-8">
      <header>
        <h1 className="text-4xl sm:text-5xl">{t('settings.title')}</h1>
      </header>

      <div className="mt-5 space-y-4">
        <section className="rounded-card border border-line bg-surface p-5">
          <h2 className="text-xl">{t('settings.appearance')}</h2>

          <div className="mt-4 space-y-4">
            <div>
              <p className="text-sm font-bold">{t('settings.theme')}</p>
              <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label={t('settings.theme')}>
                {THEMES.map((theme) => {
                  const Icon = theme.icon;
                  const active = mode === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setMode(theme.id)}
                      aria-pressed={active}
                      className={cn(
                        'flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold transition-colors',
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-line bg-canvas text-muted hover:text-ink',
                      )}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      {t(theme.labelKey)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="app-language" className="flex items-center gap-2 text-sm font-bold">
                <Globe2 className="h-4 w-4 text-muted" aria-hidden="true" />
                {t('settings.language')}
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {SUPPORTED_LANGUAGES.map((language) => {
                  const active = activeLanguage === language;
                  return (
                    <button
                      key={language}
                      type="button"
                      onClick={() => setAppLanguage(language)}
                      aria-pressed={active}
                      className={cn(
                        'flex min-h-12 items-center justify-between rounded-xl border px-4 text-sm font-bold transition-colors',
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-line bg-canvas text-ink hover:bg-surface-2',
                      )}
                    >
                      {t(`language.${language}`)}
                      {active ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-card border border-line bg-surface p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl">{t('settings.installTitle')}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{t('settings.installBody')}</p>

              {install.installed ? (
                <Badge tone="mint" className="mt-3">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  {t('settings.installed')}
                </Badge>
              ) : install.ios ? (
                <p className="mt-3 rounded-xl border border-line bg-canvas/60 p-3 text-xs leading-relaxed text-muted">
                  {t('settings.iosInstall')}
                </p>
              ) : install.canInstall ? (
                <Button className="mt-3" size="sm" onClick={() => void install.promptInstall()}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {t('settings.installButton')}
                </Button>
              ) : (
                <p className="mt-3 rounded-xl border border-line bg-canvas/60 p-3 text-xs leading-relaxed text-muted">
                  {t('settings.installHint')}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-card border border-line bg-surface p-5">
          <h2 className="text-xl">{t('settings.data')}</h2>
          <div className="mt-4 space-y-2">
            <Button
              variant="secondary"
              fullWidth
              className="justify-start"
              disabled={!cards || cards.length === 0}
              onClick={() => cards && exportCollectionCsv(cards)}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {t('settings.export')}
            </Button>
            <Button
              variant="secondary"
              fullWidth
              className="justify-start text-signal"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {t('settings.clear')}
            </Button>
          </div>
          {cleared ? (
            <p className="mt-3 rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm font-bold text-primary" role="status">
              {t('settings.cleared')}
            </p>
          ) : null}
        </section>

        <section className="rounded-card border border-line bg-surface p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl">{t('settings.keys')}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{t('settings.keysBody')}</p>

              <div className="mt-4 space-y-4">
                <Field
                  label={t('settings.geminiKey')}
                  htmlFor="gemini-api-key"
                  hint={t('settings.geminiKeyHint')}
                >
                  <div className="relative">
                    <Input
                      id="gemini-api-key"
                      type={showKey ? 'text' : 'password'}
                      value={geminiKey}
                      onChange={(event) => {
                        setGeminiKey(event.target.value);
                        setKeyStatus('idle');
                      }}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="AIza…"
                      className="pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((value) => !value)}
                      aria-label={showKey ? t('settings.hideKey') : t('settings.showKey')}
                      className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:text-ink"
                    >
                      {showKey ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </Field>

                <Field
                  label={t('settings.geminiModel')}
                  htmlFor="gemini-model"
                  hint={t('settings.geminiModelHint')}
                >
                  <Input
                    id="gemini-model"
                    value={geminiModel}
                    onChange={(event) => {
                      setGeminiModel(event.target.value);
                      setKeyStatus('idle');
                    }}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="gemini-2.5-flash"
                  />
                </Field>

                {hasStoredKey && geminiKey ? (
                  <Badge tone="mint">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    {t('settings.keyStored', { masked: maskApiKey(geminiKey) })}
                  </Badge>
                ) : null}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button fullWidth onClick={handleSaveKey}>
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    {t('settings.saveKey')}
                  </Button>
                  {hasStoredKey ? (
                    <Button variant="secondary" fullWidth onClick={handleRemoveKey}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {t('settings.removeKey')}
                    </Button>
                  ) : null}
                </div>

                {keyStatus === 'saved' ? (
                  <p
                    className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm font-bold text-primary"
                    role="status"
                  >
                    {t('settings.keySaved')}
                  </p>
                ) : null}
                {keyStatus === 'removed' ? (
                  <p
                    className="rounded-xl border border-line bg-canvas/60 p-3 text-sm font-bold text-muted"
                    role="status"
                  >
                    {t('settings.keyRemoved')}
                  </p>
                ) : null}
                {keyError ? (
                  <p className="rounded-xl border border-signal/30 bg-signal/10 p-3 text-sm font-bold text-signal" role="alert">
                    {keyError}
                  </p>
                ) : null}

                <p className="rounded-xl border border-gold/30 bg-gold/10 p-3 text-xs leading-relaxed text-muted">
                  {t('settings.keyWarning')}
                </p>
                <p className="text-xs leading-relaxed text-muted">{t('settings.keysPriceHint')}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-card border border-line bg-surface p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Search className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl">{t('settings.priceSource')}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {t('settings.priceSourceBody')}
              </p>

              <div
                className="mt-4 grid gap-2 sm:grid-cols-2"
                role="group"
                aria-label={t('settings.priceSource')}
              >
                <button
                  type="button"
                  onClick={() => handlePriceSourceChange('auto')}
                  aria-pressed={priceSource === 'auto'}
                  className={cn(
                    'flex min-h-20 flex-col justify-center gap-1 rounded-xl border px-4 py-3 text-left transition-colors',
                    priceSource === 'auto'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-line bg-canvas text-ink hover:bg-surface-2',
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-bold">
                    <Server className="h-4 w-4" aria-hidden="true" />
                    {t('settings.priceSourceAuto')}
                    {priceSource === 'auto' ? (
                      <Check className="ml-auto h-4 w-4" aria-hidden="true" />
                    ) : null}
                  </span>
                  <span className="text-xs leading-relaxed text-muted">
                    {t('settings.priceSourceAutoHint')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePriceSourceChange('gemini')}
                  aria-pressed={priceSource === 'gemini'}
                  className={cn(
                    'flex min-h-20 flex-col justify-center gap-1 rounded-xl border px-4 py-3 text-left transition-colors',
                    priceSource === 'gemini'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-line bg-canvas text-ink hover:bg-surface-2',
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-bold">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    {t('settings.priceSourceGemini')}
                    {priceSource === 'gemini' ? (
                      <Check className="ml-auto h-4 w-4" aria-hidden="true" />
                    ) : null}
                  </span>
                  <span className="text-xs leading-relaxed text-muted">
                    {t('settings.priceSourceGeminiHint')}
                  </span>
                </button>
              </div>

              {priceSource === 'gemini' ? (
                <div className="mt-4 space-y-4">
                  <Field
                    label={t('settings.priceModel')}
                    htmlFor="gemini-pricing-model"
                    hint={t('settings.priceModelHint')}
                  >
                    <Input
                      id="gemini-pricing-model"
                      value={pricingModel}
                      onChange={(event) => handlePricingModelChange(event.target.value)}
                      onBlur={() => void loadHealth()}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="gemini-3.8-flash"
                    />
                  </Field>

                  {hasStoredKey ? (
                    <Badge tone="mint">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      {t('settings.priceSourceKeyOk')}
                    </Badge>
                  ) : (
                    <p
                      className="rounded-xl border border-gold/30 bg-gold/10 p-3 text-sm font-bold text-ink"
                      role="alert"
                    >
                      {t('settings.priceSourceKeyMissing')}
                    </p>
                  )}

                  <p className="rounded-xl border border-gold/30 bg-gold/10 p-3 text-xs leading-relaxed text-muted">
                    {t('settings.priceSourceWarning')}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section className="rounded-card border border-line bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl">{t('settings.status')}</h2>
              <p className="mt-1 text-sm text-muted">{t('settings.statusBody')}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void loadHealth()}
              aria-label={t('settings.refreshStatus')}
            >
              <RefreshCw className={cn('h-4 w-4', loadingHealth && 'animate-spin')} aria-hidden="true" />
            </Button>
          </div>

          <dl className="mt-4 divide-y divide-line/70">
            <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <dt className="text-muted">{t('settings.vision')}</dt>
              <dd>
                {health ? (
                  <Badge tone={health.vision.provider === 'demo' ? 'gold' : 'mint'}>
                    {health.vision.provider === 'demo' ? (
                      <FlaskConical className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    )}
                    {health.vision.provider === 'demo' ? t('settings.demo') : t('settings.live')}
                  </Badge>
                ) : (
                  <span className="text-xs text-muted">–</span>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <dt className="text-muted">{t('settings.pricing')}</dt>
              <dd>
                {health ? (
                  <Badge
                    tone={
                      health.pricing.provider === 'demo'
                        ? 'gold'
                        : health.pricing.configured === false
                          ? 'signal'
                          : 'mint'
                    }
                  >
                    {health.pricing.provider === 'demo' ? (
                      <FlaskConical className="h-3 w-3" aria-hidden="true" />
                    ) : health.pricing.configured === false ? (
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    )}
                    {health.pricing.provider === 'demo'
                      ? t('settings.demo')
                      : health.pricing.configured === false
                        ? t('settings.notConfigured')
                        : t('settings.live')}
                  </Badge>
                ) : (
                  <span className="text-xs text-muted">–</span>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <dt className="text-muted">{t('settings.cache')}</dt>
              <dd className="text-xs font-bold">
                {priceSource === 'gemini'
                  ? t('settings.cacheLocal')
                  : health
                    ? `${health.cache.entries} · ${Math.round(health.cache.ttlSeconds / 3600)} h`
                    : '–'}
              </dd>
            </div>
          </dl>

          {healthError ? (
            <p className="mt-2 rounded-xl border border-gold/30 bg-gold/10 p-3 text-xs leading-relaxed text-muted">
              {t('settings.offlineHint')}
            </p>
          ) : null}
        </section>

        <section className="rounded-card border border-line bg-surface p-5">
          <h2 className="text-xl">{t('settings.privacy')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t('settings.aboutBody')}</p>
          <Link
            to="/datenschutz"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-canvas px-4 text-sm font-bold text-ink transition-colors hover:bg-surface-2"
          >
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            {t('privacy.title')}
            <ExternalLink className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
          </Link>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-xs text-muted">
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              {t('settings.version')} {__APP_VERSION__}
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleCheckForUpdate()}
              loading={updateStatus === 'checking'}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {t('settings.checkUpdate')}
            </Button>
          </div>
          {updateStatus !== 'idle' && updateStatus !== 'checking' ? (
            <p
              className={cn(
                'mt-3 rounded-xl border p-3 text-xs leading-relaxed',
                updateStatus === 'current' && 'border-primary/30 bg-primary/10 font-bold text-primary',
                updateStatus === 'available' && 'border-gold/30 bg-gold/10 font-bold text-muted',
                (updateStatus === 'unavailable' || updateStatus === 'error') &&
                  'border-line bg-canvas/60 text-muted',
              )}
              role="status"
            >
              {t(`settings.update.${updateStatus}`)}
            </p>
          ) : null}
        </section>
      </div>

      <Dialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title={t('settings.clearTitle')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmClear(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={() => void handleClear()} loading={clearing}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {t('common.delete')}
            </Button>
          </>
        }
      >
        {t('settings.clearBody')}
      </Dialog>
    </div>
  );
}
