import { formatShortDate, titleOf } from '@voyage/shared';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Empty } from '@/components/ui/empty';
import { certificateBody } from '@/lib/certificate';
import { db } from '@/lib/db';
import { requireStudent } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('contest'))('certificates') });

export default async function CertificatesPage() {
  const [user, t, locale] = [await requireStudent(), await getTranslations('contest'), await getLocale()];
  const rows = await db().certificate.findMany({ where: { userId: user.id }, orderBy: { issuedAt: 'desc' } });
  return (
    <div className="space-y-3">
      <div>
        <Link href="/contests" className="text-accent inline-flex min-h-11 items-center gap-1 font-medium">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('all')}
        </Link>
        <h1 className="page-title">{t('certificates')}</h1>
      </div>
      {rows.length === 0 ? (
        <Empty text={t('noCertificates')} />
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          {rows.map((row) => {
            const body = certificateBody(row.body);
            return (
              <li key={row.id} className="card space-y-3">
                <div>
                  <h2 className="text-lg font-bold">{titleOf(body.contest, locale)}</h2>
                  <p className="text-muted">
                    {t('place', { place: body.place })}, {formatShortDate(row.issuedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <a href={`/api/certificates/${row.code}`} className="btn btn-primary">
                    {t('download')}
                  </a>
                  <Link href={`/verify/${row.code}`} className="btn btn-secondary">
                    {t('verify')}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
