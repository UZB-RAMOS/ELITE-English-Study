import { getLocale, getTranslations } from 'next-intl/server';
import { ResourceForm } from '@/components/admin/resource-form';
import { AdminPage } from '@/components/admin/shell';
import { ActionButton } from '@/components/features/action-button';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { findRow, openResource, relationOptions } from '@/lib/admin/store';
import type { AdminResource } from '@/lib/message-keys';

type Props = PageProps<'/admin/data/[resource]/[id]'>;
export default async function ResourceEdit({ params }: Props) {
  const [{ resource: key, id }, t, locale] = [await params, await getTranslations('admin'), await getLocale()];
  const { user, resource } = await openResource(key);
  const creating = id === 'new';
  const [row, relations] = await Promise.all([creating ? {} : findRow(resource, user, id), relationOptions(resource, user, locale)]);
  if (!row) return <NotFoundTile />;
  const values: Record<string, unknown> = row;
  return (
    <AdminPage
      title={t(`resource.${key as AdminResource}`)}
      back={`/admin/data/${key}`}
      actions={
        !creating && (
          <>
            {resource.canDelete && (
              <ActionButton
                label={t('delete')}
                path={`/api/admin/resources/${key}/${id}`}
                method="DELETE"
                after={`/admin/data/${key}`}
                confirm={{ title: t('deleteTitle'), text: t('deleteText'), typed: { word: 'DELETE', label: t('typeWord', { word: 'DELETE' }) } }}
              />
            )}
          </>
        )
      }
    >
      {/* Zod schemas stay on the server; the form receives only what it draws. */}
      <ResourceForm
        resource={key}
        id={creating ? null : id}
        fields={resource.fields.map((field) => ({
          name: field.name,
          type: field.type,
          optional: field.optional,
          min: field.min,
          max: field.max,
          ...(field.type === 'select' && { options: field.options }),
        }))}
        relations={relations}
        values={Object.fromEntries(resource.fields.filter((field) => field.name in values).map((field) => [field.name, values[field.name]]))}
      />
    </AdminPage>
  );
}
