import { formatShortDate, formatTime } from '@voyage/shared';
import { getTranslations } from 'next-intl/server';
import { AdminPage, Pager, TableCard } from '@/components/admin/shell';
import { PAGE_SIZE } from '@/lib/admin/store';
import { auditText } from '@/lib/admin/audit-text';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

type Props = PageProps<'/admin/audit'>;
export default async function AuditPage({ searchParams }: Props) {
  await requireUser('SUPER_ADMIN');
  const [query, t] = [await searchParams, await getTranslations('admin')];
  const page = Math.max(0, Math.min(10_000, Number(query.page) || 0));
  const [rows, total] = await Promise.all([
    db().auditLog.findMany({ orderBy: { createdAt: 'desc' }, skip: page * PAGE_SIZE, take: PAGE_SIZE }),
    db().auditLog.count(),
  ]);
  const people = new Map(
    (await db().user.findMany({ where: { id: { in: rows.map((row) => row.actorId) } }, select: { id: true, login: true } })).map((row) => [row.id, row.login]),
  );
  return (
    <AdminPage title={t('screen.audit')}>
      <TableCard label={t('screen.audit')} head={[t('day'), t('actor'), t('action'), t('target'), t('changes')]}>
        {rows.map((row) => (
          <tr key={row.id} className="align-top">
            <td className="px-4 py-3 whitespace-nowrap">
              {formatShortDate(row.createdAt)} {formatTime(row.createdAt)}
            </td>
            <td className="px-4 py-3">{people.get(row.actorId) ?? '—'}</td>
            <td className="px-4 py-3">
              {auditText(t, row.action)}
              <span className="text-muted block font-mono text-xs">{row.action}</span>
            </td>
            <td className="px-4 py-3 font-mono">
              {row.targetType}
              <span className="text-muted block text-xs">{row.targetId}</span>
            </td>
            <td className="px-4 py-2">
              <details>
                <summary className="min-h-11 cursor-pointer content-center">{t('show')}</summary>
                <pre className="max-w-xl overflow-x-auto text-xs" tabIndex={0}>
                  {JSON.stringify({ before: row.before, after: row.after }, null, 2)}
                </pre>
              </details>
            </td>
          </tr>
        ))}
      </TableCard>
      <Pager page={page} pages={Math.ceil(total / PAGE_SIZE)} href={(next) => `/admin/audit?page=${next}`} />
    </AdminPage>
  );
}
