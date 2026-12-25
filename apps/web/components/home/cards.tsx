import { getLoadouts, getMyRank, getMyWork, getPremium, getSeason, getWordStats, isPremium } from '@voyage/db';
import { economyConfig, formatLongDate, formatNumber, formatShortDate, formatTime, titleOf } from '@voyage/shared';
import { Crown } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { CourseMap } from '@/components/features/course-map';
import { SurveyCard } from '@/components/features/survey-card';
import { Avatar } from '@/components/hero/hero';
import { Countdown } from '@/components/ui/countdown';
import { Duo } from '@/components/ui/duo';
import { Mascot } from '@/components/ui/mascot';
import { db } from '@/lib/db';
import { getPendingSurvey, getStudentCourses } from '@/lib/student';

type Props = { userId: string };
const minutesTo = (date: Date) => Math.max(0, Math.ceil((date.getTime() - Date.now()) / 60_000));
const CHECK_IN = 15 * 60_000;

export async function ClassBanner({ userId }: Props) {
  const [t, locale, courses] = await Promise.all([getTranslations('home'), getLocale(), getStudentCourses(userId)]);
  const next = courses
    .flatMap(({ group }) => group.sessions.map((session) => ({ ...session, group })))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())[0];
  if (!next)
    return (
      <section className="tile flex h-full items-center justify-between gap-4">
        <p className="text-lg font-medium text-pretty">{t('noClass')}</p>
        <Mascot pose="sleep" className="size-28" />
      </section>
    );
  const now = new Date().getTime();
  const running = next.startsAt.getTime() <= now;
  const open = next.startsAt.getTime() - CHECK_IN <= now;
  const marked = next.attendance[0]?.state === 'PRESENT';
  return (
    <section className="tile poster-ink flex h-full flex-col justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold">
          {running ? t('classNow') : t('class')}: {titleOf(next.lesson, locale)}
        </h2>
        <p>
          {formatLongDate(next.startsAt, locale)}, {formatTime(next.startsAt)}. {next.group.branch.name}, {next.group.code}
        </p>
      </div>
      {!running && (
        <p className="font-display text-3xl font-bold sm:text-4xl">
          {t.rich('classIn', { time: () => <Countdown until={next.startsAt.getTime()} minutes={minutesTo(next.startsAt)} /> })}
        </p>
      )}
      {marked ? (
        <p className="font-semibold">{t('checkedIn')}</p>
      ) : open ? (
        <ActionButton label={t('checkIn')} path="/api/me/attendance" body={{ sessionId: next.id }} className="btn btn-poster" done={t('checkedIn')} />
      ) : (
        <p className="text-sm">{t('checkInHint')}</p>
      )}
    </section>
  );
}

export async function CurrentLesson({ userId }: Props) {
  const [t, locale, [active]] = await Promise.all([getTranslations('home'), getLocale(), getStudentCourses(userId)]);
  if (!active)
    return (
      <section className="tile flex h-full flex-col items-center justify-center gap-3 text-center">
        <Image src="/empty/no-lessons.webp" alt="" width={320} height={240} sizes="13rem" className="h-auto w-52" />
        <p className="font-medium">{t('noCourse')}</p>
      </section>
    );
  const { course, progress } = active;
  const place = progress.modules
    .flatMap((module) => module.lessons.map((lesson) => ({ module, lesson })))
    .find(({ lesson }) => lesson.id === progress.currentId);
  return (
    <section className="tile flex h-full flex-col justify-between gap-6">
      <div className="space-y-2">
        <p className="font-medium">
          {titleOf(course, locale)}
          {place && `, ${t('place', { module: place.module.order, lesson: place.lesson.order })}`}
        </p>
        <h2 className="text-3xl font-bold sm:text-4xl">{place ? titleOf(place.lesson, locale) : t('finished')}</h2>
        <div className="bg-surface-2 mt-4 h-3 overflow-hidden rounded-full" aria-hidden="true">
          <div className="bg-sun h-full rounded-full" style={{ width: `${progress.percent}%` }} />
        </div>
        <p className="text-muted tabular-nums">{t('progress', { done: progress.done, total: progress.total, percent: progress.percent })}</p>
      </div>
      <div className="flex flex-wrap gap-3 max-sm:w-full max-sm:*:flex-1">
        {place && (
          <Link href={`/lessons/${place.lesson.id}`} className="btn btn-sun">
            {t('start')}
          </Link>
        )}
        <Link href={`/courses/${course.slug}`} className="btn btn-secondary">
          {t('wholeCourse')}
        </Link>
      </div>
    </section>
  );
}

