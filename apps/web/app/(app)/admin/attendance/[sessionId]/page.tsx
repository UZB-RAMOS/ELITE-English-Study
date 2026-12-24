import { groupScope } from '@voyage/db';
import { economyConfig, formatLongDate, formatTime, titleOf, TITLES } from '@voyage/shared';
import { getLocale, getTranslations } from 'next-intl/server';
import { AttendanceForm } from '@/components/admin/attendance-form';
import { PostForm } from '@/components/admin/post-form';
import { AdminPage } from '@/components/admin/shell';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { attendanceLocked } from '@/lib/admin/scope';
import { db } from '@/lib/db';
import { requireUser, STAFF } from '@/lib/session';

export default async function AttendanceSession({ params }: PageProps<'/admin/attendance/[sessionId]'>) {
  const [user, { sessionId }, t, locale] = [await requireUser(...STAFF), await params, await getTranslations('admin'), await getLocale()];
  const session = await db().lessonSession.findFirst({
    where: { id: sessionId, group: groupScope(user) },
    include: {
      lesson: { select: TITLES },
      attendance: true,
      group: {
        select: {
          code: true,
          enrollments: {
            where: { active: true },
            orderBy: { user: { nameKey: 'asc' } },
            select: { user: { select: { id: true, surname: true, name: true } } },
          },
        },
      },
    },
  });
  if (!session) return <NotFoundTile />;
  const marks = new Map(session.attendance.map((mark) => [mark.userId, mark]));
  const pupils = session.group.enrollments.map(({ user: pupil }) => {
    const mark = marks.get(pupil.id);
    return {
      id: pupil.id,
      name: `${pupil.surname} ${pupil.name}`,
      state: mark?.state ?? null,
      coin: mark?.coin ?? 0,
      checkedIn: Boolean(mark && !mark.markedById),
    };
  });
  return (
    <AdminPage title={`${session.group.code}: ${titleOf(session.lesson, locale)}`} back="/admin/attendance">
      <p className="text-muted">
        {formatLongDate(session.startsAt, locale)}, {formatTime(session.startsAt)}–{formatTime(session.endsAt)}
      </p>
      <p>{t('attendanceRule', { own: economyConfig.attendance.coin, confirmed: economyConfig.attendance.confirmedCoin })}</p>
      <AttendanceForm sessionId={session.id} pupils={pupils} locked={attendanceLocked(user, session.startsAt)} />
      <section className="card max-w-xl space-y-3">
        <h2 className="text-lg font-bold">{t('gift')}</h2>
        <PostForm path="/api/admin/gifts" submit={t('giftSend')} success={t('giftDone')}>
          <label className="grid gap-1 text-sm font-medium">
            <span>{t('student')}</span>
            <select name="userId" required className="field">
              {pupils.map((pupil) => (
                <option key={pupil.id} value={pupil.id}>
                  {pupil.name}
                </option>
              ))}
            </select>
          </label>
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
    </AdminPage>
  );
}
