import { groupScope } from '@voyage/db';
import { getTranslations } from 'next-intl/server';
import { PostForm } from '@/components/admin/post-form';
import { AdminPage } from '@/components/admin/shell';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

export default async function BroadcastPage() {
  const [user, t] = [await requireUser('SUPER_ADMIN', 'BRANCH_ADMIN'), await getTranslations('admin')];
  const [branches, groups] = await Promise.all([
    db().branch.findMany({ where: user.role === 'SUPER_ADMIN' ? {} : { id: user.branchId ?? '-' }, orderBy: { name: 'asc' } }),
    db().group.findMany({ where: groupScope(user), orderBy: { code: 'asc' }, select: { id: true, code: true } }),
  ]);
  return (
    <AdminPage title={t('screen.broadcast')}>
      <section className="card max-w-2xl">
        <PostForm path="/api/admin/broadcast" submit={t('broadcastSend')} success={t('broadcastDone')}>
          <label className="grid gap-1 text-sm font-medium">
            <span>{t('kind')}</span>
            <select name="type" className="field">
              {(['BROADCAST', 'EVENT', 'TUITION'] as const).map((item) => (
                <option key={item} value={item}>
                  {t(`option.${item}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('field.branchId')}</span>
              <select name="branchId" data-nullable="" className="field">
                {user.role === 'SUPER_ADMIN' && <option value="">{t('any')}</option>}
                {branches.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('field.groupId')}</span>
              <select name="groupId" data-nullable="" className="field">
                <option value="">{t('any')}</option>
                {groups.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="grid gap-1 text-sm font-medium">
            <span>{t('field.title')}</span>
            <input name="title" required maxLength={80} className="field" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            <span>{t('messageText')}</span>
            <textarea name="text" required maxLength={500} rows={4} className="field py-2" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            <span>{t('innerLink')}</span>
            <input name="href" data-nullable="" pattern="/[a-z0-9/?=&-]*" placeholder="/events" maxLength={120} className="field" />
          </label>
        </PostForm>
      </section>
    </AdminPage>
  );
}
