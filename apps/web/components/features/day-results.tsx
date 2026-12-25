import Link from 'next/link';
import { useTranslations } from 'next-intl';

interface Row {
  userId: string;
  name: string;
  rank: number;
  wpm: number;
}
/** Ranked list of typing speeds: the reader's own row is marked. */
export function DayResults({ rows, myId, you }: { rows: Row[]; myId: string; you: string }) {
  const t = useTranslations('typing');
  return (
    <ol className="divide-border divide-y">
      {rows.map((row) => (
        <li key={row.userId} className={row.userId === myId ? 'bg-surface-2 rounded-control' : ''}>
          <Link href={`/profile/${row.userId}`} className="flex min-h-11 items-center gap-3 px-2">
            <span className="text-muted w-8 shrink-0 tabular-nums">{row.rank}</span>
            <span className="min-w-0 flex-1 truncate font-medium">{row.userId === myId ? you : row.name}</span>
            <span className="font-bold tabular-nums">{t('wpm', { wpm: row.wpm })}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
