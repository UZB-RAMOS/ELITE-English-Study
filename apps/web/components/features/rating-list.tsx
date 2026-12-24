import type { Board, RatingRow } from '@voyage/db';
import { formatNumber, type Loadout } from '@voyage/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Avatar, Hero } from '@/components/hero/hero';

interface Props {
  board: Board;
  rows: RatingRow[];
  me: RatingRow | null;
  myId: string;
  loadouts: Map<string, Loadout>;
}
/** Three winners on the podium, the rest as a list. The reader's own place is always in sight at the bottom. */
export async function RatingList({ board, rows, me, myId, loadouts }: Props) {
  const t = await getTranslations('leaderboard');
  const kind = board === 'TYPING' || board === 'BATTLE' ? board : 'XP';
  const score = (row: RatingRow) => t(`score.${kind}`, { count: formatNumber(row.score), bolts: formatNumber(row.extra) });
  const name = (row: RatingRow) => (row.userId === myId ? t('me') : row.name);
  const top = rows.length >= 3 ? rows.slice(0, 3) : [];
  const line = (row: RatingRow) => (
    <Link
      href={`/profile/${row.userId}`}
      className={`rounded-control flex min-h-14 items-center gap-2 px-1.5 py-1.5 sm:gap-3 sm:px-3 ${row.userId === myId ? 'bg-primary text-primary-contrast font-bold' : 'hover:bg-surface-2'}`}
    >
      <span className="w-7 shrink-0 text-right font-bold tabular-nums sm:w-9">{row.rank}</span>
      <Avatar loadout={loadouts.get(row.userId)!} />
      <span className="min-w-0 flex-1 truncate">{name(row)}</span>
      <span className="shrink-0 font-semibold tabular-nums">{score(row)}</span>
    </Link>
  );
  return (
    <div className="bento lg:grid-cols-12 lg:items-start">
      {top.length > 0 && (
        <ol className="tile poster-ink grid grid-cols-3 items-end gap-2 sm:gap-4 lg:sticky lg:top-3 lg:col-span-6 lg:p-9 2xl:col-span-5">
          {[1, 0, 2].map((index) => {
            const row = top[index]!;
            return (
              <li key={row.userId} className={index === 0 ? 'order-2' : index === 1 ? 'order-1' : 'order-3'} value={row.rank}>
                <Link href={`/profile/${row.userId}`} className="flex flex-col items-center gap-1 text-center">
                  <Hero loadout={loadouts.get(row.userId)!} sizes="11rem" className={`rounded-card w-full ${index === 0 ? 'max-w-44' : 'max-w-32'}`} />
                  <span className="max-w-full truncate font-semibold">{name(row)}</span>
                  <span className="text-muted text-sm tabular-nums">{score(row)}</span>
                  <span
                    className={`rounded-control w-full pt-2 text-2xl font-bold ${index === 0 ? 'bg-sun text-sun-contrast pb-8' : index === 1 ? 'bg-surface-2 pb-5' : 'bg-surface-2 pb-3'}`}
                  >
                    {row.rank}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      <section className={`card space-y-3 ${top.length > 0 ? 'lg:col-span-6 2xl:col-span-7' : 'lg:col-span-12'}`}>
        <ol className="space-y-1">
          {rows.slice(top.length).map((row) => (
            <li key={row.userId}>{line(row)}</li>
          ))}
        </ol>
        {/* The own row stands in the list already when the reader is among the best. */}
        {me && !rows.some((row) => row.userId === myId) && (
          <div className="border-border bg-surface sticky bottom-20 border-t pt-2 lg:bottom-0">{line(me)}</div>
        )}
      </section>
    </div>
  );
}
