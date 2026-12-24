import { formatShortDate, titleOf } from '@voyage/shared';
import { BadgeCheck, CircleX } from 'lucide-react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { readCertificate } from '@/lib/certificate';
import { publicPage } from '@/lib/seo';

export const generateMetadata = async ({ params }: PageProps<'/verify/[code]'>): Promise<Metadata> => {
  const { code } = await params;
  const t = await getTranslations('seo');
  if (!(await readCertificate(code))) return { title: t('verifyTitle') };
  // No name here: the page itself shows only the public one.
  return publicPage({ path: `/verify/${code}`, title: t('verifyTitle'), description: t('verify'), image: 'verify' });
};
export default async function VerifyPage({ params }: PageProps<'/verify/[code]'>) {
  const [{ code }, t, locale] = [await params, await getTranslations('contest'), await getLocale()];
  const found = await readCertificate(code);
  return (
    <section className="card mx-auto w-full max-w-xl space-y-3 text-center">
      {found ? (
        <BadgeCheck className="text-success mx-auto size-14" aria-hidden="true" />
      ) : (
        <CircleX className="text-danger mx-auto size-14" aria-hidden="true" />
      )}
      <h1 className="page-title">{t(found ? 'certificateReal' : 'certificateUnknown')}</h1>
      {found && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-left">
          {(
            [
              [t('student'), found.user.publicName],
              [t('contestName'), titleOf(found.contest, locale)],
              ...(found.team ? [[t('team'), found.team] as const] : []),
              [t('placeHead'), found.place],
              [t('date'), formatShortDate(found.issuedAt)],
              [t('verifyCode'), found.code],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd className="font-semibold break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
