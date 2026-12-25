'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Role } from '@voyage/db';
import { Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import type { POST } from '@/app/api/auth/login/route';
import { Chips } from '@/components/ui/chips';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

const schema = z.object({ login: z.string().trim().min(1).max(64), password: z.string().min(1).max(200) });
type Values = z.infer<typeof schema>;

const ROLES = ['STUDENT', 'PARENT', 'TEACHER', 'BRANCH_ADMIN', 'SUPER_ADMIN'] as const satisfies Role[];
/**
 * One door for everybody. The choice only says what will open and, in the sample school, fills the fields: who a person really is, the server
 * reads from the account.
 */
export function LoginForm({ samples }: { samples?: Record<Role, Values> }) {
  const t = useTranslations('login');
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [role, setRole] = useState<Role>('STUDENT');
  const { pending, result, run } = useRequest<{ home: string }>();
  const { register, handleSubmit, formState, reset } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: samples?.STUDENT ?? { login: '', password: '' },
  });
  const { errors } = formState;
  const submit = handleSubmit(async (values) => {
    const answer = await run(() => callRoute<typeof POST>('/api/auth/login', values));
    if (!answer.ok) return;
    router.replace(answer.data.home);
    router.refresh();
  });
  const choose = (next: Role) => {
    setRole(next);
    if (samples) reset(samples[next]);
  };
  const busy = pending || Boolean(result?.ok);
  return (
    <form onSubmit={submit} method="post" noValidate className="space-y-4">
      <div className="space-y-2">
        <Chips label={t('who')} options={ROLES.map((value) => ({ value, label: t(`role.${value}`) }))} value={role} onChange={choose} />
        <p role="status" className="text-muted text-sm">
          {t(`opens.${role}`)}
        </p>
      </div>
      <div className="space-y-1">
        <label htmlFor="login" className="text-sm font-medium">
          {t('login')}
        </label>
        <input
          id="login"
          className="field"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={64}
          aria-invalid={errors.login ? true : undefined}
          aria-describedby={errors.login ? 'login-needed' : undefined}
          {...register('login')}
        />
        {errors.login && (
          <p id="login-needed" className="text-danger text-sm">
            {t('loginNeeded')}
          </p>
        )}
      </div>
      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium">
          {t('password')}
        </label>
        <div className="relative">
          <input
            id="password"
            type={visible ? 'text' : 'password'}
            className="field pr-12"
            autoComplete="current-password"
            maxLength={200}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? 'password-needed' : undefined}
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center"
            aria-label={visible ? t('hide') : t('show')}
          >
            {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
          </button>
        </div>
        {errors.password && (
          <p id="password-needed" className="text-danger text-sm">
            {t('passwordNeeded')}
          </p>
        )}
      </div>
      <FormError result={result} />
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? t('pending') : t('submit')}
      </button>
    </form>
  );
}
