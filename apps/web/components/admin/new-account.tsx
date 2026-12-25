'use client';
import type { Role, RowProblem } from '@voyage/db';
import { temporaryPassword } from '@voyage/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { PasswordField } from '@/components/admin/password-field';
import { Passwords } from '@/components/admin/user-tools';
import { Chips } from '@/components/ui/chips';
import { FormError } from '@/components/ui/form-error';
import { callApi } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

interface Answer {
  problems: (RowProblem | null)[];
  accounts: { login: string; password: string }[];
}
interface Props {
  /** Who may be added here, each with the next free login. */
  logins: { role: Role; login: string }[];
  password: string;
  branches: { id: string; label: string }[];
  groups: { id: string; label: string; branchId: string }[];
}
/** One new person: the login and the password are ready, and both can be written by hand. */
export function NewAccount({ logins, password: first, branches, groups }: Props) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [role, setRole] = useState(logins[0]!.role);
  const [branch, setBranch] = useState(branches[0]?.id ?? '');
  const [password, setPassword] = useState(first);
  const { pending, result, run, clear } = useRequest<Answer>();
  const login = logins.find((item) => item.role === role)!.login;
  // The head of the school belongs to no branch.
  const inBranch = role !== 'SUPER_ADMIN';
  const problem = result?.ok ? result.data.problems[0] : null;
  const account = result?.ok ? result.data.accounts[0] : undefined;
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const read = (name: string) => String(data.get(name) ?? '').trim();
    const digits = read('phone').replace(/\D/g, '');
    const user = {
      login: read('login'),
      password,
      surname: read('surname'),
      name: read('name'),
      role,
      branchId: inBranch ? branch : null,
      groupId: read('groupId') || null,
      childLogin: read('childLogin') || null,
      phone: digits ? `+${digits.length === 9 ? '998' : ''}${digits}` : null,
    };
    const answer = await run(() => callApi<Answer>('/api/admin/users', { users: [user], dryRun: false }));
    if (!answer.ok || !answer.data.accounts.length) return;
    form.reset();
    setPassword(temporaryPassword());
    router.refresh();
  };
  const input = (name: string, label: string, extra: React.ComponentProps<'input'> = {}) => (
    <label className="grid content-start gap-1 text-sm font-medium">
      <span>{label}</span>
      <input name={name} maxLength={60} autoComplete="off" className="field" {...extra} />
    </label>
  );
  return (
    <form onSubmit={send} className="space-y-4">
      {logins.length > 1 && (
        <Chips
          label={t('forWhom')}
          options={logins.map((item) => ({ value: item.role, label: t(`option.${item.role}`) }))}
          value={role}
          onChange={(next) => {
            setRole(next);
            clear();
          }}
        />
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
        {input('surname', t('field.surname'), { required: true })}
        {input('name', t('field.firstName'), { required: true })}
        {input('login', t('field.login'), {
          key: login,
          required: true,
          defaultValue: login,
          minLength: 3,
          maxLength: 40,
          autoCapitalize: 'none',
          spellCheck: false,
          className: 'field font-mono',
        } as object)}
        <PasswordField value={password} onChange={setPassword} />
        {input('phone', t('desk.optional', { label: t('field.phone') }), {
          type: 'tel',
          pattern: '(\\+?998)?[\\s\\-]?\\d{2}[\\s\\-]?\\d{3}[\\s\\-]?\\d{2}[\\s\\-]?\\d{2}',
          placeholder: '90 000 00 00',
        })}
        {inBranch && branches.length > 1 && (
          <label className="grid content-start gap-1 text-sm font-medium">
            <span>{t('field.branchId')}</span>
            <select value={branch} onChange={(event) => setBranch(event.target.value)} className="field">
              {branches.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {role === 'STUDENT' && (
          <label className="grid content-start gap-1 text-sm font-medium">
            <span>{t('field.groupId')}</span>
            <select name="groupId" key={branch} className="field">
              <option value="">{t('desk.noGroup')}</option>
              {groups
                .filter((item) => item.branchId === branch)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
            </select>
          </label>
        )}
        {role === 'PARENT' && (
          <div className="space-y-1">
            {input('childLogin', t('desk.optional', { label: t('childLogin') }), { maxLength: 40, autoCapitalize: 'none', className: 'field font-mono' })}
            <p className="text-muted text-sm">{t('childHint')}</p>
          </div>
        )}
      </div>
      <FormError result={result} />
      <p role="alert" className="text-danger text-sm empty:hidden">
        {problem && t(`rowProblem.${problem}`)}
      </p>
      <button type="submit" className="btn btn-primary max-sm:w-full" disabled={pending}>
        {t('desk.open')}
      </button>
      {account && (
        <div className="space-y-2">
          <Passwords accounts={[account]} />
          <Link href={`${role === 'STUDENT' ? '/admin/desk' : '/admin/users'}?${new URLSearchParams({ q: account.login })}`} className="btn btn-secondary">
            {t('desk.toCard')}
          </Link>
        </div>
      )}
    </form>
  );
}
