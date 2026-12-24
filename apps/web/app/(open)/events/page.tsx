import { nextSession, type Prisma } from '@voyage/db';
import {
  BRAND,
  dayKey,
  formatLongDate,
  formatMoney,
  formatMonth,
  formatNumber,
  formatTime,
  isMonth,
  pick,
  shiftMonth,
  titleOf,
  weekdayIndex,
} from '@voyage/shared';
import {
  BookOpenCheck,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  MapPin,
  MessagesSquare,
  PartyPopper,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { JsonLd } from '@/components/json-ld';
import { Empty } from '@/components/ui/empty';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { requireFeature } from '@/lib/features';
import { publicPage } from '@/lib/seo';
import { currentUser } from '@/lib/session';
import { weekdayNames } from '@/lib/student';

export const generateMetadata = async (): Promise<Metadata> =>
  publicPage({ path: '/events', title: (await getTranslations('nav'))('events'), description: (await getTranslations('seo'))('events'), image: 'events' });
const WEEKDAYS = ['0', '1', '2', '3', '4', '5', '6'] as const;
const ICONS: Record<'SPEAKING_CLUB' | 'MOVIE_CLUB' | 'GRAMMAR_CLINIC' | 'OTHER', LucideIcon> = {
  SPEAKING_CLUB: MessagesSquare,
  MOVIE_CLUB: Clapperboard,
  GRAMMAR_CLINIC: BookOpenCheck,
  OTHER: PartyPopper,
};
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const start = (day: string) => new Date(`${day}T00:00:00+05:00`);
type Shared = { events: Awaited<ReturnType<typeof getTranslations<'events'>>>; locale: Awaited<ReturnType<typeof getLocale>> };

const listed = (userId?: string) =>
  ({
    branch: { select: { name: true, address: true } },
    _count: { select: { registrations: true } },
    registrations: { where: { userId: userId ?? '-' }, select: { id: true } },
  }) as const;
type EventRow = Prisma.EventGetPayload<{ include: ReturnType<typeof listed> }>;
type ClubRow = Prisma.ClubGetPayload<{ include: ReturnType<typeof listed> }>;

/** The month as a table. A day with events is a link that narrows the list to this day. */
async function MonthCalendar({ month, day, locale }: { month: string; day: string | undefined; locale: Shared['locale'] }) {
  const [t, common] = [await getTranslations('events'), await getTranslations('common')];
  const rows = await db().event.findMany({
    where: { startsAt: { gte: start(`${month}-01`), lt: start(`${shiftMonth(month, 1)}-01`) } },
    select: { startsAt: true },
  });
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(dayKey(row.startsAt), (counts.get(dayKey(row.startsAt)) ?? 0) + 1);
  const days = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  const lead = weekdayIndex(new Date(`${month}-01T12:00:00+05:00`));
  const today = dayKey(new Date());
  return (
    <section aria-label={t('calendarTitle')} className="card space-y-3">
      <div className="flex items-center justify-between">
        <Link href={`/events?month=${shiftMonth(month, -1)}`} scroll={false} aria-label={common('previousMonth')} className="btn btn-secondary px-3!">
          <ChevronLeft className="size-5" aria-hidden="true" />
        </Link>
        <h2 className="font-bold first-letter:uppercase">{formatMonth(month, locale)}</h2>
        <Link href={`/events?month=${shiftMonth(month, 1)}`} scroll={false} aria-label={common('nextMonth')} className="btn btn-secondary px-3!">
          <ChevronRight className="size-5" aria-hidden="true" />
        </Link>
      </div>
      <table className="w-full table-fixed text-center">
        <thead>
          <tr>
            {weekdayNames(locale).map((name) => (
              <th key={name} scope="col" className="text-muted pb-1 text-xs font-medium">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: Math.ceil((lead + days) / 7) }, (_, week) => (
            <tr key={week}>
              {Array.from({ length: 7 }, (_, column) => {
                const number = week * 7 + column - lead + 1;
                if (number < 1 || number > days) return <td key={column} />;
                const key = `${month}-${String(number).padStart(2, '0')}`;
                const count = counts.get(key);
                const ring = key === today ? 'outline-primary outline-2 -outline-offset-2' : '';
                return (
                  <td key={column} aria-current={key === today ? 'date' : undefined} className="p-0.5 tabular-nums">
                    {count ? (
                      <Link
                        href={key === day ? `/events?month=${month}` : `/events?month=${month}&day=${key}`}
                        scroll={false}
                        aria-current={key === day ? 'true' : undefined}
                        aria-label={t('dayEvents', { day: number, count })}
                        className={`bg-accent text-accent-contrast aria-[current=true]:bg-primary aria-[current=true]:text-primary-contrast rounded-control grid min-h-10 place-items-center font-bold ${ring}`}
                      >
                        {number}
                      </Link>
                    ) : (
                      <span className={`rounded-control grid min-h-10 place-items-center ${ring}`}>{number}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

async function EventCard({ event, student, over, locale }: { event: EventRow; student: boolean; over: boolean; locale: Shared['locale'] }) {
  const [t, common] = [await getTranslations('events'), await getTranslations('common')];
  const Icon = ICONS[event.kind];
  const joined = event.registrations.length > 0;
  const full = event.capacity !== null && event._count.registrations >= event.capacity;
  return (
    <li className="card flex flex-col gap-3 sm:flex-row sm:gap-3">
      <span className="bg-surface-2 text-accent rounded-control grid size-14 shrink-0 place-items-center">
        <Icon className="size-7" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <h2 className="text-lg font-bold">{titleOf(event, locale)}</h2>
          <p className="text-muted text-sm">
            {t(`kind.${event.kind}`)}
            {event.sample && ` (${common('sample')})`}
          </p>
        </div>
        <p className="font-semibold">
          {capital(formatLongDate(event.startsAt, locale))}, {formatTime(event.startsAt)}
        </p>
        <p>{pick(event, 'description', locale)}</p>
        <ul className="text-muted flex flex-wrap gap-x-5 gap-y-1">
          <li className="inline-flex items-center gap-1.5">
            <MapPin className="size-5 shrink-0" aria-hidden="true" />
            {event.branch?.name ?? t('allBranches')}
          </li>
          <li className="inline-flex items-center gap-1.5 tabular-nums">
            <Users className="size-5 shrink-0" aria-hidden="true" />
            {event.capacity === null
              ? t('people', { count: event._count.registrations })
              : t('places', { count: event._count.registrations, total: event.capacity })}
          </li>
        </ul>
        {!over && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {student && !joined && !full && (
              <ActionButton
                label={t('join')}
                path={`/api/events/${event.id}`}
                method="PUT"
                body={{ join: true }}
                className="btn btn-primary"
                done={t('joined')}
              />
            )}
            {joined && <span className="text-success font-semibold">{t('joined')}</span>}
            {!joined && full && <span className="text-warning font-semibold">{t('full')}</span>}
            <a href={`/api/events/${event.id}/calendar`} className="btn btn-secondary">
              <CalendarPlus className="size-5" aria-hidden="true" />
              {t('calendar')}
            </a>
            {joined && (
              <ActionButton
                label={t('leave')}
                path={`/api/events/${event.id}`}
                method="PUT"
                body={{ join: false }}
                confirm={{ title: t('leaveTitle'), text: titleOf(event, locale) }}
              />
            )}
          </div>
        )}
      </div>
    </li>
  );
}

async function ClubCard({ club, student, signedIn, locale }: { club: ClubRow; student: boolean; signedIn: boolean; locale: Shared['locale'] }) {
  const [t, common] = [await getTranslations('events'), await getTranslations('common')];
  const Icon = ICONS[club.kind];
  const left = Math.max(0, club.capacity - club._count.registrations);
  const joined = club.registrations.length > 0;
  const facts = [
    ...(signedIn ? [[t('teacher'), club.teacherName]] : []),
    [t('schedule'), t('every', { day: t(`weekday.${WEEKDAYS[club.weekday]!}`), time: club.startTime })],
    [t('nearest'), formatLongDate(nextSession(club), locale)],
    [t('place'), `${club.branch.name}, ${club.place}`],
    [t('price'), club.priceSom === 0 ? t('free') : formatMoney(club.priceSom, locale)],
    [t('spots'), left === 0 ? t('full') : formatNumber(left)],
  ];
  return (
    <li className="card flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="bg-surface-2 text-accent rounded-control grid size-12 shrink-0 place-items-center">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg font-bold">{titleOf(club, locale)}</h2>
          {club.sample && <p className="text-muted text-sm">{common('sample')}</p>}
        </div>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {facts.map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-muted">{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {student && (
        <div className="mt-auto pt-1">
          {joined ? (
            <ActionButton
              label={t('leave')}
              path={`/api/clubs/${club.id}`}
              method="PUT"
              body={{ join: false }}
              confirm={{ title: t('leaveTitle'), text: titleOf(club, locale) }}
            />
          ) : (
            left > 0 && (
              <ActionButton
                label={t('join')}
                path={`/api/clubs/${club.id}`}
                method="PUT"
                body={{ join: true }}
                className="btn btn-primary"
                done={t('joined')}
              />
            )
          )}
        </div>
      )}
    </li>
  );
}

export default async function EventsPage({ searchParams }: PageProps<'/events'>) {
  await requireFeature('events');
  const [user, query, t, locale] = await Promise.all([currentUser(), searchParams, getTranslations('events'), getLocale()]);
  const clubsTab = query.tab === 'clubs';
  const student = user?.role === 'STUDENT';
  const now = new Date();
  const month = typeof query.month === 'string' && isMonth(query.month) ? query.month : dayKey(now).slice(0, 7);
  const day = typeof query.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.day) && query.day.startsWith(month) ? query.day : undefined;
  const include = listed(user?.id);
  const during = day && { gte: start(day), lt: new Date(start(day).getTime() + 86_400_000) };
  const [coming, past, clubs] = await Promise.all([
    clubsTab ? [] : db().event.findMany({ where: { startsAt: during || { gt: now } }, orderBy: { startsAt: 'asc' }, take: 50, include }),
    clubsTab || day ? [] : db().event.findMany({ where: { startsAt: { lte: now } }, orderBy: { startsAt: 'desc' }, take: 20, include }),
    clubsTab ? db().club.findMany({ orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }], include }) : [],
  ]);
  return (
    <div className="space-y-3">
      <JsonLd
        data={coming
          .filter((event) => event.startsAt > now)
          .map((event) => ({
            '@type': 'Event',
            name: titleOf(event, locale),
            description: pick(event, 'description', locale),
            startDate: event.startsAt.toISOString(),
            eventStatus: 'https://schema.org/EventScheduled',
            eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
            location: { '@type': 'Place', name: event.branch?.name ?? BRAND.name, ...(event.branch?.address && { address: event.branch.address }) },
            organizer: { '@type': 'Organization', name: BRAND.name, url: env().APP_URL },
            url: `${env().APP_URL}/events`,
          }))}
      />
      <div>
        <h1 className="page-title">{t('title')}</h1>
        <p className="text-muted">{t('subtitle')}</p>
        {!user && (
          <Link href="/login" className="text-accent inline-flex min-h-11 items-center font-medium">
            {t('signInToJoin')}
          </Link>
        )}
      </div>
      <LinkTabs
        label={t('title')}
        tabs={[
          { href: '/events', label: t('events'), active: !clubsTab },
          { href: '/events?tab=clubs', label: t('clubs'), active: clubsTab },
        ]}
      />
      {clubsTab ? (
        clubs.length === 0 ? (
          <Empty text={t('noClubs')} />
        ) : (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
            {clubs.map((club) => (
              <ClubCard key={club.id} club={club} student={student} signedIn={Boolean(user)} locale={locale} />
            ))}
          </ul>
        )
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="space-y-4">
            {day && (
              <p className="flex flex-wrap items-center gap-x-4">
                <strong>{capital(formatLongDate(start(day), locale))}</strong>
                <Link href={`/events?month=${month}`} scroll={false} className="text-accent inline-flex min-h-11 items-center font-medium">
                  {t('allDays')}
                </Link>
              </p>
            )}
            {coming.length === 0 ? (
              <Empty text={t('empty')} />
            ) : (
              <ul className="space-y-4">
                {coming.map((event) => (
                  <EventCard key={event.id} event={event} student={student} over={event.startsAt <= now} locale={locale} />
                ))}
              </ul>
            )}
            {past.length > 0 && (
              <details className="card">
                <summary className="min-h-11 cursor-pointer content-center font-bold">{t('past', { count: past.length })}</summary>
                <ul className="divide-border divide-y">
                  {past.map((event) => (
                    <li key={event.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3">
                      <span className="font-medium">{titleOf(event, locale)}</span>
                      <span className="text-muted">
                        {capital(formatLongDate(event.startsAt, locale))}, {t('people', { count: event._count.registrations })}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
          <MonthCalendar month={month} day={day} locale={locale} />
        </div>
      )}
    </div>
  );
}
