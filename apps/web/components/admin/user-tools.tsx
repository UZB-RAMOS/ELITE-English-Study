'use client';
import type { RowProblem } from '@voyage/db';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRef, useState, type FormEvent } from 'react';
import { FormError } from '@/components/ui/form-error';
import { callApi } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

interface Account {
  login: string;
  password: string;
}
/** Temporary passwords are shown once and never stored in readable form. */
export function Passwords({ accounts }: { accounts: Account[] }) {
  const t = useTranslations('admin');
  const csv = `login,password\r\n${accounts.map((item) => `${item.login},${item.password}`).join('\r\n')}`;
  return (
    <div role="status" className="border-success rounded-control space-y-2 border-2 p-3">
      <p className="font-semibold">{t('passwordsOnce')}</p>
      <ul className="max-h-60 overflow-y-auto font-mono text-sm">
        {accounts.map((item) => (
          <li key={item.login}>
            {item.login}: {item.password}
          </li>
        ))}
      </ul>
      <a download="passwords.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} className="btn btn-secondary">
        {t('download')}
      </a>
    </div>
  );
}

interface Choice {
  id: string;
  label: string;
}
interface Answer {
  problems: (RowProblem | null)[];
  accounts: Account[];
}
type Problem = RowProblem | 'COLUMNS';
/** Pasted lines or a CSV file. A trial run shows what is wrong with each line before anything is written. */
export function NewUsers({ branches, groups, roles }: { branches: Choice[]; groups: Choice[]; roles: Choice[] }) {
  const t = useTranslations('admin');
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [text, setText] = useState('');
  const [checked, setChecked] = useState<string | null>(null);
  const [problems, setProblems] = useState<{ line: number; code: Problem }[]>([]);
  const { pending, result, run, clear } = useRequest<Answer>();
  const codes = new Map(groups.map((group) => [group.label.toLowerCase(), group.id]));
  const forget = () => {
    setChecked(null);
    setProblems([]);
    clear();
  };
  const send = async (dryRun: boolean) => {
    const data = new FormData(form.current!);
    const lines = text
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(/[,;\t]/).map((part) => part.trim().replace(/^"(.*)"$/, '$1')));
    const common = { role: data.get('role'), branchId: data.get('branchId') || null };
    const bad = lines.flatMap((parts, index): { line: number; code: Problem }[] => {
      if (parts.length < 3 || parts.length > 4 || !parts.slice(0, 3).every(Boolean)) return [{ line: index + 1, code: 'COLUMNS' }];
      return parts[3] && !codes.has(parts[3].toLowerCase()) ? [{ line: index + 1, code: 'GROUP_UNKNOWN' }] : [];
    });
    setProblems(bad);
    setChecked(null);
    if (bad.length) return;
    const users = lines.map(([login, surname, name, code]) => ({
      login,
      surname,
      name,
      groupId: code ? codes.get(code.toLowerCase()) : data.get('groupId') || null,
      ...common,
    }));
    const answer = await run(() => callApi<Answer>('/api/admin/users', { users, dryRun }));
    if (!answer.ok) return;
    const found = answer.data.problems.flatMap((code, index) => (code ? [{ line: index + 1, code }] : []));
    setProblems(found);
    if (dryRun) return setChecked(found.length ? null : text);
    setText('');
    router.refresh();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(checked !== text);
  };
  const select = (name: string, label: string, options: Choice[], empty?: string) => (
    <label className="grid gap-1 text-sm font-medium">
      <span>{label}</span>
      <select name={name} onChange={forget} className="field">
        {empty && <option value="">{empty}</option>}
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
  const ready = checked !== null && checked === text;
  return (
    <form ref={form} onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {select('role', t('field.role'), roles)}
        {select('branchId', t('field.branchId'), branches)}
        {select('groupId', t('field.groupId'), groups, '—')}
      </div>
      <label className="grid gap-1 text-sm font-medium">
        <span>{t('csvFile')}</span>
        <input
          type="file"
          accept=".csv,text/csv,text/plain"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            forget();
            if (file) setText(await file.text());
          }}
          className="field py-2"
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        <span>{t('people')}</span>
        <textarea
          name="people"
          required
          rows={5}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            forget();
          }}
          placeholder={t('peoplePlaceholder')}
          className="field py-2 font-mono text-sm"
        />
      </label>
      <p className="text-muted text-sm">{t('peopleHint')}</p>
      <div role="alert" className="text-danger space-y-1 text-sm empty:hidden">
        {problems.map(({ line, code }) => (
          <p key={`${line}${code}`}>{t('badLine', { line, text: t(`rowProblem.${code}`) })}</p>
        ))}
      </div>
      <FormError result={result} />
      {ready && (
        <p role="status" className="text-success font-medium">
          {t('rowsReady', { count: text.split(/\r?\n/).filter((line) => line.trim()).length })}
        </p>
      )}
      {result?.ok && result.data.accounts.length > 0 && <Passwords accounts={result.data.accounts} />}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {ready ? t('create') : t('checkRows')}
      </button>
    </form>
  );
}

export function ResetPassword({ userId, login }: { userId: string; login: string }) {
  const t = useTranslations('admin');
  const { result, run } = useRequest<{ password: string }>();
  const [asked, setAsked] = useState(false);
  const reset = () => {
    setAsked(false);
    void run(() => callApi<{ password: string }>(`/api/admin/users/${userId}/password`, {}));
  };
  return (
    <div className="space-y-3">
      <p className="text-muted text-sm">{t('resetText')}</p>
      <FormError result={result} />
      {result?.ok && <Passwords accounts={[{ login, password: result.data.password }]} />}
      {asked ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={reset}>
            {t('resetConfirm')}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setAsked(false)}>
            {t('keepOld')}
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-secondary" onClick={() => setAsked(true)}>
          {t('reset')}
        </button>
      )}
    </div>
  );
}
