import { BRAND, pick } from '@voyage/shared';
import { MapPin } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ContactLink } from '@/components/ui/contact-link';
import { Duo } from '@/components/ui/duo';
import { Markdown } from '@/components/ui/markdown';
import { getBlock } from '@/lib/blocks';
import { db } from '@/lib/db';
import { publicPage } from '@/lib/seo';

export const generateMetadata = async (): Promise<Metadata> =>
  publicPage({ path: '/contact', title: (await getTranslations('landing'))('contact'), description: (await getTranslations('seo'))('contact'), image: 'help' });

/** The contact text belongs to the school. Branch names and addresses come from the staff panel. */
export default async function ContactPage() {
  const [t, help, locale, text, branches] = await Promise.all([
    getTranslations('landing'),
    getTranslations('help'),
    getLocale(),
    getBlock('school-contact'),
    db().branch.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, address: true } }),
  ]);
  return (
    <div className="mx-auto w-full max-w-3xl space-y-3">
      <h1 className="page-title">{t('contact')}</h1>
      <div className="tile poster-gold flex flex-wrap items-center justify-between gap-5">
        <h2 className="max-w-xs text-3xl font-bold">{t('telegramText')}</h2>
        <ContactLink draft={t('draft')} className="btn btn-poster min-h-14">
          @{BRAND.telegram}
        </ContactLink>
      </div>
      <div className="card space-y-3">{text ? <Markdown heading="h2" text={pick(text, 'body', locale)} /> : <p>{help('noText')}</p>}</div>
      {branches.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{help('branches')}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {branches.map((branch) => (
              <li key={branch.id} className="card flex gap-3">
                <Duo icon={MapPin} className="size-6" />
                <div>
                  <h3 className="font-bold">{branch.name}</h3>
                  {branch.address && <p className="text-muted">{branch.address}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link href="/help" className="text-accent inline-flex min-h-11 items-center font-medium">
        {t('help')}
      </Link>
    </div>
  );
}
