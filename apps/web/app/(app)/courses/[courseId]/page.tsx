import { CEFR_NAMES, pick, titleOf, TITLES } from '@voyage/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { cache } from 'react';
import { CourseMap } from '@/components/features/course-map';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Picture } from '@/components/ui/picture';
import { db } from '@/lib/db';
import { requireStudent } from '@/lib/session';
import { COURSE, getStudentCourses, getWeeklyGoal, scheduleText } from '@/lib/student';

type Props = PageProps<'/courses/[courseId]'>;
/** The address holds the readable name of the course. */
const find = cache((slug: string) =>
  db().course.findUnique({
    where: { slug },
    select: {
      ...COURSE,
      modules: {
        orderBy: { order: 'asc' },
        select: { id: true, order: true, ...TITLES, lessons: { orderBy: { order: 'asc' }, select: { id: true, order: true, ...TITLES } } },
      },
    },
  }),
);
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const course = await find((await params).courseId);
  return { title: course ? titleOf(course, await getLocale()) : undefined };
};

export default async function CoursePage({ params }: Props) {
  const user = await requireStudent();
  const course = await find((await params).courseId);
  if (!course) return <NotFoundTile />;
  const [t, home, locale, mine] = await Promise.all([getTranslations('course'), getTranslations('home'), getLocale(), getStudentCourses(user.id)]);
  const active = mine.find((item) => item.course.id === course.id);
  const goal = active && (await getWeeklyGoal(user.id, active));
  return (
    <div className="space-y-3">
      <section className="card grid gap-0 overflow-hidden p-0! md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Picture
          src={`/courses/${course.cover}.webp`}
          alt={t('cover', { title: titleOf(course, locale) })}
          width={1280}
          height={720}
          priority
          sizes="(min-width: 768px) 40vw, 100vw"
          className="aspect-video h-full w-full object-cover"
        />
        <div className="space-y-3 p-4 sm:p-6">
          <h1 className="page-title">{titleOf(course, locale)}</h1>
          <p className="text-muted">
            {t('about', {
              level: CEFR_NAMES[course.level],
              modules: course.modules.length,
              lessons: course.modules.reduce((sum, row) => sum + row.lessons.length, 0),
            })}
          </p>
          <p>{pick(course, 'description', locale)}</p>
          {active && goal ? (
            <div className="flex flex-wrap items-center gap-3">
              <ProgressRing percent={active.progress.percent} />
              <dl className="space-y-2">
                <div>
                  <dt className="text-muted text-sm">{t('schedule')}</dt>
                  <dd className="font-medium">
                    {scheduleText(active.group, locale)}, {active.group.branch.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted text-sm">{t('week')}</dt>
                  <dd className="font-medium tabular-nums">{t('weekText', goal)}</dd>
                </div>
              </dl>
              {active.progress.currentId && (
                <Link href={`/lessons/${active.progress.currentId}`} className="btn btn-sun">
                  {home('start')}
                </Link>
              )}
            </div>
          ) : (
            <p className="font-medium">{t('notJoined')}</p>
          )}
        </div>
      </section>
      <section className="card space-y-4">
        <h2 className="text-lg font-bold">{home('courseMap')}</h2>
        {active ? (
          <CourseMap progress={active.progress} />
        ) : (
          <ol className="space-y-3">
            {course.modules.map((module) => (
              <li key={module.id} className="bg-surface-2 rounded-control p-4">
                <p className="font-semibold">
                  {module.order}. {titleOf(module, locale)}
                </p>
                <p className="text-muted text-sm">{module.lessons.map((lesson) => titleOf(lesson, locale)).join(', ')}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
