import { dayKey, economyConfig, msUntilMidnight, TRIO_TASKS, type TrioTask } from '@voyage/shared';
import { Check, Gamepad2, GalleryVerticalEnd, NotebookPen, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Countdown } from '@/components/ui/countdown';
import { Duo } from '@/components/ui/duo';
import { CoinGlyph } from '@/components/ui/glyphs';
import { db } from '@/lib/db';

const TASKS: Record<TrioTask, { icon: LucideIcon; href: string }> = {
  WORDS: { icon: GalleryVerticalEnd, href: '/practice/flashcards' },
  PRACTICE: { icon: NotebookPen, href: '/practice' },
  GAME: { icon: Gamepad2, href: '/games' },
};
export async function TrioCard({ userId }: { userId: string }) {
  const now = new Date();
  const [t, rows] = await Promise.all([
    getTranslations('trio'),
    db().dailyTrioProgress.findMany({ where: { userId, day: dayKey(now) }, select: { task: true } }),
  ]);
  const done = new Set<string>(rows.map((row) => row.task));
  const left = msUntilMidnight(now);
  const { trio } = economyConfig;
  return (
    <section className="tile flex h-full flex-col justify-between gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-3xl font-bold">
          {t('title')}: <span className="tabular-nums">{`${done.size}/${TRIO_TASKS.length}`}</span>
        </h2>
        <p className="text-muted text-sm">{t.rich('left', { time: () => <Countdown until={now.getTime() + left} minutes={Math.ceil(left / 60_000)} /> })}</p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-3">
        {TRIO_TASKS.map((task) => {
          const { icon: Icon, href } = TASKS[task];
          const ready = done.has(task);
          return (
            <li key={task}>
              <Link href={href} className="bg-surface-2 rounded-control flex h-full min-h-14 items-center gap-3 p-3 sm:flex-col sm:items-start sm:p-4">
                <span
                  className={`rounded-control grid size-10 shrink-0 place-items-center ${ready ? 'bg-success text-bg' : 'bg-primary text-primary-contrast'}`}
                >
                  {ready ? <Check className="size-5" aria-hidden="true" /> : <Duo icon={Icon} className="size-6" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t(`task.${task}.title`)}</span>
                  <span className="text-muted block text-sm">{t(`task.${task}.text`)}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold">
                  {!ready && <CoinGlyph className="size-5" />}
                  {ready ? t('done') : t('reward', { count: trio.perTask })}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="text-muted text-sm">{t('rules', { one: trio.perTask, bonus: trio.bonusAll })}</p>
    </section>
  );
}
