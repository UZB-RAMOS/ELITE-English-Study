'use client';
import type { NameMode } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import type { PUT } from '@/app/api/me/privacy/route';
import { FormError } from '@/components/ui/form-error';
import { Toggle } from '@/components/ui/toggle';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

const NAME_MODES: NameMode[] = ['INITIAL', 'INITIALS', 'NICKNAME'];
interface Privacy {
  nameMode: NameMode;
  nickname: string;
  publicProfile: boolean;
}
export function PrivacyForm({ saved, publicName }: { saved: Privacy; publicName: string }) {
  const t = useTranslations('profile');
  const router = useRouter();
  const [value, setValue] = useState(saved);
  const { pending, result, run } = useRequest<{ publicName: string }>();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if ((await run(() => callRoute<typeof PUT>('/api/me/privacy', value, 'PUT'))).ok) router.refresh();
  };
  return (
    <form onSubmit={submit} className="card space-y-4">
      <fieldset className="space-y-1">
        <legend className="mb-1 text-lg font-bold">{t('nameMode')}</legend>
        {NAME_MODES.map((mode) => (
          <label key={mode} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="radio"
              name="nameMode"
              checked={value.nameMode === mode}
              onChange={() => setValue({ ...value, nameMode: mode })}
              className="accent-primary size-5"
            />
            {t(`mode.${mode}`)}
          </label>
        ))}
      </fieldset>
      {value.nameMode === 'NICKNAME' && (
        <div className="space-y-1">
          <label htmlFor="nickname" className="text-sm font-medium">
            {t('nickname')}
          </label>
          <input
            id="nickname"
            className="field"
            required
            minLength={2}
            maxLength={20}
            value={value.nickname}
            onChange={(event) => setValue({ ...value, nickname: event.target.value })}
            aria-describedby="nickname-rule"
          />
          <p id="nickname-rule" className="text-muted text-sm">
            {t('nicknameRule')}
          </p>
        </div>
      )}
      <p className="font-medium">{t('preview', { name: publicName })}</p>
      <Toggle label={t('publicProfile')} checked={value.publicProfile} onChange={(publicProfile) => setValue({ ...value, publicProfile })} />
      <p className="text-muted text-sm">{t('never')}</p>
      <FormError result={result} />
      <p role="status" className="text-success font-medium empty:hidden">
        {result?.ok && t('saved')}
      </p>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t('save')}
      </button>
    </form>
  );
}
