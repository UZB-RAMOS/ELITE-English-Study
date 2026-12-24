import { studentScope } from '@voyage/db';
import { formatLongDate, formatTime } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PostForm } from '@/components/admin/post-form';
import { AdminPage } from '@/components/admin/shell';
import { ActionButton } from '@/components/features/action-button';
import { Empty } from '@/components/ui/empty';
import { db } from '@/lib/db';
import { requireUser, STAFF } from '@/lib/session';

export default async function ExtraClassesPage() {
  const [user, t, states, locale] = [await requireUser(...STAFF), await getTranslations('admin'), await getTranslations('extraClass.state'), await getLocale()];
  const rows = await db().extraClass.findMany({
    where: { state: { in: ['REQUESTED', 'APPROVED'] }, user: studentScope(user) },
    orderBy: { startsAt: 'asc' },
    take: 60,
    include: { user: { select: { id: true, surname: true, name: true } } },
  });
  return (
    <AdminPage title={t('screen.extra-classes')}>
      {rows.length === 0 && <Empty text={t('empty')} />}
      <ul className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
        {rows.map((row) => (
          <li key={row.id} className="card space-y-3">
            <h2 className="text-lg font-bold">
              <Link href={`/admin/students/${row.user.id}`} className="underline-offset-4 hover:underline">
                {row.user.surname} {row.user.name}
              </Link>
            </h2>
            <p className="break-words">{row.topic}</p>
            <p className="text-muted">
              {formatLongDate(row.startsAt, locale)}, {formatTime(row.startsAt)}. {states(row.state)}
            </p>
            {row.state === 'REQUESTED' ? (
              <PostForm path={`/api/admin/extra-classes/${row.id}`} submit={t('answerSend')} success={t('saved')}>
                <fieldset className="flex flex-wrap gap-x-6">
                  <legend className="sr-only">{t('decision')}</legend>
                  {(['APPROVED', 'DECLINED'] as const).map((state) => (
                    <label key={state} className="flex min-h-11 items-center gap-2">
                      <input type="radio" name="state" value={state} defaultChecked={state === 'APPROVED'} className="accent-primary size-5" />
                      {t(`classAnswer.${state}`)}
                    </label>
                  ))}
                </fieldset>
                <label className="grid gap-1 text-sm font-medium">
                  <span>{t('classReply')}</span>
                  <input name="reply" maxLength={200} className="field" />
                </label>
              </PostForm>
            ) : (
              <ActionButton label={t('classDone')} path={`/api/admin/extra-classes/${row.id}`} body={{ state: 'DONE', reply: row.reply }} done={t('saved')} />
            )}
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
