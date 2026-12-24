import { CEFR_NAMES, pick, titleOf } from '@voyage/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Empty } from '@/components/ui/empty';
import { Picture } from '@/components/ui/picture';
import { db } from '@/lib/db';
import { requireStudent } from '@/lib/session';
import { COURSE, getStudentCourses } from '@/lib/student';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('nav'))('courses') });
const TRACKS = ['GENERAL', 'KIDS'] as const;

export default async function CoursesPage() {
  const user = await requireStudent();
  const [t, nav, home, locale, mine, all] = await Promise.all([
    getTranslations('course'),
    getTranslations('nav'),
    getTranslations('home'),
    getLocale(),
    getStudentCourses(user.id),
    db().course.findMany({
      orderBy: [{ level: 'asc' }, { createdAt: 'asc' }],
      select: { ...COURSE, modules: { select: { _count: { select: { lessons: true } } } } },
    }),
  ]);
  const joined = new Map(mine.map((item) => [item.course.id, item]));
  const own = all.filter((course) => joined.has(course.id));
  /** The student's own course lies across the page from a tablet on, with the picture on one side. The others stand as cards. */
  const card = (course: (typeof all)[number], wide: boolean) => {
    const progress = joined.get(course.id)?.progress;
    return (
      <li key={course.id}>
        <Link
          href={`/courses/${course.slug}`}
          className={`card flex h-full flex-col overflow-hidden p-0! ${wide ? 'md:grid md:grid-cols-2 2xl:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]' : ''}`}
        >
          <Picture
            src={`/courses/${course.cover}.webp`}
            alt={t('cover', { title: titleOf(course, locale) })}
            width={1280}
            height={720}
            sizes="(min-width: 640px) 45vw, 100vw"
            className={`aspect-video w-full object-cover ${wide ? 'md:h-full lg:aspect-[2/1] xl:max-h-[26rem]' : ''}`}
          />
          <span className={`flex flex-1 flex-col gap-2 p-4 sm:p-5 ${wide ? 'lg:gap-3 lg:p-8' : ''}`}>
            <span className={`font-display font-bold tracking-[-0.03em] ${wide ? 'text-2xl lg:text-4xl 2xl:text-5xl' : 'text-xl'}`}>
              {titleOf(course, locale)}
            </span>
            <span className="text-muted text-sm">
              {t('about', {
                level: CEFR_NAMES[course.level],
                modules: course.modules.length,
                lessons: course.modules.reduce((sum, row) => sum + row._count.lessons, 0),
              })}
            </span>
            <span className={wide ? 'text-sm lg:text-lg' : 'text-sm'}>{pick(course, 'description', locale)}</span>
            {progress && (
              <span className="mt-auto block space-y-1 pt-2">
                <span className="bg-surface-2 block h-2 overflow-hidden rounded-full" aria-hidden="true">
                  <span className="bg-primary block h-full rounded-full" style={{ width: `${progress.percent}%` }} />
                </span>
                <span className="block text-sm font-medium tabular-nums">
                  {home('progress', { done: progress.done, total: progress.total, percent: progress.percent })}
                </span>
              </span>
            )}
          </span>
        </Link>
      </li>
    );
  };
  // A track with a single course takes half of the row, so two short tracks stand side by side.
  const list = (title: string, courses: typeof all, wide = false) =>
    courses.length > 0 && (
      <section key={title} className={`space-y-3 ${wide || courses.length > 1 ? 'md:col-span-2' : ''}`}>
        <h2 className="text-xl font-bold">{title}</h2>
        <ul className={`grid gap-3 ${!wide && courses.length > 1 ? 'md:grid-cols-2 2xl:grid-cols-3' : ''}`}>{courses.map((course) => card(course, wide))}</ul>
      </section>
    );
  return (
    <div className="space-y-6">
      <h1 className="page-title">{nav('courses')}</h1>
      {all.length === 0 && <Empty text={t('empty')} art="no-lessons" />}
      {own.length === 0 && all.length > 0 && <p className="card">{home('noCourse')}</p>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-3 gap-y-6 md:grid-cols-2">
        {list(t('mine'), own, true)}
        {TRACKS.map((track) =>
          list(
            t(`track.${track}`),
            all.filter((course) => course.track === track && !joined.has(course.id)),
          ),
        )}
      </div>
    </div>
  );
}
