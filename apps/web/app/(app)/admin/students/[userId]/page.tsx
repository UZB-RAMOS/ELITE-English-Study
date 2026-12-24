import { canReadWork, getBalances, getTutorUsage, getWeekReport } from '@voyage/db';
import { CEFR_LEVELS, CEFR_NAMES, economyConfig, formatNumber } from '@voyage/shared';
import { getTranslations } from 'next-intl/server';
import { PostForm } from '@/components/admin/post-form';
import { AdminPage } from '@/components/admin/shell';
import { ActionButton } from '@/components/features/action-button';
import { WeekReport } from '@/components/features/week-report';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import type { StepNumber } from '@/lib/steps';
import { db } from '@/lib/db';
import { requireUser, STAFF } from '@/lib/session';

/** The card of one student for their teachers: progress, the level of English and a bonus with a reason. */
export default async function StudentPage({ params }: PageProps<'/admin/students/[userId]'>) {
  const [staff, { userId }, t] = [await requireUser(...STAFF), await params, await getTranslations('admin')];
  const person = await db().user.findFirst({
    where: { id: userId, role: 'STUDENT' },
    select: { surname: true, name: true, login: true, cefr: true, placement: true, level: true },
  });
  if (!person || !(await canReadWork(db(), staff, userId))) return <NotFoundTile />;
  const [steps, report, balances, usage] = await Promise.all([
    getTranslations('steps'),
    getWeekReport(db(), userId),
    getBalances(db(), userId),
    getTutorUsage(db(), [userId], new Date(new Date().getTime() - 7 * 86_400_000)),
  ]);
  const path = `/api/admin/students/${userId}/placement`;
  return (
    <AdminPage title={`${person.surname} ${person.name}`} back="/admin/groups">
      <p className="text-muted">
        {person.login}. {t('balances', { coin: formatNumber(balances.COIN), xp: formatNumber(balances.XP), step: steps(`${person.level as StepNumber}`) })}
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t('week')}</h2>
          <WeekReport report={report} />
          <p className="text-muted text-sm">{t('tutorUsage', { count: usage.get(userId) ?? 0 })}</p>
        </section>
        <div className="space-y-3">
          <section className="card space-y-3">
            <h2 className="text-lg font-bold">{t('cefrTitle')}</h2>
            <p className="font-semibold">
              {person.cefr ? CEFR_NAMES[person.cefr] : t('noCefr')}. {t(`placement.${person.placement}`)}
            </p>
            <PostForm path={path} submit={t('cefrSave')} success={t('saved')} keep>
              <label className="grid gap-1 text-sm font-medium">
                <span>{t('cefrPick')}</span>
                <select name="cefr" defaultValue={person.cefr ?? 'A1'} className="field">
                  {CEFR_LEVELS.map((key) => (
                    <option key={key} value={key}>
                      {CEFR_NAMES[key]}
                    </option>
                  ))}
                </select>
              </label>
            </PostForm>
            <div className="flex flex-wrap gap-2">
              {person.placement === 'NEEDED' ? (
                <ActionButton label={t('placementSkip')} path={path} body={{ action: 'SKIP' }} done={t('saved')} />
              ) : (
                <ActionButton
                  label={t('placementRepeat')}
                  path={path}
                  body={{ action: 'REPEAT' }}
                  confirm={{ title: t('placementRepeat'), text: t('placementRepeatText') }}
                  done={t('saved')}
                />
              )}
            </div>
          </section>
          <section className="card space-y-3">
            <h2 className="text-lg font-bold">{t('gift')}</h2>
            <PostForm path="/api/admin/gifts" submit={t('giftSend')} success={t('giftDone')} extra={{ userId }}>
              <label className="grid gap-1 text-sm font-medium">
                <span>{t('amount')}</span>
                <input type="number" name="amount" min={1} max={economyConfig.dailyCaps.teacher} defaultValue={5} required className="field" />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                <span>{t('reason')}</span>
                <input name="note" required maxLength={200} className="field" />
              </label>
            </PostForm>
          </section>
        </div>
      </div>
    </AdminPage>
  );
}
