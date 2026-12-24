import { formatShortDate, formatTime, titleOf } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AdminPage, TableCard } from '@/components/admin/shell';
import { ActionButton } from '@/components/features/action-button';
import { Empty } from '@/components/ui/empty';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { findClub, findEvent } from '@/lib/admin/events';
import { requireUser, STAFF } from '@/lib/session';

export default async function AdminEvent({ params, searchParams }: PageProps<'/admin/events/[eventId]'>) {
  const [user, { eventId }, { kind }, t, locale] = [
    await requireUser(...STAFF),
    await params,
    await searchParams,
    await getTranslations('admin'),
    await getLocale(),
  ];
  const club = kind === 'club';
  const item = club ? await findClub(user, eventId) : await findEvent(user, eventId);
  if (!item) return <NotFoundTile />;
  const title = titleOf(item, locale);
  return (
    <AdminPage
      title={title}
      back="/admin/events"
      actions={
        <>
          {user.role !== 'TEACHER' && (
            <Link href={`/admin/data/${club ? 'clubs' : 'events'}/${item.id}`} className="btn btn-secondary">
              {t('edit')}
            </Link>
          )}
          <a href={`/api/admin/events/${item.id}?kind=${club ? 'club' : 'event'}`} className="btn btn-secondary">
            CSV
          </a>
        </>
      }
    >
      {item.registrations.length === 0 ? (
        <Empty text={t('empty')} />
      ) : (
        <TableCard label={title} head={[t('student'), t('day'), ...(club ? [] : [t('came')])]}>
          {item.registrations.map((row) => (
            <tr key={row.id}>
              <td className="px-4 py-3">
                {row.user.surname} {row.user.name}
                <span className="text-muted block">{row.user.login}</span>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {formatShortDate(row.createdAt)} {formatTime(row.createdAt)}
              </td>
              {'attended' in row && (
                <td className="px-4 py-2">
                  <ActionButton
                    label={t(row.attended ? 'yes' : 'no')}
                    path={`/api/admin/events/${item.id}`}
                    method="PUT"
                    body={{ userId: row.user.id, attended: !row.attended }}
                    className={`btn ${row.attended ? 'btn-primary' : 'btn-secondary'}`}
                  />
                </td>
              )}
            </tr>
          ))}
        </TableCard>
      )}
    </AdminPage>
  );
}
