import { formatShortDate } from '@voyage/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AdminPage } from '@/components/admin/shell';
import { ActionButton } from '@/components/features/action-button';
import { Empty } from '@/components/ui/empty';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

/** Requests of students and parents about their own data. */
export default async function RequestsPage() {
  const [, t] = [await requireUser('SUPER_ADMIN'), await getTranslations('admin')];
  const rows = await db().dataRequest.findMany({
    where: { state: 'OPEN' },
    orderBy: { createdAt: 'asc' },
    take: 100,
    include: { user: { select: { surname: true, name: true, login: true, phone: true } } },
  });
  return (
    <AdminPage title={t('screen.requests')}>
      {rows.length === 0 && <Empty text={t('empty')} />}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        {rows.map((row) => (
          <li key={row.id} className="card space-y-3">
            <h2 className="text-lg font-bold">{t(`request.${row.kind}`)}</h2>
            <p>
              <Link href={`/admin/users/${row.userId}`} className="text-accent font-medium underline">
                {row.user.surname} {row.user.name}
              </Link>
              , {row.user.login}. {formatShortDate(row.createdAt)}
            </p>
            <p className="text-muted text-sm">{t(`requestText.${row.kind}`)}</p>
            <div className="flex flex-wrap gap-2">
              <ActionButton
                label={t('requestDone')}
                path={`/api/admin/requests/${row.id}`}
                body={{ state: 'DONE' }}
                className="btn btn-primary"
                done={t('saved')}
              />
              <ActionButton label={t('requestDeclined')} path={`/api/admin/requests/${row.id}`} body={{ state: 'DECLINED' }} done={t('saved')} />
            </div>
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
