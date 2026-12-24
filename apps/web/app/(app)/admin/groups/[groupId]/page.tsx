import { getClassReport, getTutorUsage, groupScope } from '@voyage/db';
import { CEFR_NAMES, formatLongDate, formatTime, titleOf, TITLES, type Cefr } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AdminPage, TableCard } from '@/components/admin/shell';
import { ActionButton } from '@/components/features/action-button';
import { Empty } from '@/components/ui/empty';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { db } from '@/lib/db';
import { requireUser, STAFF } from '@/lib/session';

/** The class report: one line per student, the weakest places are coloured. */
export default async function GroupPage({ params }: PageProps<'/admin/groups/[groupId]'>) {
  const [user, { groupId }, t, locale] = [await requireUser(...STAFF), await params, await getTranslations('admin'), await getLocale()];
  if (!(await db().group.count({ where: { id: groupId, ...groupScope(user) } }))) return <NotFoundTile />;
  const [{ group, lines }, sessions] = await Promise.all([
    getClassReport(db(), user, groupId),
    db().lessonSession.findMany({
      where: { groupId, endsAt: { gte: new Date() } },
      orderBy: { startsAt: 'asc' },
      take: 4,
      select: { id: true, startsAt: true, lesson: { select: TITLES } },
    }),
  ]);
  const usage = await getTutorUsage(
    db(),
    lines.map((line) => line.id),
    new Date(new Date().getTime() - 7 * 86_400_000),
  );
  const percent = (value: number | null) => (value === null ? '—' : `${value}%`);
  const low = (bad: boolean) => `px-4 py-3 tabular-nums ${bad ? 'text-danger font-semibold' : ''}`;
  return (
    <AdminPage
      title={`${group.code}: ${titleOf(group.course, locale)}`}
      back="/admin/groups"
      actions={
        <>
          <a href={`/api/admin/groups/${groupId}/report`} className="btn btn-secondary">
            CSV
          </a>
          {user.role !== 'TEACHER' && (
            <ActionButton
              label={t('plan')}
              path={`/api/admin/groups/${groupId}/sessions`}
              body={{ weeks: 4 }}
              confirm={{ title: t('plan'), text: t('planText') }}
              done={t('saved')}
            />
          )}
        </>
      }
    >
      {lines.length === 0 ? (
        <Empty text={t('empty')} />
      ) : (
        <TableCard
          label={group.code}
          head={(['person', 'cefr', 'lessons', 'average', 'words', 'missed', 'waitingWork', 'attendance', 'streak', 'tutor'] as const).map((key) =>
            t(`report.${key}`),
          )}
        >
          {lines.map((line) => (
            <tr key={line.id}>
              <td className="px-4 py-2 whitespace-nowrap">
                <Link href={`/admin/students/${line.id}`} className="text-accent inline-flex min-h-11 items-center font-medium">
                  {line.surname} {line.name}
                </Link>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{line.cefr ? CEFR_NAMES[line.cefr as Cefr] : '—'}</td>
              <td className={low(false)}>{line.lessons}</td>
              <td className={low(line.average !== null && line.average < 60)}>{percent(line.average)}</td>
              <td className={low(false)}>{t('wordsCell', { learned: line.words, due: line.dueWords })}</td>
              <td className={low(line.missed > 0)}>{line.missed}</td>
              <td className={low(false)}>{line.waiting}</td>
              <td className={low(line.attendance !== null && line.attendance < 70)}>{percent(line.attendance)}</td>
              <td className={low(false)}>{line.streak}</td>
              <td className={low(false)}>{usage.get(line.id) ?? 0}</td>
            </tr>
          ))}
        </TableCard>
      )}
      <section className="card space-y-2">
        <h2 className="text-lg font-bold">{t('nextLessons')}</h2>
        {sessions.length === 0 && <p className="text-muted">{t('noLessons')}</p>}
        <ul>
          {sessions.map((session) => (
            <li key={session.id}>
              <Link
                href={`/admin/attendance/${session.id}`}
                className="hover:bg-surface-2 rounded-control flex min-h-12 flex-wrap items-center justify-between gap-x-4 px-2"
              >
                <span className="font-medium">{titleOf(session.lesson, locale)}</span>
                <span className="text-muted">
                  {formatLongDate(session.startsAt, locale)}, {formatTime(session.startsAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </AdminPage>
  );
}
