import { useTranslation } from 'react-i18next';
import { Check, RefreshCw } from 'lucide-react';
import {
  CARD_VARIANTS,
  GRADING_OPTIONS,
  type CardIdentity,
  type CardVariant,
  type Grading,
} from '@shared/schemas/card';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';

const LANGUAGES = [
  'Deutsch',
  'Englisch',
  'Spanisch',
  'Italienisch',
  'Französisch',
  'Portugiesisch',
  'Niederländisch',
  'Andere',
];

const MANUFACTURERS = ['Panini', 'Topps', 'Match Attax', 'Upper Deck', 'Fleer', 'Andere'];

interface CardFormProps {
  value: CardIdentity;
  onChange: (next: CardIdentity) => void;
  fieldConfidence: Record<string, number>;
  errors: Partial<Record<keyof CardIdentity, string>>;
  onSubmit: () => void;
  onSaveWithoutPrice: () => void;
  saving: boolean;
  existing: boolean;
  mergeExisting: boolean;
  onSetMergeExisting: (value: boolean) => void;
}

export function CardForm({
  value,
  onChange,
  fieldConfidence,
  errors,
  onSubmit,
  onSaveWithoutPrice,
  saving,
  existing,
  mergeExisting,
  onSetMergeExisting,
}: CardFormProps) {
  const { t } = useTranslation();

  const setField = <K extends keyof CardIdentity>(key: K, next: CardIdentity[K]) => {
    onChange({ ...value, [key]: next });
  };
  const attention = (key: keyof CardIdentity) => {
    const score = fieldConfidence[key];
    return typeof score === 'number' && score < 0.6;
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      noValidate
    >
      {existing ? (
        <div className="rounded-2xl border border-primary/30 bg-primary/8 p-4">
          <p className="text-sm font-bold text-ink">{t('confirm.existingTitle')}</p>
          <p className="mt-1 text-sm text-muted">{t('confirm.existingBody')}</p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => onSetMergeExisting(!mergeExisting)}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {mergeExisting ? t('confirm.existingNew') : t('confirm.mergeBack')}
          </Button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t('confirm.fields.player')}
          htmlFor="player"
          error={errors.player}
          attention={attention('player')}
          attentionLabel={t('confirm.confidenceCheck')}
          className="sm:col-span-2"
        >
          <Input
            id="player"
            value={value.player}
            onChange={(event) => setField('player', event.target.value)}
            autoComplete="off"
            required
            aria-invalid={Boolean(errors.player)}
          />
        </Field>

        <Field label={t('confirm.fields.club')} htmlFor="club">
          <Input
            id="club"
            value={value.club}
            onChange={(event) => setField('club', event.target.value)}
            autoComplete="off"
          />
        </Field>

        <Field
          label={t('confirm.fields.manufacturer')}
          htmlFor="manufacturer"
          error={errors.manufacturer}
          attention={attention('manufacturer')}
          attentionLabel={t('confirm.confidenceCheck')}
        >
          <Input
            id="manufacturer"
            list="manufacturers"
            value={value.manufacturer}
            onChange={(event) => setField('manufacturer', event.target.value)}
            autoComplete="off"
            required
            aria-invalid={Boolean(errors.manufacturer)}
          />
          <datalist id="manufacturers">
            {MANUFACTURERS.map((manufacturer) => (
              <option key={manufacturer} value={manufacturer} />
            ))}
          </datalist>
        </Field>

        <Field
          label={t('confirm.fields.set')}
          htmlFor="set"
          error={errors.set}
          attention={attention('set')}
          attentionLabel={t('confirm.confidenceCheck')}
          className="sm:col-span-2"
        >
          <Input
            id="set"
            value={value.set}
            onChange={(event) => setField('set', event.target.value)}
            autoComplete="off"
            required
            aria-invalid={Boolean(errors.set)}
          />
        </Field>

        <Field
          label={t('confirm.fields.season')}
          htmlFor="season"
          attention={attention('season')}
          attentionLabel={t('confirm.confidenceCheck')}
        >
          <Input
            id="season"
            value={value.season}
            onChange={(event) => setField('season', event.target.value)}
            placeholder="2024/25"
            autoComplete="off"
          />
        </Field>

        <Field
          label={t('confirm.fields.cardNumber')}
          htmlFor="cardNumber"
          attention={attention('cardNumber')}
          attentionLabel={t('confirm.confidenceCheck')}
        >
          <Input
            id="cardNumber"
            value={value.cardNumber}
            onChange={(event) => setField('cardNumber', event.target.value)}
            placeholder="z. B. 189"
            autoComplete="off"
          />
        </Field>

        <Field
          label={t('confirm.fields.variant')}
          htmlFor="variant"
          attention={attention('variant')}
          attentionLabel={t('confirm.confidenceCheck')}
        >
          <Select
            id="variant"
            value={value.variant}
            onChange={(event) => setField('variant', event.target.value as CardVariant)}
          >
            {CARD_VARIANTS.map((variant) => (
              <option key={variant} value={variant}>
                {t(`variant.${variant}`)}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label={t('confirm.fields.language')}
          htmlFor="language"
          attention={attention('language')}
          attentionLabel={t('confirm.confidenceCheck')}
        >
          <Select
            id="language"
            value={value.language}
            onChange={(event) => setField('language', event.target.value)}
          >
            {LANGUAGES.map((language) => (
              <option key={language} value={language}>
                {language}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label={t('confirm.fields.grading')}
          htmlFor="grading"
          attention={attention('grading')}
          attentionLabel={t('confirm.confidenceCheck')}
        >
          <Select
            id="grading"
            value={value.grading}
            onChange={(event) => setField('grading', event.target.value as Grading)}
          >
            {GRADING_OPTIONS.map((grading) => (
              <option key={grading} value={grading}>
                {grading}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label={t('confirm.fields.condition')}
          htmlFor="condition"
          hint={t('confirm.conditionHint')}
          attention={attention('conditionEstimate')}
          attentionLabel={t('confirm.confidenceCheck')}
          className="sm:col-span-2"
        >
          <div className="flex items-center gap-4 rounded-xl border border-line bg-canvas px-4 py-3">
            <input
              id="condition"
              type="range"
              min={1}
              max={10}
              step={0.5}
              value={value.conditionEstimate}
              onChange={(event) => setField('conditionEstimate', Number(event.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-surface-2"
              aria-valuetext={`${value.conditionEstimate} von 10`}
            />
            <output
              htmlFor="condition"
              className="tabular flex h-10 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-2 font-display text-lg font-extrabold"
            >
              {value.conditionEstimate.toFixed(1)}
            </output>
          </div>
        </Field>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-canvas/92 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
        <Button type="submit" size="lg" fullWidth loading={saving}>
          <Check className="h-5 w-5" aria-hidden="true" />
          {saving ? t('confirm.saving') : t('confirm.submit')}
        </Button>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-xs text-muted">{t('confirm.formNote')}</p>
          <button
            type="button"
            className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-muted underline-offset-2 hover:text-ink hover:underline"
            onClick={onSaveWithoutPrice}
            disabled={saving}
          >
            {t('confirm.saveOnly')}
          </button>
        </div>
      </div>
    </form>
  );
}
