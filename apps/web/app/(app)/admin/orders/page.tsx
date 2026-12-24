import { PurchaseState } from '@voyage/db';
import { formatShortDate, formatTime, titleOf, TITLES } from '@voyage/shared';
import { getLocale, getTranslations } from 'next-intl/server';
import { AdminPage, Pager, TableCard } from '@/components/admin/shell';
import { ActionButton } from '@/components/features/action-button';
import { Empty } from '@/components/ui/empty';
import { LinkTabs } from '@/components/ui/link-tabs';
import { PAGE_SIZE } from '@/lib/admin/store';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

type Props = PageProps<'/admin/orders'>;
export default async function OrdersPage({ searchParams }: Props) {
  const [user, query, t, locale] = [await requireUser('SUPER_ADMIN', 'BRANCH_ADMIN'), await searchParams, await getTranslations(), await getLocale()];
  const state = Object.values(PurchaseState).find((item) => item === query.state) ?? 'ACCEPTED';
  const code = typeof query.code === 'string' ? query.code.trim().toUpperCase().slice(0, 5) : '';
  const page = Math.max(0, Math.min(10_000, Number(query.page) || 0));
  const where = {
    product: { kind: 'PHYSICAL' as const },
    ...(code ? { code } : { state }),
    ...(user.role === 'BRANCH_ADMIN' && { user: { branchId: user.branchId } }),
  };
  const [rows, total] = await Promise.all([
    db().purchase.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      skip: page * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { product: { select: TITLES }, user: { select: { surname: true, name: true, branch: { select: { name: true } } } } },
    }),
    db().purchase.count({ where }),
  ]);
  return (
    <AdminPage title={t('admin.screen.orders')}>
      <LinkTabs
        label={t('admin.screen.orders')}
        tabs={Object.values(PurchaseState).map((item) => ({
          href: `/admin/orders?state=${item}`,
          label: t(`shop.state.${item}`),
          active: !code && item === state,
        }))}
      />
      <form action="/admin/orders" className="flex items-end gap-2">
        <label className="grid gap-1 text-sm font-medium">
          <span className="block">{t('admin.orderCode')}</span>
          <input name="code" defaultValue={code} maxLength={5} autoComplete="off" className="field font-mono uppercase" />
        </label>
        <button type="submit" className="btn btn-secondary">
          {t('admin.find')}
        </button>
      </form>
      {rows.length === 0 ? (
        <Empty text={t('admin.empty')} />
      ) : (
        <TableCard
          label={t('admin.screen.orders')}
          head={[t('admin.orderCode'), t('admin.student'), t('admin.field.title'), t('admin.field.price'), t('admin.day'), t('admin.decision')]}
        >
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="px-4 py-3 font-mono font-bold">{row.code}</td>
              <td className="px-4 py-3">
                {row.user.surname} {row.user.name}
                <span className="text-muted block">{row.user.branch?.name}</span>
              </td>
              <td className="px-4 py-3">
                {titleOf(row.product, locale)}
                {row.preorder && <span className="text-warning block">{t('admin.field.preorder')}</span>}
              </td>
              <td className="px-4 py-3 tabular-nums">{row.price}</td>
              <td className="px-4 py-3 whitespace-nowrap">
                {formatShortDate(row.createdAt)} {formatTime(row.createdAt)}
              </td>
              <td className="px-4 py-2">
                <div className="flex flex-wrap gap-2">
                  {row.state === 'ACCEPTED' && <ActionButton label={t('admin.toReady')} path={`/api/admin/orders/${row.id}`} body={{ to: 'READY' }} />}
                  {(row.state === 'ACCEPTED' || row.state === 'READY') && (
                    <>
                      <ActionButton
                        label={t('admin.toHanded')}
                        path={`/api/admin/orders/${row.id}`}
                        body={{ to: 'HANDED_OVER' }}
                        confirm={{ title: t('admin.handTitle'), text: `${row.code}: ${titleOf(row.product, locale)}` }}
                      />
                      <ActionButton
                        label={t('admin.cancelOrder')}
                        path={`/api/admin/orders/${row.id}`}
                        body={{ to: 'CANCELLED' }}
                        confirm={{ title: t('admin.cancelOrderTitle'), text: t('admin.refundText', { price: row.price }) }}
                      />
                    </>
                  )}
                  {(row.state === 'HANDED_OVER' || row.state === 'CANCELLED') && t(`shop.state.${row.state}`)}
                </div>
              </td>
            </tr>
          ))}
        </TableCard>
      )}
      <Pager page={page} pages={Math.ceil(total / PAGE_SIZE)} href={(next) => `/admin/orders?state=${state}&page=${next}`} />
    </AdminPage>
  );
}
