'use client';
import type { RowProblem } from '@voyage/db';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Passwords } from '@/components/admin/user-tools';
import { FormError } from '@/components/ui/form-error';
import { callApi } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

interface Answer {
  problems: (RowProblem | null)[];
  accounts: { login: string; password: string }[];
}
interface Props {
  /** The next free ID. It can be changed before the account is opened. */
  login: string;
  branches: { id: string; label: string }[];
  groups: { id: string; label: string; branchId: string }[];
}
/** One student at the front desk: a name is enough, the ID and the temporary password come back at once. */
export function NewStudent({ login, branches, groups }: Props) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [branch, setBranch] = useState(branches[0]?.id ?? '');
  const { pending, result, run } = useRequest<Answer>();
  const problem = result?.ok ? result.data.problems[0] : null;
  const account = result?.ok ? result.data.accounts[0] : undefined;
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const read = (name: string) => String(new FormData(form).get(name) ?? '').trim();
    const digits = read('phone').replace(/\D/g, '');
    const user = {
      login: read('login'),
      surname: read('surname'),
      name: read('name'),
      role: 'STUDENT',
      branchId: branch,
      groupId: read('groupId') || null,
      phone: digits ? `+${digits.length === 9 ? '998' : ''}${digits}` : null,
    };
    const answer = await run(() => callApi<Answer>('/api/admin/users', { users: [user], dryRun: false }));
    if (!answer.ok || !answer.data.accounts.length) return;
    form.reset();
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
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
        {input('surname', t('field.surname'), { required: true })}
        {input('name', t('field.firstName'), { required: true })}
        {input('phone', t('desk.optional', { label: t('field.phone') }), {
          type: 'tel',
          pattern: '(\\+?998)?[\\s\\-]?\\d{2}[\\s\\-]?\\d{3}[\\s\\-]?\\d{2}[\\s\\-]?\\d{2}',
          placeholder: '90 000 00 00',
        })}
        {input('login', t('field.login'), {
          key: login,
          required: true,
          defaultValue: login,
          minLength: 3,
          maxLength: 40,
          className: 'field font-mono',
        } as object)}
        {branches.length > 1 && (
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
        <label className={`grid content-start gap-1 text-sm font-medium ${branches.length > 1 ? '' : 'sm:col-span-2'}`}>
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
          <Link href={`/admin/desk?${new URLSearchParams({ q: account.login })}`} className="btn btn-secondary">
            {t('desk.toCard')}
          </Link>
        </div>
      )}
    </form>
  );
}
