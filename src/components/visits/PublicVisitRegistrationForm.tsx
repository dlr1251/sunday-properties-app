import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { SUNNY_TURNSTILE_SITE_KEY } from '@/lib/sunny/widget-flag';
import { bogotaNowParts } from '@/lib/visit-registration/bogota';
import {
  VISIT_DOCUMENT_TYPES,
  VISIT_SOURCE_OPTIONS,
  VISIT_TRI_STATE,
} from '@/lib/visit-registration/constants';
import {
  fieldErrorsFromZod,
  visitRegistrationFormSchema,
  type VisitRegistrationFormInput,
} from '@/lib/visit-registration/schema';

const EMPTY: VisitRegistrationFormInput = {
  firstNames: '',
  lastNames: '',
  documentType: '' as VisitRegistrationFormInput['documentType'],
  documentNumber: '',
  phone: '',
  email: '',
  desiredDate: '',
  desiredTime: '',
  sources: [],
  idealAreaM2: '',
  idealLocation: '',
  idealBedrooms: '',
  idealBathrooms: '',
  wantsParking: '',
  wantsStorage: '',
  idealDescription: '',
  website: '',
};

type SubmitState = 'idle' | 'submitting' | 'success' | 'error';

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          'error-callback': () => void;
        },
      ) => string;
      reset: (id: string) => void;
    };
  }
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

