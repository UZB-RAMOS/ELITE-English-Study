import type { CourseProgress } from '@voyage/db';
import { titleOf } from '@voyage/shared';
import { Check, ChevronDown, Circle, Gift, Lock, Play } from 'lucide-react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Duo } from '@/components/ui/duo';

const ICONS = { DONE: Check, CURRENT: Play, OPEN: Circle, LOCKED: Lock };
const TONE = { DONE: 'text-success', CURRENT: 'text-primary', OPEN: 'text-accent', LOCKED: 'text-muted' };

/** The course from the first lesson to the last: modules, and blocks of four lessons inside them. */
export async function CourseMap({ progress }: { progress: CourseProgress }) {
  const [t, home, locale] = [await getTranslations('course'), await getTranslations('home'), await getLocale()];
  const openModule = progress.modules.find((module) => module.lessons.some((lesson) => lesson.id === progress.currentId))?.id ?? progress.modules[0]?.id;
  return (
    <div className="space-y-3">
      {progress.modules.map((module) => {
        const blocks = [...Map.groupBy(module.lessons, (lesson) => lesson.block)];
        const complete = module.done === module.total;
        return (
          <details key={module.id} open={module.id === openModule} className="group bg-surface-2 rounded-control">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1 py-2">
                <span className="block font-semibold">
                  {module.order}. {titleOf(module, locale)}
                </span>
                <span className="text-muted text-sm tabular-nums">
                  {home('progress', { done: module.done, total: module.total, percent: module.total ? Math.round((module.done / module.total) * 100) : 0 })}
                </span>
              </span>
              <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-border mx-4 border-t py-2">
              {blocks.map(([block, lessons]) => (
                <div key={block}>
                  {blocks.length > 1 && <p className="text-muted px-2 pt-2 text-sm font-medium">{t('block', { number: block })}</p>}
                  <ol>
                    {lessons.map((lesson) => {
                      const Icon = ICONS[lesson.state];
                      return (
                        <li key={lesson.id}>
                          <Link
                            href={`/lessons/${lesson.id}`}
                            aria-current={lesson.state === 'CURRENT' ? 'step' : undefined}
                            className="hover:bg-surface rounded-control flex min-h-12 items-center gap-3 px-2"
                          >
                            <Icon className={`size-5 shrink-0 ${TONE[lesson.state]}`} aria-hidden="true" />
                            <span className={`min-w-0 flex-1 ${lesson.state === 'LOCKED' ? 'text-muted' : ''}`}>
                              {lesson.order}. {titleOf(lesson, locale)}
                            </span>
                            <span className={`shrink-0 text-sm font-medium ${TONE[lesson.state]}`}>
                              {lesson.percent !== null && lesson.quizId ? `${lesson.percent}%` : t(`state.${lesson.state}`)}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
              <p className="flex min-h-12 items-center gap-3 px-2">
                {complete ? <Duo icon={Gift} /> : <Gift className="text-muted size-6 shrink-0" aria-hidden="true" />}
                <span className="text-muted flex-1">{t('gift')}</span>
                <span className="text-muted text-sm">{t(`state.${complete ? 'DONE' : 'LOCKED'}`)}</span>
              </p>
            </div>
          </details>
        );
      })}
    </div>
  );
}