export async function WordsCard({ userId }: Props) {
  const [t, stats] = await Promise.all([getTranslations('home'), getWordStats(db(), userId, economyConfig)]);
  return (
    <section className="tile poster-cream flex h-full flex-col justify-between gap-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-xl font-bold">{t('words')}</h2>
          <p>{t('wordsLearned', { learned: formatNumber(stats.learned) })}</p>
        </div>
        <Mascot pose={stats.finished ? 'cheer' : 'thinking'} className="size-28" />
      </div>
      <p className="text-3xl font-bold sm:text-4xl">{stats.finished ? t('wordsDone') : t('wordsLeft', { count: stats.left })}</p>
      {!stats.finished && stats.left > 0 && (
        <Link href="/practice/flashcards" className="btn btn-poster self-start">
          {t('wordsStart')}
        </Link>
      )}
    </section>
  );
}

export async function GroupCard({ userId }: Props) {
  const [t, [active]] = await Promise.all([getTranslations('home'), getStudentCourses(userId)]);
  if (!active) return null;
  const members = await db().enrollment.findMany({
    where: { groupId: active.group.id, active: true, user: { active: true } },
    orderBy: { user: { publicName: 'asc' } },
    select: { user: { select: { id: true, publicName: true } } },
  });
  const loadouts = await getLoadouts(
    db(),
    members.map(({ user }) => user.id),
  );
  const { teacher, code } = active.group;
  return (
    <section className="tile h-full space-y-4">
      <div>
        <h2 className="text-xl font-bold">
          {t('group')}: {code}
        </h2>
        {teacher && <p className="text-muted text-sm">{t('teacher', { name: `${teacher.name} ${teacher.surname}` })}</p>}
      </div>
      <ul className="flex flex-wrap gap-2">
        {members.map(({ user }) => (
          <li key={user.id}>
            <Link
              href={`/profile/${user.id}`}
              className={`rounded-control flex min-h-11 items-center gap-2 py-1 pr-3 pl-1 text-sm ${user.id === userId ? 'bg-primary text-primary-contrast font-bold' : 'bg-surface-2'}`}
            >
              <Avatar loadout={loadouts.get(user.id)!} className="size-9" />
              {user.id === userId ? t('you') : user.publicName}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function MapCard({ userId }: Props) {
  const [t, [active]] = await Promise.all([getTranslations('home'), getStudentCourses(userId)]);
  if (!active) return null;
  return (
    <section className="tile space-y-5">
      <h2 className="text-3xl font-bold">{t('courseMap')}</h2>
      <CourseMap progress={active.progress} />
    </section>
  );
}

export async function SeasonCard({ userId }: Props) {
  const season = await getSeason(db());
  if (!season) return null;
  const [t, locale, me] = await Promise.all([getTranslations('home'), getLocale(), getMyRank(db(), 'SEASON', { season }, userId)]);
  return (
    <section className="tile poster-bronze flex h-full flex-col gap-2">
      <h2 className="text-xl font-bold">
        {t('season', { number: season.number })}: {titleOf(season, locale)}
      </h2>
      <p className="text-muted">{t.rich('seasonEnds', { time: () => <Countdown until={season.endsAt.getTime()} minutes={minutesTo(season.endsAt)} /> })}</p>
      <p className="py-4 text-3xl font-bold">{me ? t('seasonPlace', { rank: me.rank, xp: formatNumber(me.score) }) : t('seasonNone')}</p>
      <Link href="/leaderboard?tab=season" className="btn btn-poster mt-auto self-start">
        {t('seasonOpen')}
      </Link>
    </section>
  );
}

export async function PremiumPromo({ userId }: Props) {
  const [t, active, premium] = await Promise.all([getTranslations('premium'), isPremium(db(), userId), getPremium(db(), userId)]);
  return (
    <section className="tile flex h-full flex-col gap-2">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <Duo icon={Crown} className="size-7" />
        {t('chip')}
      </h2>
      <p>{active && premium ? t('active', { date: formatShortDate(premium.until) }) : t('off')}</p>
      <Link href="/payments?tab=premium" className="btn btn-secondary mt-auto self-start">
        {t('open')}
      </Link>
    </section>
  );
}

export async function ExtraClassCard({ userId }: Props) {
  const [t, states, locale, next] = await Promise.all([
    getTranslations('home'),
    getTranslations('extraClass'),
    getLocale(),
    db().extraClass.findFirst({ where: { userId, startsAt: { gte: new Date() }, state: { in: ['REQUESTED', 'APPROVED'] } }, orderBy: { startsAt: 'asc' } }),
  ]);
  return (
    <section className="tile flex h-full flex-col gap-2">
      <h2 className="text-xl font-bold">{t('extra')}</h2>
      {next ? (
        <p>
          {formatLongDate(next.startsAt, locale)}, {formatTime(next.startsAt)}: {next.topic}. <strong>{states(`state.${next.state}`)}</strong>
        </p>
      ) : (
        <p className="text-muted">{t('extraText')}</p>
      )}
      <Link href="/extra-class" className="btn btn-secondary mt-auto self-start">
        {t('extraOpen')}
      </Link>
    </section>
  );
}

export async function DueCard({ userId }: Props) {
  const [t, work, upload, locale, all] = await Promise.all([
    getTranslations('home'),
    getTranslations('work'),
    getTranslations('upload'),
    getLocale(),
    getMyWork(db(), userId),
  ]);
  const open = all.filter(({ state }) => state === 'LATE' || state === 'RETURNED' || state === 'TODO').slice(0, 5);
  return (
    <section className="tile flex h-full flex-col gap-3">
      <h2 className="text-xl font-bold">{t('due')}</h2>
      {open.length === 0 && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-2 text-center">
          <Image src="/empty/no-homework.webp" alt="" width={320} height={240} sizes="13rem" className="h-auto w-52" />
          <p className="font-medium">{t('dueNone')}</p>
        </div>
      )}
      <ul className="divide-border divide-y">
        {open.map((item) => (
          <li key={`${item.kind}-${item.id}`}>
            <Link href={`/lessons/${item.lesson.id}?tab=${item.kind.toLowerCase()}`} className="flex min-h-12 items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block font-medium">{titleOf(item, locale)}</span>
                {item.dueAt && <span className="text-muted block text-sm">{upload('due', { date: formatShortDate(item.dueAt) })}</span>}
              </span>
              <span className={`shrink-0 text-sm font-semibold ${item.state === 'TODO' ? 'text-muted' : 'text-danger'}`}>{work(`state.${item.state}`)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/work" className="btn btn-secondary mt-auto self-start">
        {t('dueAll')}
      </Link>
    </section>
  );
}

export async function Survey({ userId }: Props) {
  const [session, locale] = await Promise.all([getPendingSurvey(userId), getLocale()]);
  if (!session) return null;
  return (
    <SurveyCard
      key={session.id}
      sessionId={session.id}
      lesson={titleOf(session.lesson, locale)}
      group={session.group.code}
      reward={economyConfig.survey.coin}
    />
  );
}
