'use client';
import { temporaryPassword } from '@voyage/shared';
import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

/** A password that will be handed out: it is seen while it is written. The first one comes from the server, so both sides draw the same field. */
export function PasswordField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useTranslations('admin');
  const id = useId();
  return (
    <div className="grid content-start gap-1 text-sm font-medium">
      <label htmlFor={id}>{t('field.password')}</label>
      <div className="flex gap-2">
        <input
          id={id}
          name="password"
          required
          minLength={8}
          maxLength={64}
          pattern="\S+"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={`${id}-hint`}
          className="field min-w-0 font-mono"
        />
        <button
          type="button"
          onClick={() => onChange(temporaryPassword())}
          aria-label={t('otherPassword')}
          title={t('otherPassword')}
          className="btn btn-secondary w-11 shrink-0 px-0!"
        >
          <RefreshCw className="size-5" aria-hidden="true" />
        </button>
      </div>
      <p id={`${id}-hint`} className="text-muted font-normal">
        {t('passwordHint')}
      </p>
    </div>
  );
}
