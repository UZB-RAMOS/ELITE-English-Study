import type { getWeekReport } from '@voyage/db';
import { formatNumber, formatShortDate, titleOf } from '@voyage/shared';
import { getLocale, getTranslations } from 'next-intl/server';

const NUMBERS = ['activeDays', 'present', 'absent', 'lessons', 'words', 'listening', 'speaking', 'writing', 'coins', 'xp', 'streak'] as const;

/** Seven days of one student. The parent page and the staff card show the same numbers. */
export async function WeekReport({ report }: { report: Awaited<ReturnType<typeof getWeekReport>> }) {
  const [t, locale] = [await getTranslations('report'), await getLocale()];
  return (
    <div className="space-y-5">
      <p className="text-muted text-sm">{t('since', { date: formatShortDate(report.since) })}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {NUMBERS.map((key) => (
          <div key={key} className="flex flex-col-reverse justify-end">
            <dt className="text-muted text-sm">{t(`number.${key}`)}</dt>
            <dd className="text-2xl font-bold tabular-nums">{formatNumber(report[key])}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-2">
        <h3 className="font-bold">{t('homework')}</h3>
        {report.homework.length === 0 && <p className="text-muted">{t('noHomework')}</p>}
        <ul className="divide-border divide-y">
          {report.homework.map((item, index) => (
            <li key={index} className="py-2">
              <p className="flex flex-wrap justify-between gap-x-4">
                <span className="font-medium">{titleOf(item.assignment, locale)}</span>
                <span className="font-semibold">{item.grade === null ? t(`state.${item.state}`) : t('grade', { grade: item.grade })}</span>
              </p>
              {item.comment && <p className="text-muted text-sm whitespace-pre-line">{item.comment}</p>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
