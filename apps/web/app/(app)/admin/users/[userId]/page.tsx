import { getBalances, groupScope } from '@voyage/db';
import { formatNumber, formatShortDate, titleOf, TITLES } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PostForm } from '@/components/admin/post-form';
import { AdminPage } from '@/components/admin/shell';
import { ResetPassword } from '@/components/admin/user-tools';
import { ActionButton } from '@/components/features/action-button';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import type { StepNumber } from '@/lib/steps';
import { peopleScope, rolesFor } from '@/lib/admin/scope';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

export default async function UserPage({ params }: PageProps<'/admin/users/[userId]'>) {
  const [staff, { userId }, t, locale] = [await requireUser('SUPER_ADMIN', 'BRANCH_ADMIN'), await params, await getTranslations('admin'), await getLocale()];
  const [steps, person, branches, groups, balances] = await Promise.all([
    getTranslations('steps'),
    db().user.findFirst({
      where: { AND: [{ id: userId }, peopleScope(staff)] },
      select: {
        id: true,
        login: true,
        surname: true,
        name: true,
        phone: true,
        role: true,
        branchId: true,
        active: true,
        level: true,
        parentConsentAt: true,
        enrollments: { where: { active: true }, select: { groupId: true } },
        parents: { select: { parent: { select: { id: true, login: true, surname: true, name: true } } } },
      },
    }),
    db().branch.findMany({ where: staff.role === 'SUPER_ADMIN' ? {} : { id: staff.branchId ?? '-' }, orderBy: { name: 'asc' } }),
    db().group.findMany({ where: groupScope(staff), orderBy: { code: 'asc' }, select: { id: true, code: true, course: { select: TITLES } } }),
    getBalances(db(), userId),
  ]);
  if (!person) return <NotFoundTile />;
  const student = person.role === 'STUDENT';
  const joined = new Set(person.enrollments.map((item) => item.groupId));
  const input = (name: 'surname' | 'firstName' | 'phone', value: string, extra = {}) => (
    <label className="grid gap-1 text-sm font-medium">
      <span>{t(`field.${name}`)}</span>
      <input name={name === 'firstName' ? 'name' : name} defaultValue={value} maxLength={60} className="field" {...extra} />
    </label>
  );
  return (
    <AdminPage
      title={`${person.surname} ${person.name}`}
      back="/admin/users"
      actions={
        <>
          {student && (
            <Link href={`/admin/students/${userId}`} className="btn btn-secondary">
              {t('studentCard')}
            </Link>
          )}
          {staff.role === 'SUPER_ADMIN' && (
            <a href={`/api/admin/users/${userId}`} className="btn btn-secondary">
              {t('exportPerson')}
            </a>
          )}
        </>
      }
    >
      <p className="text-muted">
        {person.login}
        {student && `. ${t('balances', { coin: formatNumber(balances.COIN), xp: formatNumber(balances.XP), step: steps(`${person.level as StepNumber}`) })}`}
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2">
        <section className="card">
          <PostForm path={`/api/admin/users/${userId}`} method="PUT" submit={t('save')} success={t('saved')} keep>
            {input('surname', person.surname, { required: true })}
            {input('firstName', person.name, { required: true })}
            {input('phone', person.phone ?? '', { 'data-nullable': '', type: 'tel', pattern: '\\+998\\d{9}', placeholder: '+998…' })}
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('field.role')}</span>
              <select name="role" defaultValue={person.role} className="field">
                {rolesFor(staff).map((role) => (
                  <option key={role} value={role}>
                    {t(`option.${role}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('field.branchId')}</span>
              <select name="branchId" defaultValue={person.branchId ?? ''} data-nullable="" className="field">
                {staff.role === 'SUPER_ADMIN' && <option value="">—</option>}
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="space-y-1">
              <legend className="text-sm font-medium">{t('field.groupId')}</legend>
              <div className="max-h-56 overflow-y-auto">
                {groups.map((group) => (
                  <label key={group.id} className="flex min-h-11 items-center gap-3">
                    <input
                      type="checkbox"
                      name="groupIds"
                      value={group.id}
                      data-list=""
                      defaultChecked={joined.has(group.id)}
                      className="accent-primary size-5"
                    />
                    {group.code}: {titleOf(group.course, locale)}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex min-h-11 items-center gap-3 font-medium">
              <input type="checkbox" name="active" defaultChecked={person.active} className="accent-primary size-5" />
              {t('field.active')}
            </label>
          </PostForm>
        </section>
        <div className="space-y-3">
          <section className="card space-y-3">
            <h2 className="text-lg font-bold">{t('reset')}</h2>
            <ResetPassword userId={userId} login={person.login} />
          </section>
          {student && (
            <section className="card space-y-3">
              <h2 className="text-lg font-bold">{t('parents')}</h2>
              <p>{person.parentConsentAt ? t('consentGiven', { date: formatShortDate(person.parentConsentAt) }) : t('consentMissing')}</p>
              <ActionButton
                label={t(person.parentConsentAt ? 'consentRemove' : 'consentAdd')}
                path={`/api/admin/users/${userId}/consent`}
                body={{ given: !person.parentConsentAt }}
                done={t('saved')}
              />
              <ul className="divide-border divide-y">
                {person.parents.map(({ parent }) => (
                  <li key={parent.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    {parent.surname} {parent.name}
                    <ActionButton label={t('unlink')} path={`/api/admin/users/${userId}/parents`} body={{ login: parent.login, on: false }} done={t('saved')} />
                  </li>
                ))}
              </ul>
              <PostForm path={`/api/admin/users/${userId}/parents`} submit={t('linkParent')} success={t('saved')}>
                <label className="grid gap-1 text-sm font-medium">
                  <span>{t('parentLogin')}</span>
                  <input name="login" required maxLength={40} className="field" />
                </label>
              </PostForm>
            </section>
          )}
          {staff.role === 'SUPER_ADMIN' && student && (
            <section className="card space-y-3">
              <h2 className="text-lg font-bold">{t('erase')}</h2>
              <p className="text-muted text-sm">{t('eraseText')}</p>
              <ActionButton
                label={t('erase')}
                path={`/api/admin/users/${userId}`}
                method="DELETE"
                after="/admin/users"
                confirm={{ title: t('eraseTitle'), text: t('deleteText'), typed: { word: person.login, label: t('typeWord', { word: person.login }) } }}
              />
            </section>
          )}
        </div>
      </div>
    </AdminPage>
  );
}
