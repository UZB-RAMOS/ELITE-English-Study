import { addDays, dayKey, formatLongDate, formatTime } from '@voyage/shared';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { ExtraClassForm } from '@/components/features/extra-class-form';
import { Empty } from '@/components/ui/empty';
import { db } from '@/lib/db';
import { requireStudent } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('extraClass'))('title') });
const TONE = { REQUESTED: 'text-warning', APPROVED: 'text-success', DECLINED: 'text-danger', CANCELLED: 'text-muted', DONE: 'text-success' } as const;

export default async function ExtraClassPage() {
  const user = await requireStudent();
  const [t, locale, rows] = await Promise.all([
    getTranslations('extraClass'),
    getLocale(),
    db().extraClass.findMany({ where: { userId: user.id }, orderBy: { startsAt: 'desc' }, take: 30 }),
  ]);
  return (
    <div className="max-w-2xl space-y-3">
      <h1 className="page-title">{t('title')}</h1>
      <ExtraClassForm tomorrow={addDays(dayKey(new Date()), 1)} />
      <h2 className="text-xl font-bold">{t('mine')}</h2>
      {rows.length === 0 && <Empty text={t('empty')} art="no-lessons" />}
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 basis-56">
              <p className="font-semibold break-words">{row.topic}</p>
              <p className="text-muted text-sm">
                {formatLongDate(row.startsAt, locale)}, {formatTime(row.startsAt)}
              </p>
              {row.reply && <p className="text-sm">{t('reply', { text: row.reply })}</p>}
            </div>
            <p className={`font-semibold ${TONE[row.state]}`}>{t(`state.${row.state}`)}</p>
            {(row.state === 'REQUESTED' || row.state === 'APPROVED') && (
              <ActionButton label={t('cancel')} path={`/api/extra-classes/${row.id}`} method="DELETE" confirm={{ title: row.topic, text: t('cancelText') }} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
