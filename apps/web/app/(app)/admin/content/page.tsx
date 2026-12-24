import { getTranslations } from 'next-intl/server';
import { ContentImport } from '@/components/admin/content-import';
import { AdminPage } from '@/components/admin/shell';
import { requireUser } from '@/lib/session';

export default async function ContentPage() {
  const [, t] = [await requireUser('SUPER_ADMIN'), await getTranslations('admin')];
  return (
    <AdminPage title={t('screen.content')}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t('contentExport')}</h2>
          <p className="text-muted">{t('contentExportText')}</p>
          <a href="/api/admin/content" download className="btn btn-secondary">
            {t('download')}
          </a>
        </section>
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t('contentImport')}</h2>
          <p className="text-muted">{t('contentImportText')}</p>
          <ContentImport />
        </section>
      </div>
    </AdminPage>
  );
}
