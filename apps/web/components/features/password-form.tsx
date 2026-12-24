'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { FormError } from '@/components/ui/form-error';
import { callApi, type ApiResult } from '@/lib/client-api';

const FIELDS = [
  { name: 'current', label: 'passwordCurrent', autoComplete: 'current-password', min: 1 },
  { name: 'next', label: 'passwordNext', autoComplete: 'new-password', min: 8 },
  { name: 'repeat', label: 'passwordRepeat', autoComplete: 'new-password', min: 8 },
] as const;

export function PasswordForm({ forced = false }: { forced?: boolean }) {
  const t = useTranslations('settings');
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [mismatch, setMismatch] = useState(false);
  const [result, setResult] = useState<ApiResult<null> | null>(null);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const different = data.get('next') !== data.get('repeat');
    setMismatch(different);
    if (different) return;
    setPending(true);
    const response = await callApi('/api/me/password', { current: data.get('current'), next: data.get('next') });
    setResult(response);
    setPending(false);
    if (response.ok) {
      form.reset();
      router.refresh();
    }
  };
  const Title = forced ? 'h1' : 'h2';
  return (
    <form onSubmit={submit} className="card space-y-4">
      <Title className="text-lg font-bold">{t('password')}</Title>
      {forced && <p>{t('passwordForced')}</p>}
      {FIELDS.map(({ name, label, autoComplete, min }) => (
        <div key={name} className="space-y-1">
          <label htmlFor={`password-${name}`} className="text-sm font-medium">
            {t(label)}
          </label>
          <input
            id={`password-${name}`}
            name={name}
            type="password"
            required
            minLength={min}
            maxLength={200}
            autoComplete={autoComplete}
            className="field"
            aria-describedby={name === 'next' ? 'password-rule' : undefined}
          />
        </div>
      ))}
      <p id="password-rule" className="text-muted text-sm">
        {t('passwordRule')}
      </p>
      <p role="alert" className="text-danger text-sm empty:hidden">
        {mismatch && t('passwordMismatch')}
      </p>
      <FormError result={result} />
      <p role="status" className="text-success text-sm empty:hidden">
        {result?.ok && t('passwordDone')}
      </p>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t('passwordSave')}
      </button>
    </form>
  );
}
