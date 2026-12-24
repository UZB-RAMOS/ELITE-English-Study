import { dayKey, formatMonth, isMonth, shiftMonth, weekdayIndex } from '@voyage/shared';
import { Check, ChevronLeft, ChevronRight, Minus, X } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { requireStudent } from '@/lib/session';
import { weekdayNames } from '@/lib/student';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('attendance'))('title') });
const STYLE = {
  PRESENT: { icon: Check, tone: 'bg-success text-bg' },
  ABSENT: { icon: X, tone: 'bg-danger text-bg' },
  EXCUSED: { icon: Minus, tone: 'bg-warning text-bg' },
} as const;
const STATES = ['PRESENT', 'ABSENT', 'EXCUSED'] as const;

export default async function AttendancePage({ searchParams }: PageProps<'/attendance'>) {
  const [user, query, t, common, locale] = [
    await requireStudent(),
    await searchParams,
    await getTranslations('attendance'),
    await getTranslations('common'),
    await getLocale(),
  ];
  const today = dayKey(new Date());
  const month = typeof query.month === 'string' && isMonth(query.month) ? query.month : today.slice(0, 7);
  const rows = await db().attendance.findMany({
    where: {
      userId: user.id,
      session: { startsAt: { gte: new Date(`${month}-01T00:00:00+05:00`), lt: new Date(`${shiftMonth(month, 1)}-01T00:00:00+05:00`) } },
    },
    select: { state: true, markedById: true, session: { select: { startsAt: true } } },
  });
  const byDay = new Map(rows.map((row) => [dayKey(row.session.startsAt), row]));
  const days = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  const lead = weekdayIndex(new Date(`${month}-01T12:00:00+05:00`));
  const marked = rows.filter((row) => row.state !== 'EXCUSED').length;
  const present = rows.filter((row) => row.state === 'PRESENT').length;
  return (
    <div className="max-w-3xl space-y-3">
      <h1 className="page-title">{t('title')}</h1>
      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <Link href={`/attendance?month=${shiftMonth(month, -1)}`} aria-label={common('previousMonth')} className="btn btn-secondary px-3!">
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Link>
          <h2 className="text-lg font-bold">{formatMonth(month, locale)}</h2>
          <Link href={`/attendance?month=${shiftMonth(month, 1)}`} aria-label={common('nextMonth')} className="btn btn-secondary px-3!">
            <ChevronRight className="size-5" aria-hidden="true" />
          </Link>
        </div>
        <table className="w-full table-fixed border-separate border-spacing-1 text-center">
          <thead>
            <tr>
              {weekdayNames(locale).map((name) => (
                <th key={name} scope="col" className="text-muted pb-1 text-xs font-medium sm:text-sm">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: Math.ceil((lead + days) / 7) }, (_, week) => (
              <tr key={week}>
                {Array.from({ length: 7 }, (_, column) => {
                  const day = week * 7 + column - lead + 1;
                  if (day < 1 || day > days) return <td key={column} />;
                  const key = `${month}-${String(day).padStart(2, '0')}`;
                  const row = byDay.get(key);
                  const Icon = row && STYLE[row.state].icon;
                  return (
                    <td
                      key={column}
                      aria-current={key === today ? 'date' : undefined}
                      className={`rounded-control h-12 tabular-nums sm:h-16 ${row ? `${STYLE[row.state].tone} font-bold` : column === 6 ? 'text-muted' : 'bg-surface-2'} ${key === today ? 'outline-primary outline-2 outline-offset-1' : ''}`}
                    >
                      {day}
                      {Icon && (
                        <>
                          <Icon className="mx-auto size-4" aria-hidden="true" />
                          <span className="sr-only">
                            {t(`state.${row.state}`)}
                            {!row.markedById && `. ${t('waiting')}`}
                          </span>
                        </>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {STATES.map((state) => (
            <li key={state} className="inline-flex items-center gap-2">
              <span className={`size-4 rounded-sm ${STYLE[state].tone}`} aria-hidden="true" />
              {t(`state.${state}`)}: {rows.filter((row) => row.state === state).length}
            </li>
          ))}
        </ul>
        <p className="font-semibold">{marked ? t('summary', { present, total: marked, percent: Math.round((present / marked) * 100) }) : t('empty')}</p>
      </section>
    </div>
  );
}
