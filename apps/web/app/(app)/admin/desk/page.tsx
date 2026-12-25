import { getDebtors, getIncome, groupScope, nextLogin } from '@voyage/db';
import { formatMoney, searchKey, temporaryPassword } from '@voyage/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { DeskSearch } from '@/components/admin/desk-search';
import { NewAccount } from '@/components/admin/new-account';
import { findStudent, StudentDesk } from '@/components/admin/student-desk';
import { DebtorList, LessonList, TileHead } from '@/components/admin/tiles';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { lessonsToday } from '@/lib/admin/lessons';
import { peopleScope } from '@/lib/admin/scope';
import { db } from '@/lib/db';
import { ADMINS, requireUser, type SessionUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('admin'))('desk.title') });
const FOUND = 8;
const findPeople = (staff: SessionUser, text: string) => {
  const key = searchKey(text);
  const digits = text.replace(/\D/g, '');
  return db().user.findMany({
    where: {
      AND: [
        peopleScope(staff),
        { role: 'STUDENT' },
        // Surname and name in any order: every word has to be somewhere in the full name.
        {
          OR: [
            { AND: key.split(/\s+/).map((word) => ({ nameKey: { contains: word } })) },
            { loginKey: { contains: key } },
            ...(digits.length > 3 ? [{ phone: { contains: digits } }] : []),
          ],
        },
      ],
    },
    orderBy: [{ active: 'desc' }, { nameKey: 'asc' }],
    take: FOUND,
    select: { id: true, login: true, surname: true, name: true, enrollments: { where: { active: true }, select: { group: { select: { code: true } } } } },
  });
};

/** The window of the administrator at the reception: one search, one student, one payment. */
export default async function DeskPage({ searchParams }: PageProps<'/admin/desk'>) {
  const [staff, query, t, locale] = [await requireUser(...ADMINS), await searchParams, await getTranslations('admin'), await getLocale()];
  const text = typeof query.q === 'string' ? query.q.trim().slice(0, 60) : '';
  const [found, asked, lessons, debtors, income, logins, branches, groups] = await Promise.all([
    text ? findPeople(staff, text) : null,
    typeof query.student === 'string' ? findStudent(staff, query.student) : null,
    lessonsToday(staff),
    getDebtors(db(), staff),
    getIncome(db(), staff, 1),
    // The people who come to the reception. Staff get their accounts on the page of the users.
    Promise.all((['STUDENT', 'PARENT'] as const).map(async (role) => ({ role, login: await nextLogin(db(), role) }))),
    db().branch.findMany({
      where: staff.role === 'SUPER_ADMIN' ? {} : { id: staff.branchId ?? '-' },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    db().group.findMany({
      where: groupScope(staff),
      orderBy: { code: 'asc' },
      select: { id: true, code: true, branchId: true, startTime: true, weekdays: true },
    }),
  ]);
  if (query.student && !asked) return <NotFoundTile />;
  // One person fits what was typed: the card opens without another tap.
  const person = asked ?? (found?.length === 1 ? await findStudent(staff, found[0]!.id) : null);
  return (
    <div className="bento md:grid-cols-6 xl:grid-cols-12">
      <section className="tile poster-gold space-y-5 md:col-span-6 xl:col-span-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="display-2">{t('desk.title')}</h1>
            <p className="pt-2 text-lg font-medium">{t('desk.text')}</p>
          </div>
          {(person || text) && (
            <Link href="/admin/desk" className="btn btn-secondary">
              {t('newAccount')}
            </Link>
          )}
        </div>
        <DeskSearch text={text} />
      </section>
      {found && found.length !== 1 && (
        <section className="tile space-y-2 md:col-span-6 xl:col-span-8" aria-live="polite">
          {found.length === 0 ? (
            <p className="font-medium">{t('desk.nobody', { text })}</p>
          ) : (
            <>
              <TileHead title={t('desk.found')} />
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-6 sm:grid-cols-2">
                {found.map((row) => (
                  <li key={row.id}>
                    <Link
                      href={`/admin/desk?student=${row.id}`}
                      className="hover:bg-surface-2 rounded-control -mx-2 flex min-h-14 items-center justify-between gap-3 px-2"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {row.surname} {row.name}
                        </span>
                        <span className="text-muted block font-mono text-sm">{row.login}</span>
                      </span>
                      <span className="text-muted text-sm">{row.enrollments.map((item) => item.group.code).join(', ')}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      {person && <StudentDesk key={person.id} person={person} />}
      {!person && !found && (
        <section className="tile space-y-4 md:col-span-6 xl:col-span-8">
          <TileHead title={t('newAccount')} text={t('desk.newText')} />
          <NewAccount
            logins={logins}
            password={temporaryPassword()}
            branches={branches.map((item) => ({ id: item.id, label: item.name }))}
            groups={groups.map((item) => ({
              id: item.id,
              branchId: item.branchId,
              label: `${item.code}, ${t('schedule', { days: item.weekdays.map((day) => t(`weekday.${day as 0}`)).join(', '), time: item.startTime })}`,
            }))}
          />
        </section>
      )}
      <div className="bento content-start md:col-span-6 md:grid-cols-6 xl:col-span-4 xl:grid-cols-1 xl:grid-rows-[auto_1fr]">
        <section className="tile poster-umber md:col-span-3 xl:col-span-1">
          <h2 className="font-semibold">{t('desk.today')}</h2>
          <p className="pt-3 text-4xl leading-none font-bold tracking-tight">{formatMoney(income.today, locale)}</p>
          <p className="pt-2">{t('desk.payments', { count: income.paymentsToday })}</p>
        </section>
        <section className="tile space-y-3 md:col-span-3 xl:col-span-1">
          <TileHead title={t('today')} link={{ href: '/admin/timetable', label: t('screen.timetable') }} />
          <LessonList lessons={lessons} teacher />
        </section>
      </div>
      <section className="tile space-y-3 md:col-span-6 xl:col-span-12">
        <TileHead title={t('screen.debts')} text={t('panel.debtors', { count: debtors.length })} link={{ href: '/admin/debts', label: t('panel.all') }} />
        <DebtorList debtors={debtors.slice(0, 6)} wide />
      </section>
    </div>
  );
}
