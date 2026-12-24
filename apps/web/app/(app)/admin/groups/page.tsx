import { groupScope } from '@voyage/db';
import { titleOf, TITLES } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AdminPage } from '@/components/admin/shell';
import { Empty } from '@/components/ui/empty';
import { db } from '@/lib/db';
import { requireUser, STAFF } from '@/lib/session';

export default async function GroupsPage() {
  const [user, t, locale] = [await requireUser(...STAFF), await getTranslations('admin'), await getLocale()];
  const groups = await db().group.findMany({
    where: groupScope(user),
    orderBy: { code: 'asc' },
    select: {
      id: true,
      code: true,
      weekdays: true,
      startTime: true,
      minutes: true,
      course: { select: TITLES },
      branch: { select: { name: true } },
      teacher: { select: { surname: true, name: true } },
      _count: { select: { enrollments: { where: { active: true } } } },
    },
  });
  return (
    <AdminPage title={t('screen.groups')}>
      {groups.length === 0 && <Empty text={t('empty')} />}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((group) => (
          <li key={group.id}>
            <Link href={`/admin/groups/${group.id}`} className="card hover:border-border-strong block h-full space-y-1">
              <span className="block text-xl font-bold">{group.code}</span>
              <span className="block font-medium">{titleOf(group.course, locale)}</span>
              <span className="block">{t('schedule', { days: group.weekdays.map((day) => t(`weekday.${day as 0}`)).join(', '), time: group.startTime })}</span>
              <span className="text-muted block text-sm">
                {t('groupSize', { count: group._count.enrollments })}, {group.branch.name}
                {user.role !== 'TEACHER' && group.teacher && `, ${group.teacher.surname} ${group.teacher.name}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
