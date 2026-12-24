import { formatShortDate, formatTime, titleOf } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AdminPage } from '@/components/admin/shell';
import { listEvents } from '@/lib/admin/events';
import { requireUser, STAFF } from '@/lib/session';

export default async function AdminEvents() {
  const [user, t, locale] = [await requireUser(...STAFF), await getTranslations('admin'), await getLocale()];
  const [events, clubs] = await listEvents(user);
  const row = 'hover:bg-surface-2 rounded-control flex min-h-12 flex-wrap items-center justify-between gap-2 px-3 py-2';
  return (
    <AdminPage
      title={t('screen.events')}
      actions={
        user.role !== 'TEACHER' && (
          <>
            <Link href="/admin/data/events/new" className="btn btn-primary">
              {t('newEvent')}
            </Link>
            <Link href="/admin/data/clubs/new" className="btn btn-secondary">
              {t('newClub')}
            </Link>
          </>
        )
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2">
        <section className="card space-y-2">
          <h2 className="text-lg font-bold">{t('resource.events')}</h2>
          {events.length === 0 && <p className="text-muted">{t('empty')}</p>}
          <ul>
            {events.map((event) => (
              <li key={event.id}>
                <Link href={`/admin/events/${event.id}`} className={row}>
                  <span className="font-medium">{titleOf(event, locale)}</span>
                  <span className="text-muted text-sm">
                    {formatShortDate(event.startsAt)} {formatTime(event.startsAt)}, {t('groupSize', { count: event._count.registrations })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="card space-y-2">
          <h2 className="text-lg font-bold">{t('resource.clubs')}</h2>
          {clubs.length === 0 && <p className="text-muted">{t('empty')}</p>}
          <ul>
            {clubs.map((club) => (
              <li key={club.id}>
                <Link href={`/admin/events/${club.id}?kind=club`} className={row}>
                  <span className="font-medium">{titleOf(club, locale)}</span>
                  <span className="text-muted text-sm tabular-nums">
                    {club._count.registrations}/{club.capacity}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AdminPage>
  );
}
