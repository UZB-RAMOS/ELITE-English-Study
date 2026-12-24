import { getFlags } from '@voyage/db';
import { getTranslations } from 'next-intl/server';
import { FlagList } from '@/components/admin/flag-list';
import { AdminPage } from '@/components/admin/shell';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

export default async function FlagsPage() {
  const [, t] = [await requireUser('SUPER_ADMIN'), await getTranslations('admin')];
  return (
    <AdminPage title={t('screen.flags')}>
      <p className="text-muted">{t('flagsText')}</p>
      <FlagList saved={await getFlags(db())} />
    </AdminPage>
  );
}
