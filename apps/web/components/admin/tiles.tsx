import type { Lesson as LessonRow } from '@/lib/admin/lessons';
import type { Debtor } from '@voyage/db';
import { formatMoney, formatTime, titleOf } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

/** The parts that the panel, the front desk and the analytics page share. */
export function TileHead({ title, text, link }: { title: string; text?: string; link?: { href: string; label: string } }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-lg leading-tight font-bold sm:text-xl">{title}</h2>
        {text && <p className="text-muted pt-1 text-sm">{text}</p>}
      </div>
      {link && (
        <Link
          href={link.href}
          aria-label={`${title}: ${link.label}`}
          className="text-accent -my-2 inline-flex min-h-11 shrink-0 items-center font-medium underline"
        >
          {link.label}
        </Link>
      )}
    </div>
  );
}
const ROW = 'hover:bg-surface-2 rounded-control -mx-2 flex min-h-12 items-center gap-3 px-2 py-1.5';

export async function LessonList({ lessons, teacher }: { lessons: LessonRow[]; teacher: boolean }) {
  const [t, locale] = [await getTranslations('admin'), await getLocale()];
  if (!lessons.length) return <p className="text-muted">{t('noLessons')}</p>;
  return (
    <ul>
      {lessons.map((lesson) => (
        <li key={lesson.id}>
          <Link href={`/admin/attendance/${lesson.id}`} className={ROW}>
            <span className="w-12 shrink-0 text-lg font-bold tabular-nums">{formatTime(lesson.startsAt)}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{lesson.group.code}</span>
              <span className="text-muted block truncate text-sm">
                {teacher && lesson.group.teacher ? `${lesson.group.teacher.surname} ${lesson.group.teacher.name}` : titleOf(lesson.lesson, locale)}
              </span>
            </span>
            <span className={`text-sm tabular-nums ${lesson._count.attendance < lesson.group._count.enrollments ? 'text-muted' : 'text-success'}`}>
              {t('marked', { done: lesson._count.attendance, total: lesson.group._count.enrollments })}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export async function DebtorList({ debtors, wide }: { debtors: Debtor[]; wide?: boolean }) {
  const [t, locale] = [await getTranslations('admin'), await getLocale()];
  if (!debtors.length) return <p className="text-success">{t('debt.none')}</p>;
  return (
    <ul className={wide ? 'grid grid-cols-[minmax(0,1fr)] gap-x-10 md:grid-cols-2 xl:grid-cols-3' : ''}>
      {debtors.map((row) => (
        <li key={row.id}>
          <Link href={`/admin/desk?student=${row.id}`} className={ROW}>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">
                {row.surname} {row.name}
              </span>
              <span className="text-muted block text-sm">{row.groups.join(', ')}</span>
            </span>
            <span className="font-semibold whitespace-nowrap tabular-nums">{formatMoney(row.due, locale)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A share for each name. Below 70% the bar changes its colour, and the number always stands next to it. */
export function Meters({ rows }: { rows: { id: string; label: string; detail: string; percent: number | null; href: string }[] }): ReactNode {
  return (
    <ul className="space-y-1">
      {rows.map((row) => (
        <li key={row.id}>
          <Link href={row.href} className="hover:bg-surface-2 rounded-control -mx-2 block px-2 py-2">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate font-semibold">
                {row.label} <span className="text-muted text-sm font-normal">{row.detail}</span>
              </span>
              <span className="font-bold tabular-nums">{row.percent === null ? '—' : `${row.percent}%`}</span>
            </span>
            <span aria-hidden="true" className="bg-surface-2 mt-1.5 block h-2 overflow-hidden rounded-full">
              <span
                className={`block h-full rounded-full ${row.percent !== null && row.percent < 70 ? 'bg-danger' : 'bg-accent'}`}
                style={{ width: `${row.percent ?? 0}%` }}
              />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
