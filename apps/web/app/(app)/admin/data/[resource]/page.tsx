import { formatShortDate, formatTime } from '@voyage/shared';
import { ArrowDown, ArrowUp } from 'lucide-react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { fieldLabel } from '@/components/admin/field-label';
import { ImportButton } from '@/components/admin/import-button';
import { AdminPage, Pager, TableCard } from '@/components/admin/shell';
import { Empty } from '@/components/ui/empty';
import type { Field } from '@/lib/admin/resources';
import { listRows, openResource, PAGE_SIZE, relationOptions } from '@/lib/admin/store';
import type { AdminOption, AdminResource } from '@/lib/message-keys';

type Props = PageProps<'/admin/data/[resource]'>;
export default async function ResourceList({ params, searchParams }: Props) {
  const [{ resource: key }, query, t, locale] = [await params, await searchParams, await getTranslations('admin'), await getLocale()];
  const { user, resource } = await openResource(key);
  const text = typeof query.q === 'string' ? query.q.slice(0, 60) : '';
  const page = Math.max(0, Math.min(10_000, Number(query.page) || 0));
  const [field, direction] = typeof query.sort === 'string' ? query.sort.split(':') : [];
  const [{ rows, total }, relations] = await Promise.all([
    listRows(resource, user, text, page, field ? { field, direction: direction === 'desc' ? 'desc' : 'asc' } : undefined),
    relationOptions(resource, user, locale),
  ]);
  const columns = resource.fields.filter((item) => item.list);
  const labels = new Map(
    Object.values(relations)
      .flat()
      .map((option) => [option.id, option.label]),
  );
  const href = (changes: Record<string, string>) =>
    `/admin/data/${key}?${new URLSearchParams({ ...(text && { q: text }), ...(field && { sort: `${field}:${direction}` }), ...changes })}`;
  const show = (item: Field, value: unknown) => {
    if (value === null || value === undefined || value === '') return '—';
    if (item.type === 'relation') return labels.get(String(value)) ?? '—';
    if (item.type === 'select') return t(`option.${String(value) as AdminOption}`);
    if (item.type === 'boolean') return value ? t('yes') : t('no');
    if (value instanceof Date) return `${formatShortDate(value)} ${formatTime(value)}`;
    const raw = typeof value === 'object' ? JSON.stringify(value) : String(value);
    return raw.length > 80 ? `${raw.slice(0, 80)}…` : raw;
  };
  return (
    <AdminPage
      title={t(`resource.${key as AdminResource}`)}
      back="/admin/data"
      actions={
        <>
          <Link href={`/admin/data/${key}/new`} className="btn btn-primary">
            {t('create')}
          </Link>
          <a href={`/api/admin/resources/${key}?format=csv`} className="btn btn-secondary">
            CSV
          </a>
          {resource.importable && (
            <>
              <a href={`/api/admin/resources/${key}?format=json`} className="btn btn-secondary">
                JSON
              </a>
              <ImportButton resource={key} />
            </>
          )}
        </>
      }
    >
      {resource.search && (
        <form action={`/admin/data/${key}`} className="flex max-w-lg items-end gap-2">
          <label className="min-w-0 flex-1 grid gap-1 text-sm font-medium">
            <span>{t('search')}</span>
            <input type="search" name="q" defaultValue={text} className="field" />
          </label>
          <button type="submit" className="btn btn-secondary">
            {t('find')}
          </button>
        </form>
      )}
      <p className="text-muted text-sm">{t('total', { count: total })}</p>
      {rows.length === 0 ? (
        <Empty text={t('empty')} />
      ) : (
        <TableCard
          label={t(`resource.${key as AdminResource}`)}
          head={[
            ...columns.map((item) => {
              const label = fieldLabel(t, item.name);
              if (item.type === 'json' || item.type === 'relation') return label;
              const active = field === item.name;
              const Icon = direction === 'desc' ? ArrowDown : ArrowUp;
              return (
                <Link
                  key={item.name}
                  href={href({ sort: `${item.name}:${active && direction === 'asc' ? 'desc' : 'asc'}` })}
                  className="inline-flex min-h-8 items-center gap-1"
                >
                  {label}
                  {active && <Icon className="size-4" aria-hidden="true" />}
                </Link>
              );
            }),
            <span key="edit" className="sr-only">
              {t('edit')}
            </span>,
          ]}
        >
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((item) => (
                <td key={item.name} className="max-w-80 px-4 py-3">
                  {show(item, row[item.name])}
                </td>
              ))}
              <td className="px-4 py-2 text-right">
                <Link href={`/admin/data/${key}/${row.id}`} className="text-accent inline-flex min-h-11 items-center font-medium">
                  {t('edit')}
                </Link>
              </td>
            </tr>
          ))}
        </TableCard>
      )}
      <Pager page={page} pages={Math.ceil(total / PAGE_SIZE)} href={(next) => href({ page: String(next) })} />
    </AdminPage>
  );
}
