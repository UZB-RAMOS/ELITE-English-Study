import { findCoinAnomalies } from '@voyage/db';
import { economyConfig, formatNumber } from '@voyage/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PostForm } from '@/components/admin/post-form';
import { AdminPage, TableCard } from '@/components/admin/shell';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

const LIMIT = 250;
/** `battle.win` and its value. The file is the source: changes go through code review, so nothing is editable here. */
const flatten = (value: unknown, path = ''): [string, string][] =>
  typeof value === 'object' && value !== null && !(Array.isArray(value) && value.every((item) => typeof item !== 'object'))
    ? Object.entries(value).flatMap(([key, item]) => flatten(item, path ? `${path}.${key}` : key))
    : [[path, Array.isArray(value) ? value.join(', ') : typeof value === 'number' ? formatNumber(value) : String(value)]];

export default async function EconomyPage() {
  const [, t] = [await requireUser('SUPER_ADMIN'), await getTranslations('admin')];
  const odd = await findCoinAnomalies(db(), LIMIT, new Date(new Date().getTime() - 7 * 86_400_000));
  const people = new Map(
    (await db().user.findMany({ where: { id: { in: odd.map((row) => row.userId) } }, select: { id: true, surname: true, name: true } })).map((row) => [
      row.id,
      `${row.surname} ${row.name}`,
    ]),
  );
  return (
    <AdminPage title={t('screen.economy')}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t('adjust')}</h2>
          <PostForm path="/api/admin/economy/adjust" submit={t('adjustSend')} success={t('saved')}>
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('field.login')}</span>
              <input name="login" required maxLength={40} className="field" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-sm font-medium">
                <span>{t('currency')}</span>
                <select name="currency" className="field">
                  {(['COIN', 'XP', 'BATTLE_BOLT'] as const).map((key) => (
                    <option key={key} value={key}>
                      {t(`option.${key}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-medium">
                <span>{t('amountSigned')}</span>
                <input type="number" name="amount" required min={-100000} max={100000} className="field" />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('reason')}</span>
              <input name="note" required minLength={3} maxLength={200} className="field" />
            </label>
          </PostForm>
        </section>
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t('anomalies', { limit: LIMIT })}</h2>
          {odd.length === 0 && <p className="text-success">{t('noAnomalies')}</p>}
          <ul className="divide-border divide-y">
            {odd.map((row) => (
              <li key={`${row.userId}${row.day}`} className="flex justify-between gap-3 py-2">
                <Link href={`/admin/students/${row.userId}`} className="text-accent font-medium">
                  {people.get(row.userId)}
                </Link>
                <span className="tabular-nums">
                  {row.day}: {formatNumber(row.coins)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <h2 className="text-lg font-bold">{t('config')}</h2>
      <p className="text-muted">{t('configText')}</p>
      <TableCard label={t('config')} head={[t('field.key'), t('amount')]}>
        {flatten(economyConfig).map(([path, value]) => (
          <tr key={path}>
            <td className="px-4 py-2 font-mono">{path}</td>
            <td className="px-4 py-2 tabular-nums">{value}</td>
          </tr>
        ))}
      </TableCard>
    </AdminPage>
  );
}
