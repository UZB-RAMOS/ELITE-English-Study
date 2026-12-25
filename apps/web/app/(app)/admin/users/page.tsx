import { groupScope, nextLogin, Role } from '@voyage/db';
import { searchKey, temporaryPassword } from '@voyage/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { NewAccount } from '@/components/admin/new-account';
import { AdminPage, Pager, TableCard } from '@/components/admin/shell';
import { NewUsers } from '@/components/admin/user-tools';
import { Empty } from '@/components/ui/empty';
import { peopleScope, rolesFor } from '@/lib/admin/scope';
import { PAGE_SIZE } from '@/lib/admin/store';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

type Props = PageProps<'/admin/users'>;
export default async function UsersPage({ searchParams }: Props) {
  const [user, query, t] = [await requireUser('SUPER_ADMIN', 'BRANCH_ADMIN'), await searchParams, await getTranslations('admin')];
  const text = typeof query.q === 'string' ? query.q.slice(0, 60) : '';
  const role = Object.values(Role).find((item) => item === query.role);
  const page = Math.max(0, Math.min(10_000, Number(query.page) || 0));
  const key = searchKey(text);
  const where = { AND: [peopleScope(user), role ? { role } : {}, key ? { OR: [{ nameKey: { contains: key } }, { loginKey: { contains: key } }] } : {}] };
  const [rows, total, branches, groups, logins] = await Promise.all([
    db().user.findMany({
      where,
      orderBy: [{ nameKey: 'asc' }, { id: 'asc' }],
      skip: page * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        login: true,
        surname: true,
        name: true,
        role: true,
        active: true,
        branch: { select: { name: true } },
        enrollments: { where: { active: true }, select: { group: { select: { code: true } } } },
      },
    }),
    db().user.count({ where }),
    db().branch.findMany({ where: user.role === 'SUPER_ADMIN' ? {} : { id: user.branchId ?? '-' }, orderBy: { name: 'asc' } }),
    db().group.findMany({ where: groupScope(user), orderBy: { code: 'asc' }, select: { id: true, code: true, branchId: true } }),
    Promise.all(rolesFor(user).map(async (item) => ({ role: item, login: await nextLogin(db(), item) }))),
  ]);
  const href = (next: number) => `/admin/users?${new URLSearchParams({ ...(text && { q: text }), ...(role && { role }), page: String(next) })}`;
  return (
    <AdminPage title={t('screen.users')}>
      <details className="card" open={query.new !== undefined}>
        <summary className="min-h-11 cursor-pointer content-center">
          <span className="text-lg font-bold">{t('newAccount')}</span>
          <span className="text-muted block text-sm">{t('newAccountText')}</span>
        </summary>
        <div className="pt-4">
          <NewAccount
            logins={logins}
            password={temporaryPassword()}
            branches={branches.map((item) => ({ id: item.id, label: item.name }))}
            groups={groups.map((item) => ({ id: item.id, branchId: item.branchId, label: item.code }))}
          />
        </div>
      </details>
      <details className="card">
        <summary className="min-h-11 cursor-pointer content-center font-bold">{t('newUsers')}</summary>
        <div className="pt-4">
          <NewUsers
            branches={branches.map((item) => ({ id: item.id, label: item.name }))}
            groups={groups.map((item) => ({ id: item.id, label: item.code }))}
            roles={rolesFor(user).map((id) => ({ id, label: t(`option.${id}`) }))}
          />
        </div>
      </details>
      <form action="/admin/users" className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 basis-full gap-1 sm:basis-0 text-sm font-medium">
          <span>{t('search')}</span>
          <input type="search" name="q" defaultValue={text} className="field" />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          <span className="block">{t('field.role')}</span>
          <select name="role" defaultValue={role ?? ''} className="field">
            <option value="">{t('any')}</option>
            {rolesFor(user).map((item) => (
              <option key={item} value={item}>
                {t(`option.${item}`)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-secondary">
          {t('find')}
        </button>
      </form>
      <p className="text-muted text-sm">{t('total', { count: total })}</p>
      {rows.length === 0 ? (
        <Empty text={t('empty')} />
      ) : (
        <TableCard
          label={t('screen.users')}
          head={[
            t('person'),
            t('field.login'),
            t('field.role'),
            t('field.branchId'),
            t('field.groupId'),
            t('field.active'),
            <span key="edit" className="sr-only">
              {t('edit')}
            </span>,
          ]}
        >
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="px-4 py-3">
                {row.surname} {row.name}
              </td>
              <td className="px-4 py-3 font-mono">{row.login}</td>
              <td className="px-4 py-3">{t(`option.${row.role}`)}</td>
              <td className="px-4 py-3">{row.branch?.name ?? '—'}</td>
              <td className="px-4 py-3">{row.enrollments.map((item) => item.group.code).join(', ') || '—'}</td>
              <td className="px-4 py-3">{row.active ? t('yes') : t('no')}</td>
              <td className="px-4 py-2 text-right">
                <Link href={`/admin/users/${row.id}`} className="text-accent inline-flex min-h-11 items-center font-medium">
                  {t('edit')}
                </Link>
              </td>
            </tr>
          ))}
        </TableCard>
      )}
      <Pager page={page} pages={Math.ceil(total / PAGE_SIZE)} href={href} />
    </AdminPage>
  );
}