export function PublicVisitRegistrationForm({
  propertyId,
  propertyTitle,
}: {
  propertyId: string;
  propertyTitle: string;
}) {
  const { t } = useTranslation();
  const [values, setValues] = useState<VisitRegistrationFormInput>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<SubmitState>('idle');
  const [formError, setFormError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const widgetRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const minDate = useMemo(() => bogotaNowParts().date, []);

  useEffect(() => {
    if (!SUNNY_TURNSTILE_SITE_KEY || !widgetRef.current) return;
    let cancelled = false;
    const mount = () => {
      if (cancelled || !widgetRef.current || !window.turnstile) return;
      widgetRef.current.innerHTML = '';
      widgetIdRef.current = window.turnstile.render(widgetRef.current, {
        sitekey: SUNNY_TURNSTILE_SITE_KEY,
        callback: (token) => setTurnstileToken(token),
        'error-callback': () => setTurnstileToken(null),
      });
    };
    if (window.turnstile) {
      mount();
      return () => {
        cancelled = true;
      };
    }
    const scriptId = 'cf-turnstile';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', mount);
    return () => {
      cancelled = true;
      script?.removeEventListener('load', mount);
    };
  }, []);

  const setField = <K extends keyof VisitRegistrationFormInput>(
    key: K,
    value: VisitRegistrationFormInput[K],
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  };

  const toggleSource = (source: (typeof VISIT_SOURCE_OPTIONS)[number]) => {
    const current = values.sources ?? [];
    const next = current.includes(source)
      ? current.filter((item) => item !== source)
      : [...current, source];
    setField('sources', next);
  };

  const resetTurnstile = () => {
    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
    setTurnstileToken(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const parsed = visitRegistrationFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrorsFromZod(parsed.error));
      return;
    }
    setErrors({});
    setStatus('submitting');
    try {
      const response = await fetch('/api/visit-registrations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...parsed.data,
          propertyId,
          website: values.website,
          turnstileToken: turnstileToken ?? undefined,
        }),
      });
      const body = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; fields?: Record<string, string> }
        | null;
      if (response.ok && body?.ok) {
        setStatus('success');
        return;
      }
      if (body?.fields) setErrors(body.fields);
      setFormError(body?.fields?.form || t('visitRegistration.submitError'));
      setStatus('error');
      resetTurnstile();
    } catch {
      setFormError(t('visitRegistration.submitError'));
      setStatus('error');
      resetTurnstile();
    }
  };

  if (status === 'success') {
    return (
      <div
        className="rounded-xl border border-border bg-card p-6 text-center sm:p-8"
        data-testid="visit-registration-success"
      >
        <p className="font-display text-2xl font-semibold text-foreground">
          {t('visitRegistration.successTitle')}
        </p>
        <p className="mt-3 text-muted-foreground">{t('visitRegistration.successBody')}</p>
        <p className="mt-2 text-sm text-muted-foreground">{propertyTitle}</p>
      </div>
    );
  }

  const selectClass =
    'flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate data-testid="visit-registration-form">
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label>
          Sitio web
          <input
            tabIndex={-1}
            autoComplete="off"
            value={values.website ?? ''}
            onChange={(event) => setField('website', event.target.value)}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="visit-first-names">{t('visitRegistration.fields.firstNames')} *</Label>
          <Input
            id="visit-first-names"
            value={values.firstNames}
            onChange={(event) => setField('firstNames', event.target.value)}
            autoComplete="given-name"
            className="mt-1"
          />
          <FieldError message={errors.firstNames} />
        </div>
        <div>
          <Label htmlFor="visit-last-names">{t('visitRegistration.fields.lastNames')} *</Label>
          <Input
            id="visit-last-names"
            value={values.lastNames}
            onChange={(event) => setField('lastNames', event.target.value)}
            autoComplete="family-name"
            className="mt-1"
          />
          <FieldError message={errors.lastNames} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="visit-document-type">{t('visitRegistration.fields.documentType')} *</Label>
          <select
            id="visit-document-type"
            className={`${selectClass} mt-1`}
            value={values.documentType}
            onChange={(event) =>
              setField('documentType', event.target.value as VisitRegistrationFormInput['documentType'])
            }
          >
            <option value="">{t('visitRegistration.fields.documentTypePlaceholder')}</option>
            {VISIT_DOCUMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`visitRegistration.documentTypes.${type}`)}
              </option>
            ))}
          </select>
          <FieldError message={errors.documentType} />
        </div>
        <div>
          <Label htmlFor="visit-document-number">{t('visitRegistration.fields.documentNumber')} *</Label>
          <Input
            id="visit-document-number"
            value={values.documentNumber}
            onChange={(event) => setField('documentNumber', event.target.value)}
            autoComplete="off"
            className="mt-1"
          />
          <FieldError message={errors.documentNumber} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="visit-phone">{t('visitRegistration.fields.phone')} *</Label>
          <Input
            id="visit-phone"
            type="tel"
            value={values.phone}
            onChange={(event) => setField('phone', event.target.value)}
            autoComplete="tel"
            className="mt-1"
          />
          <FieldError message={errors.phone} />
        </div>
        <div>
          <Label htmlFor="visit-email">{t('visitRegistration.fields.email')} *</Label>
          <Input
            id="visit-email"
            type="email"
            value={values.email}
            onChange={(event) => setField('email', event.target.value)}
            autoComplete="email"
            className="mt-1"
          />
          <FieldError message={errors.email} />
        </div>
      </div>

      <div>
        <p className="text-sm font-medium">{t('visitRegistration.fields.desiredAt')} *</p>
        <p className="mb-2 text-xs text-muted-foreground">{t('visitRegistration.fields.colombiaTime')}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="visit-date">{t('visitRegistration.fields.date')}</Label>
            <Input
              id="visit-date"
              type="date"
              min={minDate}
              value={values.desiredDate}
              onChange={(event) => setField('desiredDate', event.target.value)}
              className="mt-1"
            />
            <FieldError message={errors.desiredDate} />
          </div>
          <div>
            <Label htmlFor="visit-time">{t('visitRegistration.fields.time')}</Label>
            <Input
              id="visit-time"
              type="time"
              value={values.desiredTime}
              onChange={(event) => setField('desiredTime', event.target.value)}
              className="mt-1"
            />
            <FieldError message={errors.desiredTime} />
          </div>
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">{t('visitRegistration.fields.sources')}</legend>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {VISIT_SOURCE_OPTIONS.map((source) => (
            <Checkbox
              key={source}
              id={`visit-source-${source}`}
              checked={(values.sources ?? []).includes(source)}
              onCheckedChange={() => toggleSource(source)}
            >
              {t(`visitRegistration.sources.${source}`)}
            </Checkbox>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="visit-ideal-area">{t('visitRegistration.fields.idealArea')}</Label>
          <Input
            id="visit-ideal-area"
            inputMode="decimal"
            value={values.idealAreaM2 as string}
            onChange={(event) => setField('idealAreaM2', event.target.value)}
            className="mt-1"
          />
          <FieldError message={errors.idealAreaM2} />
        </div>
        <div>
          <Label htmlFor="visit-ideal-location">{t('visitRegistration.fields.idealLocation')}</Label>
          <Input
            id="visit-ideal-location"
            value={values.idealLocation as string}
            onChange={(event) => setField('idealLocation', event.target.value)}
            className="mt-1"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="visit-ideal-bedrooms">{t('visitRegistration.fields.idealBedrooms')}</Label>
          <Input
            id="visit-ideal-bedrooms"
            inputMode="numeric"
            value={values.idealBedrooms as string}
            onChange={(event) => setField('idealBedrooms', event.target.value)}
            className="mt-1"
          />
          <FieldError message={errors.idealBedrooms} />
        </div>
        <div>
          <Label htmlFor="visit-ideal-bathrooms">{t('visitRegistration.fields.idealBathrooms')}</Label>
          <Input
            id="visit-ideal-bathrooms"
            inputMode="decimal"
            value={values.idealBathrooms as string}
            onChange={(event) => setField('idealBathrooms', event.target.value)}
            className="mt-1"
          />
          <FieldError message={errors.idealBathrooms} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="visit-parking">{t('visitRegistration.fields.wantsParking')}</Label>
          <select
            id="visit-parking"
            className={`${selectClass} mt-1`}
            value={(values.wantsParking as string) || ''}
            onChange={(event) =>
              setField('wantsParking', event.target.value as VisitRegistrationFormInput['wantsParking'])
            }
          >
            <option value="">{t('visitRegistration.fields.optionalPlaceholder')}</option>
            {VISIT_TRI_STATE.map((value) => (
              <option key={value} value={value}>
                {t(`visitRegistration.tri.${value}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="visit-storage">{t('visitRegistration.fields.wantsStorage')}</Label>
          <select
            id="visit-storage"
            className={`${selectClass} mt-1`}
            value={(values.wantsStorage as string) || ''}
            onChange={(event) =>
              setField('wantsStorage', event.target.value as VisitRegistrationFormInput['wantsStorage'])
            }
          >
            <option value="">{t('visitRegistration.fields.optionalPlaceholder')}</option>
            {VISIT_TRI_STATE.map((value) => (
              <option key={value} value={value}>
                {t(`visitRegistration.tri.${value}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <Label htmlFor="visit-ideal-description">{t('visitRegistration.fields.idealDescription')}</Label>
        <Textarea
          id="visit-ideal-description"
          value={values.idealDescription as string}
          onChange={(event) => setField('idealDescription', event.target.value)}
          className="mt-1 min-h-28"
        />
        <FieldError message={errors.idealDescription} />
      </div>

      {SUNNY_TURNSTILE_SITE_KEY ? <div ref={widgetRef} /> : null}
      <FieldError message={errors.turnstileToken} />
      {formError && (
        <p className="text-sm text-destructive" role="alert">
          {formError}
        </p>
      )}

      <Button type="submit" variant="accent" className="w-full" size="lg" disabled={status === 'submitting'}>
        {status === 'submitting' ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('visitRegistration.submitting')}
          </>
        ) : (
          t('visitRegistration.submit')
        )}
      </Button>
    </form>
  );
}
